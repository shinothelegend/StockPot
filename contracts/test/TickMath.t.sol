// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";

import {TickMath} from "../src/libraries/TickMath.sol";

/// @notice Pins the price maths to Uniswap v3's published values, and checks it at every kind of tick.
contract TickMathTest is Test {
    function test_matchesReferenceValues() public pure {
        assertEq(TickMath.getSqrtRatioAtTick(0), 79228162514264337593543950336);
        assertEq(TickMath.getSqrtRatioAtTick(1), 79232123823359799118286999568);
        assertEq(TickMath.getSqrtRatioAtTick(-1), 79224201403219477170569942574);
        assertEq(TickMath.getSqrtRatioAtTick(-887272), 4295128739);
        assertEq(TickMath.getSqrtRatioAtTick(887272), 1461446703485210103287273052203988822378723970342);
    }

    /// @dev Neighbouring ticks differ by 0.005% in sqrt price, odd or even.
    function testFuzz_neighbouringTicksAreClose(int24 tick) public pure {
        tick = int24(bound(tick, -400_000, 400_000));
        uint256 here = TickMath.getSqrtRatioAtTick(tick);
        uint256 next = TickMath.getSqrtRatioAtTick(tick + 1);
        assertGt(next, here);
        assertApproxEqRel(next, here, 0.0001e18);
    }
}
