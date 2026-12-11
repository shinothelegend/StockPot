"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { IS_DEMO, MARKET } from "@/lib/config";

export type Stock = {
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
  icon: string | null;
  isin: string | null;
  multiplier: number;
  navPrice: number | null;
  navUpdatedAt: string | null;
};

/** The testnet has no tokenized stocks, so the demo lists its one test token. */
const DEMO_STOCKS: Stock[] = MARKET
  ? [
      {
        address: MARKET.stock,
        symbol: "dNVDAc",
        name: "Demo NVIDIA (test token, not a share)",
        decimals: 8,
        icon: null,
        isin: null,
        multiplier: 1,
        navPrice: null,
        navUpdatedAt: null,
      },
    ]
  : [];

export function useStocks() {
  return useQuery({
    queryKey: ["stocks"],
    queryFn: async (): Promise<Stock[]> => {
      if (IS_DEMO) return DEMO_STOCKS;
      const res = await fetch("/api/stocks");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load stocks");
      return body.stocks;
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export function findStock(stocks: Stock[] | undefined, address: string | undefined) {
  if (!stocks || !address) return undefined;
  return stocks.find((s) => s.address.toLowerCase() === address.toLowerCase());
}
