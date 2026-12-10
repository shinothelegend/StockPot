"use client";

import { useQuery } from "@tanstack/react-query";
import { parseAbi } from "viem";
import { usePublicClient } from "wagmi";
import { treasuryAbi } from "@/lib/contracts";
import { CHAIN_ID, METAQUOTER } from "@/lib/config";
import type { Treasury } from "./useTreasury";

const quoterAbi = parseAbi([
  "function quoteExactInputSingleV3(address pool, address tokenIn, uint256 amountIn, uint160 sqrtPriceLimitX96) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed)",
]);

export type BuyQuote = {
  amountIn: bigint;
  /** What the pool would pay out right now. */
  expectedOut: bigint;
  /** The least the contract will accept, from the pool's average price. */
  floor: bigint;
  /** What the transaction asks for: the quote less slippage, never below the floor. */
  minOut: bigint;
  /** True when the current price is so far from the average that a buy would revert. */
  blocked: boolean;
};

/** Quote a buy of the pending balance plus `extra`, which is what `buy` / `depositAndBuy` would swap. */
export function useBuyQuote(treasury: Treasury | undefined, extra: bigint, slippageBps: number) {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const amountIn = (treasury?.pending ?? 0n) + extra;

  return useQuery({
    queryKey: ["quote", treasury?.address, amountIn.toString(), slippageBps],
    enabled: !!client && !!treasury && amountIn > 0n,
    refetchInterval: 8_000,
    queryFn: async (): Promise<BuyQuote> => {
      const [simulation, floor] = await Promise.all([
        client!.simulateContract({
          address: METAQUOTER,
          abi: quoterAbi,
          functionName: "quoteExactInputSingleV3",
          args: [treasury!.pool, treasury!.inputToken, amountIn, 0n],
        }),
        client!.readContract({
          address: treasury!.address,
          abi: treasuryAbi,
          functionName: "minAcceptableOut",
          args: [amountIn],
        }),
      ]);
      const expectedOut = simulation.result[0];
      const slipped = (expectedOut * BigInt(10_000 - slippageBps)) / 10_000n;
      return {
        amountIn,
        expectedOut,
        floor,
        minOut: slipped > floor ? slipped : floor,
        blocked: expectedOut < floor,
      };
    },
  });
}
