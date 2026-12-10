"use client";

import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { parseEventLogs, type Address, type Hash, type PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import { feeRouterAbi, treasuryAbi } from "@/lib/contracts";
import { CHAIN_ID } from "@/lib/config";

/**
 * History is rebuilt from onchain events with `getLogs`. Nothing is persisted and no indexer is involved.
 *
 * Base produces blocks too quickly to scan every block since deployment, so both contracts keep a list of the
 * blocks in which they emitted something. We read that list, then ask for logs from those blocks only. Blocks are
 * fetched in pages of PAGE entries; a full page never changes, so it is cached for the life of the tab.
 */

const PAGE = 20;
const MAX_SPAN = 1_000n;

export type Activity = {
  key: string;
  name: string;
  source: "treasury" | "router";
  args: Record<string, unknown>;
  timestamp: bigint | undefined;
  blockNumber: bigint;
  logIndex: number;
  hash: Hash;
};

function useActivityBlocks(address: Address | null) {
  const client = usePublicClient({ chainId: CHAIN_ID });
  return useQuery({
    queryKey: ["activity-blocks", address],
    enabled: !!client && !!address,
    refetchInterval: 5_000,
    queryFn: async () => {
      const target = { address: address!, abi: treasuryAbi } as const;
      const count = await client!.readContract({ ...target, functionName: "activityCount" });
      const blocks: bigint[] = [];
      for (let start = 0n; start < count; start += 500n) {
        const page = await client!.readContract({ ...target, functionName: "activityBlocks", args: [start, 500n] });
        blocks.push(...page);
      }
      return blocks;
    },
  });
}

/** Merge nearby blocks into one request. */
function toRanges(blocks: readonly bigint[]) {
  const ranges: { from: bigint; to: bigint }[] = [];
  for (const block of blocks) {
    const last = ranges.at(-1);
    if (last && block - last.from <= MAX_SPAN) last.to = block;
    else ranges.push({ from: block, to: block });
  }
  return ranges;
}

async function fetchPage(client: PublicClient, address: Address, source: Activity["source"], blocks: bigint[]) {
  const abi = source === "treasury" ? treasuryAbi : feeRouterAbi;
  const logs = (
    await Promise.all(toRanges(blocks).map((r) => client.getLogs({ address, fromBlock: r.from, toBlock: r.to })))
  ).flat();

  return parseEventLogs({ abi, logs }).map((log): Activity => {
    const args = (log.args ?? {}) as Record<string, unknown>;
    return {
      key: `${log.transactionHash}-${log.logIndex}`,
      name: log.eventName,
      source,
      args,
      timestamp: args.timestamp as bigint | undefined,
      blockNumber: log.blockNumber!,
      logIndex: log.logIndex!,
      hash: log.transactionHash!,
    };
  });
}

export function useTreasuryHistory(treasury: Address | null, router: Address | null) {
  const client = usePublicClient({ chainId: CHAIN_ID });
  const treasuryBlocks = useActivityBlocks(treasury);
  const routerBlocks = useActivityBlocks(router);

  const pages = useMemo(() => {
    const out: { address: Address; source: Activity["source"]; blocks: bigint[] }[] = [];
    const add = (address: Address | null, source: Activity["source"], blocks?: bigint[]) => {
      if (!address || !blocks) return;
      for (let i = 0; i < blocks.length; i += PAGE) out.push({ address, source, blocks: blocks.slice(i, i + PAGE) });
    };
    add(treasury, "treasury", treasuryBlocks.data);
    add(router, "router", routerBlocks.data);
    return out;
  }, [treasury, router, treasuryBlocks.data, routerBlocks.data]);

  const results = useQueries({
    queries: pages.map((page) => ({
      queryKey: ["activity", page.address, page.blocks[0].toString(), page.blocks.at(-1)!.toString()],
      queryFn: () => fetchPage(client!, page.address, page.source, page.blocks),
      enabled: !!client,
      staleTime: Infinity,
      retry: 4,
    })),
  });

  const raw = results
    .flatMap((r) => r.data ?? [])
    .sort((a, b) => (a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1));

  // OpenZeppelin's pause and ownership events carry no timestamp. Borrow it from another event in the same block,
  // and only fetch the block header when there is none.
  const timestamps = new Map<bigint, bigint>();
  for (const item of raw) if (item.timestamp) timestamps.set(item.blockNumber, item.timestamp);
  const missing = [...new Set(raw.filter((i) => !timestamps.has(i.blockNumber)).map((i) => i.blockNumber.toString()))];
  const headers = useQueries({
    queries: missing.map((block) => ({
      queryKey: ["block-time", block],
      queryFn: async () => (await client!.getBlock({ blockNumber: BigInt(block) })).timestamp,
      enabled: !!client,
      staleTime: Infinity,
    })),
  });
  headers.forEach((h, i) => h.data && timestamps.set(BigInt(missing[i]), h.data));

  const items: Activity[] = raw.map((item) => ({ ...item, timestamp: timestamps.get(item.blockNumber) }));

  const listsLoaded = !!treasuryBlocks.data && (!router || !!routerBlocks.data);
  const complete = listsLoaded && results.every((r) => r.data);

  return {
    items,
    complete,
    loadedPages: results.filter((r) => r.data).length,
    totalPages: results.length,
    error: treasuryBlocks.error ?? routerBlocks.error ?? results.find((r) => r.error)?.error ?? null,
    retry: () => results.filter((r) => r.error).forEach((r) => r.refetch()),
  };
}
