// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";

import {DemoToken} from "../src/demo/DemoMarket.sol";
import {DemoSetup} from "../src/demo/DemoSetup.sol";

contract DemoMarketTest is Test {
    address user = makeAddr("user");
    DemoSetup demo;

    function setUp() public {
        vm.prank(user);
        demo = new DemoSetup("Demo Community");
    }

    function test_setupGivesTheSenderControl() public view {
        assertEq(demo.treasury().owner(), user);
        assertEq(demo.treasury().spender(), user);
        assertEq(demo.feeRouter().owner(), user);
        assertEq(demo.usdc().balanceOf(user), 1_000e6);
    }

    function test_depositBuyRouteAndWithdraw() public {
        vm.startPrank(user);
        demo.usdc().approve(address(demo.treasury()), type(uint256).max);
        uint256 out = demo.treasury().depositAndBuy(3e6, 0);
        assertApproxEqRel(out, 2_363_000, 0.001e18); // 3 USDC at 0.79, less 0.3%

        demo.usdc().approve(address(demo.feeRouter()), 20e6);
        demo.feeRouter().route(20e6);
        assertEq(demo.treasury().pendingInput(), 1e6);
        assertGt(demo.treasury().buy(0), 0);

        uint256 held = demo.stock().balanceOf(address(demo.treasury()));
        demo.treasury().withdraw(address(demo.stock()), user, held);
        assertEq(demo.stock().balanceOf(user), held);
        vm.stopPrank();
    }

    function test_onlyTheExchangeMintsTestStock() public {
        DemoToken stock = demo.stock();
        vm.expectRevert(DemoToken.NotAllowed.selector);
        stock.mint(user, 1);
        vm.expectRevert(DemoToken.NotAllowed.selector);
        stock.setMinter(user);
    }

    function test_faucetIsCapped() public {
        DemoToken usdc = demo.usdc();
        usdc.mint(user, 10_000e6);
        vm.expectRevert(DemoToken.NotAllowed.selector);
        usdc.mint(user, 10_000e6 + 1);
    }
}
