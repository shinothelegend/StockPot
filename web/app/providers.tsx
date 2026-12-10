"use client";

import { useState, type ReactNode } from "react";
import { OnchainKitProvider } from "@coinbase/onchainkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { base } from "viem/chains";
import { createConfig, fallback, http, WagmiProvider } from "wagmi";
import { coinbaseWallet, injected } from "wagmi/connectors";
import { RPC_URL } from "@/lib/config";

const primary = http(RPC_URL, { batch: { batchSize: 10 }, retryCount: 4 });
// A local fork must never fall back to the real chain: the two would disagree.
const isLocal = /\/\/(localhost|127\.0\.0\.1)/.test(RPC_URL);

const wagmi = createConfig({
  chains: [base],
  connectors: [injected(), coinbaseWallet({ appName: "Stockpot" })],
  transports: {
    [base.id]: isLocal
      ? primary
      : fallback([primary, http("https://base-rpc.publicnode.com", { batch: { batchSize: 10 } })]),
  },
  batch: { multicall: true },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={wagmi}>
      <QueryClientProvider client={queryClient}>
        <OnchainKitProvider
          chain={base}
          apiKey={process.env.NEXT_PUBLIC_ONCHAINKIT_API_KEY}
          config={{ appearance: { name: "Stockpot", mode: "auto" }, wallet: { display: "modal", supportedWallets: { rabby: true, trust: true, frame: true } } }}
        >
          {children}
        </OnchainKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
