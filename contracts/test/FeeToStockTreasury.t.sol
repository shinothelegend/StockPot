// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {FeeToStockTreasury} from "../src/FeeToStockTreasury.sol";
import {FeeRouter} from "../src/FeeRouter.sol";
import {MockERC20, MockFactory, MockFeeOnTransferERC20, MockPool, MockRouter} from "./mocks/Mocks.sol";

contract FeeToStockTreasuryTest is Test {
    MockERC20 usdc;
    MockERC20 stock;
    MockPool pool;
    MockFactory factory;
    MockRouter router;
    FeeToStockTreasury treasury;

    address owner = makeAddr("owner");
    address spender = makeAddr("spender");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address community = makeAddr("community");

    function setUp() public {
        usdc = new MockERC20("USDC", 6);
        stock = new MockERC20("NVDAc", 8);
        pool = new MockPool(address(usdc), address(stock));
        factory = new MockFactory();
        factory.setPool(address(pool));
        router = new MockRouter(address(factory));
        treasury = new FeeToStockTreasury(_config(address(usdc), address(pool)));

        usdc.mint(alice, 1_000_000e6);
        vm.prank(alice);
        usdc.approve(address(treasury), type(uint256).max);
    }

    function _config(address input, address pool_) internal view returns (FeeToStockTreasury.Config memory) {
        return FeeToStockTreasury.Config({
            name: "Test Community",
            inputToken: input,
            stockToken: address(stock),
            pool: pool_,
            swapRouter: address(router),
            owner: owner,
            spender: spender,
            maxDeviationBps: 300,
            twapWindow: 900
        });
    }

    function _deposit(uint256 amount) internal {
        vm.prank(alice);
        treasury.deposit(amount);
    }

    // ---- construction ----

    function test_constructorSetsDisclosedConfig() public view {
        assertEq(treasury.name(), "Test Community");
        assertEq(treasury.owner(), owner);
        assertEq(treasury.spender(), spender);
        assertEq(treasury.tickSpacing(), 10);
        assertEq(treasury.maxDeviationBps(), 300);
        assertEq(treasury.activityCount(), 1);
    }

    function test_constructorRejectsBadConfig() public {
        FeeToStockTreasury.Config memory c = _config(address(usdc), address(pool));
        c.spender = address(0);
        vm.expectRevert(FeeToStockTreasury.ZeroAddress.selector);
        new FeeToStockTreasury(c);

        c = _config(address(usdc), address(pool));
        c.maxDeviationBps = 1_001;
        vm.expectRevert(FeeToStockTreasury.InvalidConfig.selector);
        new FeeToStockTreasury(c);

        c = _config(address(usdc), address(pool));
        c.twapWindow = 60;
        vm.expectRevert(FeeToStockTreasury.InvalidConfig.selector);
        new FeeToStockTreasury(c);

        c = _config(address(usdc), address(new MockPool(address(usdc), address(stock))));
        vm.expectRevert(FeeToStockTreasury.InvalidPool.selector);
        new FeeToStockTreasury(c);
    }

    // ---- deposit ----

    function test_depositRecordsAndEmits() public {
        vm.expectEmit(true, false, false, true, address(treasury));
        emit FeeToStockTreasury.FeeDeposited(alice, 100e6, 100e6, block.timestamp);
        _deposit(100e6);
        assertEq(treasury.pendingInput(), 100e6);
        assertEq(treasury.totalDeposited(), 100e6);
    }

    function test_depositZeroReverts() public {
        vm.expectRevert(FeeToStockTreasury.ZeroAmount.selector);
        _deposit(0);
    }

    function test_feeOnTransferDepositRecordsWhatArrived() public {
        MockFeeOnTransferERC20 fot = new MockFeeOnTransferERC20();
        MockPool p = new MockPool(address(fot), address(stock));
        factory.setPool(address(p));
        FeeToStockTreasury t = new FeeToStockTreasury(_config(address(fot), address(p)));
        fot.mint(alice, 1_000);
        vm.startPrank(alice);
        fot.approve(address(t), 1_000);
        t.deposit(1_000);
        vm.stopPrank();
        assertEq(t.totalDeposited(), 990);
        assertEq(t.pendingInput(), 990);
    }
}
