"use client";

import { useEffect } from "react";
import { useAccount, useConfig } from "wagmi";

/**
 * wagmi restores wallets one after another and reports "reconnecting" until the last one has answered. One silent
 * extension leaves it there for good, although another wallet is already back: the header still offers to connect,
 * and connecting says "Connector already connected". So once a wallet is back, stop waiting for the rest.
 */
export function SettleRestoredWallet() {
  const config = useConfig();
  const { status, address, connector } = useAccount();

  useEffect(() => {
    if (status === "connected" || !address) return;
    const timer = setTimeout(() => {
      config.setState((state) => {
        // Until a wallet answers, the entry read back from storage is a stand-in with no methods. Leave that alone.
        const current = state.current ? state.connections.get(state.current) : undefined;
        return typeof current?.connector.getChainId === "function" ? { ...state, status: "connected" } : state;
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [status, address, connector, config]);

  return null;
}
