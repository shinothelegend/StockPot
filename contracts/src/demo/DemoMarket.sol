// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.24;

// TESTNET DEMO ONLY. Real tokenized stocks and their pools exist on Base mainnet; these stand-ins let the unchanged
// treasury and fee router run on a testnet. Nothing here has value or represents any share.

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

import {ICLSwapRouter} from "../interfaces/IAero.sol";
import {TickMath} from "../libraries/TickMath.sol";

/// @notice A test token. If `openMint` is true anyone can mint a limited amount; otherwise only the minter can.
contract DemoToken is ERC20 {
    uint8 private immutable _decimals;
    bool public immutable openMint;
    uint256 public immutable faucetLimit;
    address public minter;
    address private immutable _creator;

    error NotAllowed();

    constructor(string memory name_, string memory symbol_, uint8 decimals_, bool openMint_)
        ERC20(name_, symbol_)
    {
        _decimals = decimals_;
        openMint = openMint_;
        faucetLimit = 10_000 * 10 ** decimals_;
        _creator = msg.sender;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    /// @notice Set once, by the contract that created the token.
    function setMinter(address minter_) external {
        if (msg.sender != _creator || minter != address(0)) revert NotAllowed();
        minter = minter_;
    }

    function mint(address to, uint256 amount) external {
        if (msg.sender != minter && !(openMint && amount <= faucetLimit)) revert NotAllowed();
        _mint(to, amount);
    }
}

/// @notice A fixed-price exchange that answers as the factory, pool, swap router and quoter the app expects.
contract DemoExchange {
    int24 public constant tickSpacing = 10;
    /// @dev 1.0001^-2357 = 0.79: 1 test USDC (6 decimals) buys 0.0079 test shares (8 decimals), before the fee.
    int24 private constant PRICE_TICK = 2357;
    uint256 public constant FEE_BPS = 30;

    DemoToken public immutable usdc;
    DemoToken public immutable stock;
    address public immutable token0;
    address public immutable token1;

    error UnknownPair();
    error TooLittleReceived();
    error Expired();

    constructor(DemoToken usdc_, DemoToken stock_) {
        usdc = usdc_;
        stock = stock_;
        (token0, token1) =
            address(usdc_) < address(stock_) ? (address(usdc_), address(stock_)) : (address(stock_), address(usdc_));
    }

    function factory() external view returns (address) {
        return address(this);
    }

    function getPool(address a, address b, int24 spacing) external view returns (address) {
        bool pair = (a == token0 && b == token1) || (a == token1 && b == token0);
        return pair && spacing == tickSpacing ? address(this) : address(0);
    }

    function currentTick() public view returns (int24) {
        return token0 == address(usdc) ? -PRICE_TICK : PRICE_TICK;
    }

    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (int56[] memory cumulatives, uint160[] memory liquidity)
    {
        cumulatives = new int56[](secondsAgos.length);
        liquidity = new uint160[](secondsAgos.length);
        for (uint256 i; i < secondsAgos.length; ++i) {
            cumulatives[i] = -int56(currentTick()) * int56(uint56(secondsAgos[i]));
        }
    }

    /// @notice Test shares paid for `amountIn` test USDC.
    function quote(uint256 amountIn) public view returns (uint256) {
        uint160 sqrtPrice = TickMath.getSqrtRatioAtTick(currentTick());
        uint256 ratioX192 = uint256(sqrtPrice) * sqrtPrice;
        uint256 gross = token0 == address(usdc)
            ? Math.mulDiv(ratioX192, amountIn, 1 << 192)
            : Math.mulDiv(1 << 192, amountIn, ratioX192);
        return Math.mulDiv(gross, 10_000 - FEE_BPS, 10_000);
    }

    function quoteExactInputSingleV3(address pool, address tokenIn, uint256 amountIn, uint160)
        external
        view
        returns (uint256 amountOut, uint160 sqrtPriceAfter, uint32 ticksCrossed)
    {
        if (pool != address(this) || tokenIn != address(usdc)) revert UnknownPair();
        return (quote(amountIn), TickMath.getSqrtRatioAtTick(currentTick()), 0);
    }

    function exactInputSingle(ICLSwapRouter.ExactInputSingleParams calldata p) external returns (uint256 out) {
        if (p.tokenIn != address(usdc) || p.tokenOut != address(stock) || p.tickSpacing != tickSpacing) {
            revert UnknownPair();
        }
        if (block.timestamp > p.deadline) revert Expired();
        out = quote(p.amountIn);
        if (out < p.amountOutMinimum) revert TooLittleReceived();
        IERC20(p.tokenIn).transferFrom(msg.sender, address(this), p.amountIn);
        stock.mint(p.recipient, out);
    }
}
