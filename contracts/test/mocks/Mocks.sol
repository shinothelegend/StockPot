// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ICLSwapRouter} from "../../src/interfaces/IAero.sol";

contract MockERC20 is ERC20 {
    uint8 private immutable _decimals;

    constructor(string memory symbol_, uint8 decimals_) ERC20(symbol_, symbol_) {
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev Burns 1% of every transfer.
contract MockFeeOnTransferERC20 is ERC20 {
    constructor() ERC20("FOT", "FOT") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from == address(0) || to == address(0)) return super._update(from, to, value);
        uint256 fee = value / 100;
        super._update(from, address(0), fee);
        super._update(from, to, value - fee);
    }
}

/// @dev A pool whose average tick is whatever the test sets.
contract MockPool {
    address public immutable token0;
    address public immutable token1;
    int24 public constant tickSpacing = 10;
    int24 public tick;

    constructor(address a, address b) {
        (token0, token1) = a < b ? (a, b) : (b, a);
    }

    function setTick(int24 newTick) external {
        tick = newTick;
    }

    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (int56[] memory cumulatives, uint160[] memory spl)
    {
        cumulatives = new int56[](secondsAgos.length);
        spl = new uint160[](secondsAgos.length);
        for (uint256 i; i < secondsAgos.length; ++i) {
            cumulatives[i] = -int56(tick) * int56(uint56(secondsAgos[i]));
        }
    }
}

contract MockFactory {
    address public pool;

    function setPool(address p) external {
        pool = p;
    }

    function getPool(address, address, int24) external view returns (address) {
        return pool;
    }
}

/// @dev Pays out `amountIn * rateBps / 10000` of the output token (1:1 raw units at 10000), ignoring the caller's
///      minimum, so tests can prove the treasury enforces it on its own.
contract MockRouter {
    address public immutable factory;
    uint256 public rateBps = 10_000;
    uint256 public pullBps = 10_000;
    bytes public reenter;
    bool public reentrySucceeded;
    bytes4 public reentryError;

    constructor(address factory_) {
        factory = factory_;
    }

    function setRate(uint256 r) external {
        rateBps = r;
    }

    function setPull(uint256 p) external {
        pullBps = p;
    }

    function setReenter(bytes calldata data) external {
        reenter = data;
    }

    function exactInputSingle(ICLSwapRouter.ExactInputSingleParams calldata p) external returns (uint256 out) {
        IERC20(p.tokenIn).transferFrom(msg.sender, address(this), (p.amountIn * pullBps) / 10_000);
        if (reenter.length != 0) {
            (bool ok, bytes memory ret) = msg.sender.call(reenter);
            reentrySucceeded = ok;
            if (!ok) reentryError = bytes4(ret);
        }
        out = (p.amountIn * rateBps) / 10_000;
        if (out != 0) MockERC20(p.tokenOut).mint(p.recipient, out);
    }
}
