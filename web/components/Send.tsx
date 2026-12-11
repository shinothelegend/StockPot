"use client";

import { useRef } from "react";

import {
  Transaction,
  TransactionButton,
  TransactionStatus,
  TransactionStatusAction,
  TransactionStatusLabel,
} from "@coinbase/onchainkit/transaction";
import { ConnectWallet } from "@coinbase/onchainkit/wallet";
import { useQueryClient } from "@tanstack/react-query";
import { concatHex, encodeFunctionData, type Abi, type Address, type Hex } from "viem";
import { useAccount } from "wagmi";
import { DATA_SUFFIX } from "@/lib/builder";
import { CHAIN_ID } from "@/lib/config";

export type Call = { to: Address; data: Hex; gas?: bigint };

/**
 * Gas limit for calls that swap. Aerodrome's pool hook reverts with "IG" unless 250,000 gas remains when it records
 * a price observation, and an estimate taken before one is due comes out too low. Unused gas is not charged.
 */
const SWAP_GAS = 1_500_000n;
const SWAPPING = new Set(["buy", "depositAndBuy"]);

/** Encode a contract call and attribute it to the app's Builder Code. */
export function call(to: Address, abi: Abi, functionName: string, args: readonly unknown[]): Call {
  const data = encodeFunctionData({ abi, functionName, args });
  return {
    to,
    data: DATA_SUFFIX ? concatHex([data, DATA_SUFFIX]) : data,
    ...(SWAPPING.has(functionName) ? { gas: SWAP_GAS } : {}),
  };
}

/**
 * One OnchainKit transaction button. `calls` runs when pressed, so quotes and allowances are fresh. Wallets that
 * can batch send everything at once; others sign one call at a time.
 */
export function Send({
  label,
  calls,
  disabled,
  onDone,
}: {
  label: string;
  calls: () => Promise<Call[]>;
  disabled?: boolean;
  onDone?: () => void;
}) {
  const { isConnected } = useAccount();
  const queryClient = useQueryClient();
  // OnchainKit calls onSuccess again on every re-render while the status is "success". Refreshing the data
  // re-renders, so without this guard it loops and floods the RPC.
  const handled = useRef("");

  if (!isConnected) return <ConnectWallet disconnectedLabel="Connect wallet to continue" />;

  return (
    <Transaction
      chainId={CHAIN_ID}
      calls={calls}
      // Batching wallets take the suffix as a capability; the type only lists paymasters.
      capabilities={DATA_SUFFIX ? ({ dataSuffix: { value: DATA_SUFFIX, optional: true } } as never) : undefined}
      onSuccess={({ transactionReceipts }) => {
        const id = transactionReceipts.map((r) => r.transactionHash).join();
        if (handled.current === id) return;
        handled.current = id;
        void queryClient.invalidateQueries();
        onDone?.();
      }}
      resetAfter={6_000}
    >
      <TransactionButton text={label} disabled={disabled} className="send-button" />
      <TransactionStatus>
        <TransactionStatusLabel />
        <TransactionStatusAction />
      </TransactionStatus>
    </Transaction>
  );
}
