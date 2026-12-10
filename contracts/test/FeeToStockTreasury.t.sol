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

    // ---- buy ----

    function test_anyoneCanBuyEverythingPending() public {
        _deposit(100e6);
        _deposit(50e6);
        vm.prank(bob);
        uint256 out = treasury.buy(0);
        assertEq(out, 150e6);
        assertEq(treasury.pendingInput(), 0);
        assertEq(treasury.stockBalance(), 150e6);
        assertEq(treasury.totalStockBought(), 150e6);
        assertEq(treasury.totalInputSpent(), 150e6);
        assertEq(treasury.purchaseCount(), 1);
        assertEq(usdc.allowance(address(treasury), address(router)), 0);
    }

    function test_buyWithNothingPendingReverts() public {
        vm.expectRevert(FeeToStockTreasury.NothingPending.selector);
        treasury.buy(0);
    }

    function test_callerCannotBuyBelowThePriceFloor() public {
        _deposit(100e6);
        router.setRate(9_699); // just worse than the 3% tolerance at tick 0 (1:1)
        vm.prank(bob);
        vm.expectRevert(
            abi.encodeWithSelector(FeeToStockTreasury.InsufficientOutput.selector, 96_990_000, 97_000_000)
        );
        treasury.buy(0);

        router.setRate(9_700);
        treasury.buy(0);
        assertEq(treasury.stockBalance(), 97e6);
    }

    function test_callerCanDemandMoreThanTheFloor() public {
        _deposit(100e6);
        router.setRate(9_900);
        vm.expectRevert(
            abi.encodeWithSelector(FeeToStockTreasury.InsufficientOutput.selector, 99_000_000, 99_500_000)
        );
        treasury.buy(99_500_000);
    }

    function test_maliciousRouterCannotTakeMoneyForNothing() public {
        _deposit(100e6);
        router.setRate(0);
        vm.expectRevert();
        treasury.buy(0);
        assertEq(treasury.pendingInput(), 100e6);
    }

    function test_partialPullIsRecordedAsSpent() public {
        _deposit(100e6);
        router.setPull(5_000);
        treasury.buy(0);
        assertEq(treasury.totalInputSpent(), 50e6);
        assertEq(treasury.pendingInput(), 50e6);
    }

    function test_reentrancyIsBlocked() public {
        _deposit(100e6);
        router.setReenter(abi.encodeCall(FeeToStockTreasury.buy, (0)));
        treasury.buy(0);
        assertFalse(router.reentrySucceeded());
        assertEq(router.reentryError(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
    }

    function test_depositAndBuyIncludesEarlierPending() public {
        _deposit(10e6);
        vm.prank(alice);
        uint256 out = treasury.depositAndBuy(5e6, 15e6);
        assertEq(out, 15e6);
    }

    function test_floorFollowsAveragePrice() public {
        pool.setTick(6932); // 1.0001^6932 ~= 2
        uint256 quote = treasury.twapQuote(1e6);
        // usdc was deployed first or second; either way the quote is 2x or 0.5x.
        if (address(usdc) < address(stock)) assertApproxEqRel(quote, 2e6, 1e15);
        else assertApproxEqRel(quote, 5e5, 1e15);
    }

    function test_negativeTickQuote() public {
        pool.setTick(-2390);
        uint256 quote = treasury.twapQuote(100e6);
        uint256 expected = address(usdc) < address(stock) ? 78_744_000 : 126_994_000;
        assertApproxEqRel(quote, expected, 1e15);
    }

    // ---- withdraw ----

    function test_onlySpenderWithdraws() public {
        _deposit(100e6);
        vm.prank(owner);
        vm.expectRevert(FeeToStockTreasury.NotSpender.selector);
        treasury.withdraw(address(usdc), owner, 1e6);

        vm.prank(spender);
        treasury.withdraw(address(usdc), bob, 40e6);
        assertEq(usdc.balanceOf(bob), 40e6);

        treasury.buy(0);
        vm.prank(spender);
        treasury.withdraw(address(stock), bob, 60e6);
        assertEq(stock.balanceOf(bob), 60e6);
    }

    function test_withdrawRejectsOtherTokens() public {
        MockERC20 other = new MockERC20("X", 18);
        vm.prank(spender);
        vm.expectRevert(FeeToStockTreasury.UnsupportedToken.selector);
        treasury.withdraw(address(other), bob, 1);
    }

    // ---- admin ----

    function test_pauseStopsDepositsAndBuysButNotWithdrawals() public {
        _deposit(100e6);
        vm.prank(owner);
        treasury.pause();

        vm.expectRevert(Pausable.EnforcedPause.selector);
        _deposit(1e6);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        treasury.buy(0);

        vm.prank(spender);
        treasury.withdraw(address(usdc), spender, 100e6);

        vm.prank(owner);
        vm.expectRevert(FeeToStockTreasury.UnpauseBeforeRenouncing.selector);
        treasury.renounceOwnership();
    }

    function test_onlyOwnerAdministers() public {
        vm.startPrank(bob);
        bytes memory notOwner = abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, bob);
        vm.expectRevert(notOwner);
        treasury.pause();
        vm.expectRevert(notOwner);
        treasury.setSpender(bob);
        vm.expectRevert(notOwner);
        treasury.setSwapRouter(address(router));
        vm.expectRevert(notOwner);
        treasury.rescueToken(address(1), bob, 1);
        vm.stopPrank();
    }

    function test_ownershipIsTwoStep() public {
        vm.prank(owner);
        treasury.transferOwnership(bob);
        assertEq(treasury.owner(), owner);
        vm.prank(bob);
        treasury.acceptOwnership();
        assertEq(treasury.owner(), bob);
    }

    function test_rescueOnlyUnrelatedTokens() public {
        MockERC20 other = new MockERC20("X", 18);
        other.mint(address(treasury), 5);
        vm.startPrank(owner);
        treasury.rescueToken(address(other), bob, 5);
        vm.expectRevert(FeeToStockTreasury.ProtectedToken.selector);
        treasury.rescueToken(address(usdc), bob, 1);
        vm.expectRevert(FeeToStockTreasury.ProtectedToken.selector);
        treasury.rescueToken(address(stock), bob, 1);
        vm.stopPrank();
        assertEq(other.balanceOf(bob), 5);
    }

    function test_rejectsEth() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(treasury).call{value: 1}("");
        assertFalse(ok);
    }

    // ---- activity index ----

    function test_activityBlocksAreDistinctAndPaged() public {
        vm.roll(100);
        _deposit(1e6);
        _deposit(1e6);
        vm.roll(200);
        treasury.buy(0);
        assertEq(treasury.activityCount(), 3);
        uint64[] memory page = treasury.activityBlocks(1, 10);
        assertEq(page.length, 2);
        assertEq(page[0], 100);
        assertEq(page[1], 200);
        assertEq(treasury.activityBlocks(3, 10).length, 0);
        assertEq(treasury.activityBlocks(0, type(uint256).max).length, 3);
    }

    // ---- fee router ----

    function _router(uint16 bps) internal returns (FeeRouter r) {
        r = new FeeRouter(address(treasury), community, bps, owner);
        vm.prank(alice);
        usdc.approve(address(r), type(uint256).max);
    }

    function test_routeSplitsByDisclosedShare() public {
        FeeRouter r = _router(250);
        vm.expectEmit(true, false, false, true, address(r));
        emit FeeRouter.Routed(alice, 1_000e6, 25e6, block.timestamp);
        vm.prank(alice);
        r.route(1_000e6);
        assertEq(treasury.pendingInput(), 25e6);
        assertEq(treasury.totalDeposited(), 25e6);
        assertEq(usdc.balanceOf(community), 975e6);
        assertEq(usdc.balanceOf(address(r)), 0);
        assertEq(r.totalRouted(), 1_000e6);
        assertEq(r.totalToTreasury(), 25e6);
    }

    function test_flushSplitsDirectTransfers() public {
        FeeRouter r = _router(1_000);
        usdc.mint(address(r), 500e6);
        vm.prank(bob);
        r.flush();
        assertEq(treasury.pendingInput(), 50e6);
        assertEq(usdc.balanceOf(community), 450e6);
        vm.expectRevert(FeeRouter.ZeroAmount.selector);
        r.flush();
    }

    function test_routerAdmin() public {
        FeeRouter r = _router(100);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, address(this)));
        r.setBasisPoints(1);

        vm.startPrank(owner);
        vm.expectRevert(FeeRouter.InvalidBasisPoints.selector);
        r.setBasisPoints(10_001);
        vm.expectRevert(FeeRouter.InvalidDestination.selector);
        r.setDestination(address(treasury));
        vm.expectRevert(FeeRouter.ProtectedToken.selector);
        r.rescueToken(address(usdc), owner, 1);
        r.setBasisPoints(10_000);
        r.setDestination(bob);
        vm.stopPrank();

        vm.prank(alice);
        r.route(10e6);
        assertEq(treasury.pendingInput(), 10e6);
        assertEq(usdc.balanceOf(bob), 0);
    }

    function testFuzz_routeNeverLosesFunds(uint96 amount, uint16 bps) public {
        amount = uint96(bound(amount, 1, 1_000_000e6));
        bps = uint16(bound(bps, 0, 10_000));
        FeeRouter r = _router(bps);
        vm.prank(alice);
        r.route(amount);
        assertEq(treasury.pendingInput() + usdc.balanceOf(community), amount);
        assertEq(treasury.pendingInput(), (uint256(amount) * bps) / 10_000);
    }
}
