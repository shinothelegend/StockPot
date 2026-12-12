"use client";

import { useState, type ReactNode } from "react";
import { OnchainKitProvider } from "@coinbase/onchainkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { base, baseSepolia } from "viem/chains";
import { createConfig, fallback, http, WagmiProvider } from "wagmi";
import { coinbaseWallet, injected } from "wagmi/connectors";
import { SettleRestoredWallet } from "@/components/SettleRestoredWallet";
import { CHAIN, FALLBACK_RPC_URL, RPC_URL } from "@/lib/config";

const primary = http(RPC_URL, { batch: { batchSize: 10 }, retryCount: 4 });
// A local fork must never fall back to the real chain: the two would disagree.
const isLocal = /\/\/(localhost|127\.0\.0\.1)/.test(RPC_URL);

function transport() {
  return isLocal ? primary : fallback([primary, http(FALLBACK_RPC_URL, { batch: { batchSize: 10 } })]);
}

const wagmi = createConfig({
  chains: [CHAIN],
  connectors: [injected(), coinbaseWallet({ appName: "Stockpot" })],
  // Only the active chain is ever used; both keys satisfy the config type.
  transports: { [base.id]: transport(), [baseSepolia.id]: transport() },
  batch: { multicall: true },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={wagmi}>
      <SettleRestoredWallet />
      <QueryClientProvider client={queryClient}>
        <OnchainKitProvider
          chain={CHAIN}
          apiKey={process.env.NEXT_PUBLIC_ONCHAINKIT_API_KEY}
          // OnchainKit's usage analytics are blocked by CORS on this origin and only fill the console with errors.
          analytics={false}
          config={{ appearance:{ name: "Stockpot", mode: "auto" }, wallet: { display: "modal", supportedWallets: { rabby: true, trust: true, frame: true } } }}
        >
          {children}
        </OnchainKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
