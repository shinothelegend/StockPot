// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console2} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

import {FeeToStockTreasury} from "../src/FeeToStockTreasury.sol";
import {FeeRouter} from "../src/FeeRouter.sol";
import {ICLFactory, ICLSwapRouter} from "../src/interfaces/IAero.sol";

/// @notice Runs against Base mainnet state: real USDC, the real NVDAc B20 token and the real Aerodrome pool.
///         Set BASE_RPC_URL to override the public endpoint.
contract ForkTest is Test {
    address constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address constant NVDAC = 0xb20000000000000000000078ee7ce2fE4908108C;
    address constant CL_FACTORY = 0x9CB220581b91b0C83223012FE69688b92aD07a76;
    address constant CL_ROUTER = 0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418;
    int24 constant SPACING = 10;

    FeeToStockTreasury treasury;
    address pool;
    address owner = makeAddr("owner");
    address spender = makeAddr("spender");
    address alice = makeAddr("alice");
    address attacker = makeAddr("attacker");

    function setUp() public {
        vm.createSelectFork(vm.envOr("BASE_RPC_URL", string("https://base-rpc.publicnode.com")));
        pool = ICLFactory(CL_FACTORY).getPool(USDC, NVDAC, SPACING);
        treasury = new FeeToStockTreasury(
            FeeToStockTreasury.Config({
                name: "Fork Community",
                inputToken: USDC,
                stockToken: NVDAC,
                pool: pool,
                swapRouter: CL_ROUTER,
                owner: owner,
                spender: spender,
                maxDeviationBps: 300,
                twapWindow: 900
            })
        );
        deal(USDC, alice, 10_000e6);
        vm.prank(alice);
        IERC20(USDC).approve(address(treasury), type(uint256).max);
    }

    function test_fork_depositAndBuyRealStock() public {
        uint256 floor = treasury.minAcceptableOut(100e6);
        vm.prank(alice);
        uint256 out = treasury.depositAndBuy(100e6, floor);

        assertGe(out, floor);
        assertEq(treasury.stockBalance(), out);
        assertEq(IERC20(NVDAC).balanceOf(address(treasury)), out);
        assertEq(treasury.pendingInput(), 0);
        assertEq(treasury.totalInputSpent(), 100e6);
        console2.log("100 USDC bought NVDAc (8 decimals):", out);
    }
}
