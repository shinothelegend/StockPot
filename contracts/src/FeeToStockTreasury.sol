// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {ActivityIndex} from "./ActivityIndex.sol";
import {ICLFactory, ICLPool, ICLSwapRouter} from "./interfaces/IAero.sol";
import {TickMath} from "./libraries/TickMath.sol";

/// @title FeeToStockTreasury
/// @notice Collects an input token (typically USDC) and converts it into one Coinbase Tokenized Stock on
///         Aerodrome. Anyone can trigger a buy; the contract refuses to buy below a price derived from the pool's
///         own time-weighted average, so a caller cannot push the price and make the treasury overpay beyond
///         `maxDeviationBps`.
/// @dev Trust model: the owner can pause deposits and buys, change the router and change the spender. The spender
///      can withdraw. An owner can therefore reach the funds by naming itself spender; use a multisig or renounce
///      ownership if that is not acceptable.
contract FeeToStockTreasury is Ownable2Step, ReentrancyGuard, Pausable, ActivityIndex {
    using SafeERC20 for IERC20;

    uint16 public constant BPS = 10_000;
    /// @notice Largest price tolerance a treasury can be deployed with (10%).
    uint16 public constant MAX_DEVIATION_CAP_BPS = 1_000;
    /// @notice Shortest averaging window a treasury can be deployed with.
    uint32 public constant MIN_TWAP_WINDOW = 300;

    /// @notice Token that fees arrive in.
    IERC20 public immutable inputToken;
    /// @notice Tokenized stock the treasury buys.
    IERC20 public immutable stockToken;
    /// @notice Pool whose average price bounds every buy. It cannot be changed.
    ICLPool public immutable pool;
    /// @notice Tick spacing identifying `pool` to the router.
    int24 public immutable tickSpacing;
    /// @notice How far below the average price a buy may execute, including the pool fee and price impact.
    uint16 public immutable maxDeviationBps;
    /// @notice Length in seconds of the price average.
    uint32 public immutable twapWindow;

    /// @notice Public name of the community or creator this treasury belongs to.
    string public name;
    /// @notice Router that executes buys.
    ICLSwapRouter public swapRouter;
    /// @notice The only address that can withdraw.
    address public spender;

    /// @notice Input token received through `deposit` and `depositAndBuy`.
    uint256 public totalDeposited;
    /// @notice Input token spent on stock.
    uint256 public totalInputSpent;
    /// @notice Stock received from buys.
    uint256 public totalStockBought;
    /// @notice Number of buys executed.
    uint256 public purchaseCount;

    /// @notice Fees arrived through a deposit.
    event FeeDeposited(address indexed from, uint256 amount, uint256 pendingAfter, uint256 timestamp);
    /// @notice The pending balance was swapped into stock. `minOut` is the floor that was enforced.
    event StockPurchased(
        uint256 amountIn, uint256 amountOut, uint256 minOut, address indexed caller, uint256 timestamp
    );
    /// @notice The spender moved funds out.
    event Withdrawn(address indexed token, address indexed to, uint256 amount, uint256 timestamp);
    /// @notice The spender changed.
    event SpenderUpdated(address oldSpender, address newSpender, uint256 timestamp);
    /// @notice The router changed.
    event SwapRouterUpdated(address oldRouter, address newRouter, uint256 timestamp);
    /// @notice A token that is neither input nor stock was recovered.
    event TokenRescued(address indexed token, address indexed to, uint256 amount, uint256 timestamp);

    error ZeroAddress();
    error ZeroAmount();
    error NotSpender();
    error NothingPending();
    error InsufficientOutput(uint256 amountOut, uint256 minOut);
    error UnsupportedToken();
    error ProtectedToken();
    error InvalidPool();
    error InvalidConfig();
    error EthNotAccepted();
    error UnpauseBeforeRenouncing();

    modifier onlySpender() {
        if (msg.sender != spender) revert NotSpender();
        _;
    }

    struct Config {
        string name;
        address inputToken;
        address stockToken;
        address pool;
        address swapRouter;
        address owner;
        address spender;
        uint16 maxDeviationBps;
        uint32 twapWindow;
    }

    constructor(Config memory c) Ownable(c.owner) {
        if (c.inputToken == address(0) || c.stockToken == address(0) || c.spender == address(0)) {
            revert ZeroAddress();
        }
        if (c.maxDeviationBps == 0 || c.maxDeviationBps > MAX_DEVIATION_CAP_BPS) revert InvalidConfig();
        if (c.twapWindow < MIN_TWAP_WINDOW || c.inputToken == c.stockToken) revert InvalidConfig();
        if (c.swapRouter.code.length == 0 || c.pool.code.length == 0) revert InvalidConfig();

        int24 spacing = ICLPool(c.pool).tickSpacing();
        address factory = ICLSwapRouter(c.swapRouter).factory();
        // The pool must be the one the router actually trades against for this pair.
        if (ICLFactory(factory).getPool(c.inputToken, c.stockToken, spacing) != c.pool) revert InvalidPool();

        name = c.name;
        inputToken = IERC20(c.inputToken);
        stockToken = IERC20(c.stockToken);
        pool = ICLPool(c.pool);
        tickSpacing = spacing;
        maxDeviationBps = c.maxDeviationBps;
        twapWindow = c.twapWindow;
        swapRouter = ICLSwapRouter(c.swapRouter);
        spender = c.spender;

        // Fail at deployment, not at the first buy, if the pool cannot serve this averaging window.
        _twapTick(ICLPool(c.pool), c.twapWindow);

        emit SwapRouterUpdated(address(0), c.swapRouter, block.timestamp);
        emit SpenderUpdated(address(0), c.spender, block.timestamp);
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Fees in, stock out
    // ---------------------------------------------------------------------------------------------------------------

    /// @notice Pull `amount` of the input token from the caller into the pending balance.
    /// @param amount Amount to pull. The amount recorded is what actually arrives.
    function deposit(uint256 amount) external nonReentrant whenNotPaused {
        _deposit(amount);
    }

    /// @notice Swap the whole pending balance into stock. Callable by anyone.
    /// @param minOut Lowest acceptable stock amount. The contract enforces the higher of this and
    ///        `minAcceptableOut(pendingInput())`.
    /// @return amountOut Stock received.
    function buy(uint256 minOut) external nonReentrant whenNotPaused returns (uint256 amountOut) {
        return _buy(minOut);
    }

    /// @notice Deposit, then swap the whole pending balance (including earlier deposits) in one transaction.
    /// @param amount Amount to pull from the caller.
    /// @param minOut Lowest acceptable stock amount for the whole pending balance.
    /// @return amountOut Stock received.
    function depositAndBuy(uint256 amount, uint256 minOut)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 amountOut)
    {
        _deposit(amount);
        return _buy(minOut);
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Spending and administration
    // ---------------------------------------------------------------------------------------------------------------

    /// @notice Send stock or unspent input token out of the treasury. Stays available while paused.
    /// @param token The stock token or the input token.
    /// @param to Recipient.
    /// @param amount Amount to send.
    function withdraw(address token, address to, uint256 amount) external nonReentrant onlySpender {
        if (token != address(stockToken) && token != address(inputToken)) revert UnsupportedToken();
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        _recordActivity();
        emit Withdrawn(token, to, amount, block.timestamp);
        IERC20(token).safeTransfer(to, amount);
    }

    /// @notice Change who can withdraw.
    function setSpender(address newSpender) external onlyOwner {
        if (newSpender == address(0)) revert ZeroAddress();
        _recordActivity();
        emit SpenderUpdated(spender, newSpender, block.timestamp);
        spender = newSpender;
    }

    /// @notice Change the router that executes buys. The price floor still comes from `pool`, so a new router
    ///         cannot deliver less stock for the money than the floor allows.
    function setSwapRouter(address newRouter) external onlyOwner {
        if (newRouter == address(0)) revert ZeroAddress();
        if (newRouter.code.length == 0) revert InvalidConfig();
        _recordActivity();
        emit SwapRouterUpdated(address(swapRouter), newRouter, block.timestamp);
        swapRouter = ICLSwapRouter(newRouter);
    }

    /// @notice Recover a token sent here by mistake. Cannot touch the input or stock token.
    function rescueToken(address token, address to, uint256 amount) external nonReentrant onlyOwner {
        if (token == address(inputToken) || token == address(stockToken)) revert ProtectedToken();
        if (to == address(0)) revert ZeroAddress();
        _recordActivity();
        emit TokenRescued(token, to, amount, block.timestamp);
        IERC20(token).safeTransfer(to, amount);
    }

    /// @notice Stop deposits and buys. Withdrawals remain open.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Resume deposits and buys.
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Give up ownership for good. Refused while paused, which would otherwise freeze deposits forever.
    function renounceOwnership() public override onlyOwner {
        if (paused()) revert UnpauseBeforeRenouncing();
        super.renounceOwnership();
    }

    /// @notice Native ETH is rejected.
    receive() external payable {
        revert EthNotAccepted();
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------------------------------------------------

    /// @notice Input token waiting to be swapped.
    function pendingInput() public view returns (uint256) {
        return inputToken.balanceOf(address(this));
    }

    /// @notice Stock currently held.
    function stockBalance() external view returns (uint256) {
        return stockToken.balanceOf(address(this));
    }

    /// @notice Stock that `amountIn` is worth at the pool's average price, with no fee or impact.
    function twapQuote(uint256 amountIn) public view returns (uint256) {
        int24 tick = _twapTick(pool, twapWindow);
        uint160 sqrtPriceX96 = TickMath.getSqrtRatioAtTick(tick);
        bool inputIsToken0 = address(inputToken) < address(stockToken);

        if (sqrtPriceX96 <= type(uint128).max) {
            uint256 ratioX192 = uint256(sqrtPriceX96) * sqrtPriceX96;
            return inputIsToken0
                ? Math.mulDiv(ratioX192, amountIn, 1 << 192)
                : Math.mulDiv(1 << 192, amountIn, ratioX192);
        }
        uint256 ratioX128 = Math.mulDiv(sqrtPriceX96, sqrtPriceX96, 1 << 64);
        return inputIsToken0
            ? Math.mulDiv(ratioX128, amountIn, 1 << 128)
            : Math.mulDiv(1 << 128, amountIn, ratioX128);
    }

    /// @notice The least stock a buy of `amountIn` may return right now.
    function minAcceptableOut(uint256 amountIn) public view returns (uint256) {
        return Math.mulDiv(twapQuote(amountIn), BPS - maxDeviationBps, BPS);
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------------------------------------------------

    function _deposit(uint256 amount) private {
        if (amount == 0) revert ZeroAmount();
        uint256 balanceBefore = pendingInput();
        inputToken.safeTransferFrom(msg.sender, address(this), amount);
        uint256 balanceAfter = pendingInput();
        uint256 received = balanceAfter - balanceBefore;
        if (received == 0) revert ZeroAmount();

        totalDeposited += received;
        _recordActivity();
        emit FeeDeposited(msg.sender, received, balanceAfter, block.timestamp);
    }

    function _buy(uint256 minOut) private returns (uint256 amountOut) {
        uint256 amountIn = pendingInput();
        if (amountIn == 0) revert NothingPending();

        uint256 floor = Math.max(minOut, minAcceptableOut(amountIn));
        uint256 stockBefore = stockToken.balanceOf(address(this));
        ICLSwapRouter router = swapRouter;

        inputToken.forceApprove(address(router), amountIn);
        router.exactInputSingle(
            ICLSwapRouter.ExactInputSingleParams({
                tokenIn: address(inputToken),
                tokenOut: address(stockToken),
                tickSpacing: tickSpacing,
                recipient: address(this),
                deadline: block.timestamp,
                amountIn: amountIn,
                amountOutMinimum: floor,
                sqrtPriceLimitX96: 0
            })
        );
        inputToken.forceApprove(address(router), 0);

        // Balances, not the router's return value, are the source of truth.
        amountOut = stockToken.balanceOf(address(this)) - stockBefore;
        if (amountOut == 0 || amountOut < floor) revert InsufficientOutput(amountOut, floor);
        uint256 spent = amountIn - pendingInput();

        totalInputSpent += spent;
        totalStockBought += amountOut;
        purchaseCount += 1;
        _recordActivity();
        emit StockPurchased(spent, amountOut, floor, msg.sender, block.timestamp);
    }

    function _twapTick(ICLPool source, uint32 window) private view returns (int24 tick) {
        uint32[] memory secondsAgos = new uint32[](2);
        secondsAgos[0] = window;
        (int56[] memory cumulatives,) = source.observe(secondsAgos);
        int56 delta = cumulatives[1] - cumulatives[0];
        int56 span = int56(uint56(window));
        tick = int24(delta / span);
        if (delta < 0 && delta % span != 0) tick--;
    }

    function _transferOwnership(address newOwner) internal override {
        _recordActivity();
        super._transferOwnership(newOwner);
    }

    function _pause() internal override {
        _recordActivity();
        super._pause();
    }

    function _unpause() internal override {
        _recordActivity();
        super._unpause();
    }
}
