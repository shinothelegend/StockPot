// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {ActivityIndex} from "./ActivityIndex.sol";

interface IFeeTreasury {
    function inputToken() external view returns (address);
    function deposit(uint256 amount) external;
}

/// @title FeeRouter
/// @notice Point a fee flow here and a disclosed share goes to the treasury; the rest goes to `destination` in the
///         same transaction. The share is onchain and every change to it emits an event.
contract FeeRouter is Ownable2Step, ReentrancyGuard, ActivityIndex {
    using SafeERC20 for IERC20;

    uint16 public constant BPS = 10_000;

    /// @notice Treasury that receives the cut.
    IFeeTreasury public immutable treasury;
    /// @notice Token being routed: the treasury's input token.
    IERC20 public immutable token;

    /// @notice Receives everything that is not the treasury's cut.
    address public destination;
    /// @notice The treasury's share in hundredths of a percent.
    uint16 public basisPoints;

    /// @notice Total amount that has passed through.
    uint256 public totalRouted;
    /// @notice Total amount forwarded to the treasury.
    uint256 public totalToTreasury;

    /// @notice A payment was split. `payer` is this router when tokens sent here directly were flushed.
    event Routed(address indexed payer, uint256 grossAmount, uint256 treasuryCut, uint256 timestamp);
    event BasisPointsUpdated(uint16 oldBasisPoints, uint16 newBasisPoints, uint256 timestamp);
    event DestinationUpdated(address oldDestination, address newDestination, uint256 timestamp);
    event TokenRescued(address indexed token, address indexed to, uint256 amount, uint256 timestamp);

    error ZeroAddress();
    error ZeroAmount();
    error InvalidDestination();
    error InvalidBasisPoints();
    error ProtectedToken();

    constructor(address treasury_, address destination_, uint16 basisPoints_, address owner_) Ownable(owner_) {
        if (treasury_ == address(0)) revert ZeroAddress();
        treasury = IFeeTreasury(treasury_);
        token = IERC20(IFeeTreasury(treasury_).inputToken());
        _setDestination(destination_);
        _setBasisPoints(basisPoints_);
    }

    /// @notice Pull `amount` from the caller and split it. Requires an allowance for this router.
    function route(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint256 balanceBefore = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        _split(msg.sender, token.balanceOf(address(this)) - balanceBefore);
    }

    /// @notice Split whatever has been sent here directly. Callable by anyone, for fee sources that can only name a
    ///         recipient address and cannot call `route`.
    function flush() external nonReentrant {
        _split(address(this), token.balanceOf(address(this)));
    }

    /// @notice Change the treasury's share.
    function setBasisPoints(uint16 newBasisPoints) external onlyOwner {
        _setBasisPoints(newBasisPoints);
    }

    /// @notice Change where the remainder goes.
    function setDestination(address newDestination) external onlyOwner {
        _setDestination(newDestination);
    }

    /// @notice Recover a token other than the routed one.
    function rescueToken(address other, address to, uint256 amount) external nonReentrant onlyOwner {
        if (other == address(token)) revert ProtectedToken();
        if (to == address(0)) revert ZeroAddress();
        _recordActivity();
        emit TokenRescued(other, to, amount, block.timestamp);
        IERC20(other).safeTransfer(to, amount);
    }

    function _split(address payer, uint256 gross) private {
        if (gross == 0) revert ZeroAmount();
        uint256 cut = Math.mulDiv(gross, basisPoints, BPS);

        totalRouted += gross;
        totalToTreasury += cut;
        _recordActivity();
        emit Routed(payer, gross, cut, block.timestamp);

        if (cut != 0) {
            token.forceApprove(address(treasury), cut);
            treasury.deposit(cut);
        }
        if (gross != cut) token.safeTransfer(destination, gross - cut);
    }

    function _setBasisPoints(uint16 newBasisPoints) private {
        if (newBasisPoints > BPS) revert InvalidBasisPoints();
        _recordActivity();
        emit BasisPointsUpdated(basisPoints, newBasisPoints, block.timestamp);
        basisPoints = newBasisPoints;
    }

    function _setDestination(address newDestination) private {
        if (newDestination == address(0)) revert ZeroAddress();
        if (newDestination == address(this) || newDestination == address(treasury)) revert InvalidDestination();
        _recordActivity();
        emit DestinationUpdated(destination, newDestination, block.timestamp);
        destination = newDestination;
    }

    function _transferOwnership(address newOwner) internal override {
        _recordActivity();
        super._transferOwnership(newOwner);
    }
}
