"use client";

import { useQuery } from "@tanstack/react-query";
import { erc20Abi, parseAbi, zeroAddress, type Address } from "viem";
import { usePublicClient } from "wagmi";
import { CHAIN_ID, CL_FACTORY, TICK_SPACINGS } from "@/lib/config";
import type { Stock } from "./useStocks";

const factoryAbi = parseAbi(["function getPool(address, address, int24) view returns (address)"]);

export type StockPool = { stock: Stock; pool: Address; tickSpacing: number; inputHeld: bigint };

/**
 * Which stocks can actually be bought with `input`: for every stock in the API, look for an Aerodrome pool and
 * how much of the input token it holds. Deepest first.
 */
export function useStockPools(stocks: Stock[] | undefined, input: Address | null) {
  const client = usePublicClient({ chainId: CHAIN_ID });
  return useQuery({
    queryKey: ["stock-pools", input, stocks?.length],
    enabled: !!client && !!stocks && !!input,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<StockPool[]> => {
      const pairs = stocks!.flatMap((stock) => TICK_SPACINGS.map((tickSpacing) => ({ stock, tickSpacing })));
      const pools = await client!.multicall({
        allowFailure: false,
        batchSize: 8_000,
        contracts: pairs.map((p) => ({
          address: CL_FACTORY,
          abi: factoryAbi,
          functionName: "getPool" as const,
          args: [input!, p.stock.address, p.tickSpacing] as const,
        })),
      });
      const found = pairs.flatMap((p, i) => (pools[i] === zeroAddress ? [] : [{ ...p, pool: pools[i] as Address }]));
      const held = await client!.multicall({
        allowFailure: false,
        contracts: found.map((f) => ({
          address: input!,
          abi: erc20Abi,
          functionName: "balanceOf" as const,
          args: [f.pool] as const,
        })),
      });
      const best = new Map<string, StockPool>();
      found.forEach((f, i) => {
        const candidate = { ...f, inputHeld: held[i] as bigint };
        const current = best.get(f.stock.address);
        if (!current || candidate.inputHeld > current.inputHeld) best.set(f.stock.address, candidate);
      });
      return [...best.values()].filter((p) => p.inputHeld > 0n).sort((a, b) => (b.inputHeld > a.inputHeld ? 1 : -1));
    },
  });
}
