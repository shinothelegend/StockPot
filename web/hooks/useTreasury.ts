"use client";

import { erc20Abi, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { feeRouterAbi, treasuryAbi } from "@/lib/contracts";
import { CHAIN_ID } from "@/lib/config";

const REFRESH = 5_000;

export type Treasury = {
  address: Address;
  name: string;
  owner: Address;
  spender: Address;
  paused: boolean;
  inputToken: Address;
  inputSymbol: string;
  inputDecimals: number;
  stockToken: Address;
  pool: Address;
  swapRouter: Address;
  maxDeviationBps: number;
  twapWindow: number;
  pending: bigint;
  stockBalance: bigint;
  totalDeposited: bigint;
  totalInputSpent: bigint;
  totalStockBought: bigint;
  purchaseCount: bigint;
};

const fields = [
  "name",
  "owner",
  "spender",
  "paused",
  "inputToken",
  "stockToken",
  "pool",
  "swapRouter",
  "maxDeviationBps",
  "twapWindow",
  "pendingInput",
  "stockBalance",
  "totalDeposited",
  "totalInputSpent",
  "totalStockBought",
  "purchaseCount",
] as const;

export function useTreasury(address: Address | null) {
  const state = useReadContracts({
    allowFailure: false,
    contracts: fields.map((functionName) => ({
      address: address!,
      abi: treasuryAbi,
      functionName,
      chainId: CHAIN_ID,
    })),
    query: { enabled: !!address, refetchInterval: REFRESH },
  });

  const values = state.data as unknown[] | undefined;
  const raw = values
    ? (Object.fromEntries(fields.map((f, i) => [f, values[i]])) as Record<(typeof fields)[number], never>)
    : undefined;

  const token = useReadContracts({
    allowFailure: false,
    contracts: [
      { address: raw?.inputToken as unknown as Address, abi: erc20Abi, functionName: "symbol", chainId: CHAIN_ID },
      { address: raw?.inputToken as unknown as Address, abi: erc20Abi, functionName: "decimals", chainId: CHAIN_ID },
    ],
    query: { enabled: !!raw, staleTime: Infinity },
  });

  const data: Treasury | undefined =
    address && raw && token.data
      ? {
          ...(raw as unknown as Omit<Treasury, "address" | "pending" | "inputSymbol" | "inputDecimals">),
          address,
          pending: raw.pendingInput,
          inputSymbol: token.data[0] as string,
          inputDecimals: Number(token.data[1]),
        }
      : undefined;

  return { data, error: state.error ?? token.error, isLoading: state.isLoading || token.isLoading };
}

export type Router = {
  address: Address;
  treasury: Address;
  owner: Address;
  destination: Address;
  basisPoints: number;
  totalRouted: bigint;
  totalToTreasury: bigint;
};

const routerFields = ["treasury", "owner", "destination", "basisPoints", "totalRouted", "totalToTreasury"] as const;

export function useFeeRouter(address: Address | null) {
  const state = useReadContracts({
    allowFailure: false,
    contracts: routerFields.map((functionName) => ({
      address: address!,
      abi: feeRouterAbi,
      functionName,
      chainId: CHAIN_ID,
    })),
    query: { enabled: !!address, refetchInterval: REFRESH },
  });

  const values = state.data as unknown[] | undefined;
  const data: Router | undefined =
    address && values
      ? ({ address, ...Object.fromEntries(routerFields.map((f, i) => [f, values[i]])) } as Router)
      : undefined;

  return { data, error: state.error };
}
