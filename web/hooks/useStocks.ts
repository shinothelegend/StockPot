"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";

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

export function useStocks() {
  return useQuery({
    queryKey: ["stocks"],
    queryFn: async (): Promise<Stock[]> => {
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
