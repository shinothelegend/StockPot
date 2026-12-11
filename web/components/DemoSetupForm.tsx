"use client";

import { useState } from "react";
import { ConnectWallet } from "@coinbase/onchainkit/wallet";
import { encodeDeployData } from "viem";
import { useAccount, usePublicClient, useSwitchChain, useWalletClient } from "wagmi";
import { CHAIN_ID, EXPLORER, IS_DEMO, MARKET } from "@/lib/config";
import { demoSetupAbi, demoSetupBytecode } from "@/lib/contracts";

/** Testnet demo: one transaction creates the test tokens and exchange, the treasury and the fee router. */
export function DemoSetupForm() {
  const { address: account, chainId } = useAccount();
  const { data: wallet } = useWalletClient();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();

  const [name, setName] = useState("Stockpot Demo Community");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  if (!IS_DEMO) return <p className="note">Setup is only for the testnet demo. On mainnet, use Create.</p>;

  async function create() {
    setError("");
    try {
      if (chainId !== CHAIN_ID) await switchChainAsync({ chainId: CHAIN_ID });
      setStatus("Confirm the transaction in your wallet…");
      const hash = await wallet!.sendTransaction({
        data: encodeDeployData({ abi: demoSetupAbi, bytecode: demoSetupBytecode, args: [name.trim()] }),
        chain: wallet!.chain,
      });
      setStatus("Waiting for the transaction…");
      const receipt = await client!.waitForTransactionReceipt({ hash });
      const setup = receipt.contractAddress;
      if (receipt.status !== "success" || !setup) throw new Error("The setup transaction failed.");
      const read = (functionName: "usdc" | "stock" | "exchange" | "treasury" | "feeRouter") =>
        client!.readContract({ address: setup, abi: demoSetupAbi, functionName });
      const [usdc, stock, exchange, treasury, feeRouter] = await Promise.all([
        read("usdc"),
        read("stock"),
        read("exchange"),
        read("treasury"),
        read("feeRouter"),
      ]);
      const startBlock = Number(receipt.blockNumber);
      const demo = { usdc, stock, exchange };
      setResult(JSON.stringify({ chainId: CHAIN_ID, treasury, feeRouter, startBlock, demo }, null, 2));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(/rejected|denied/i.test(message) ? "You declined the transaction." : message.split("\n")[0]);
    } finally {
      setStatus("");
    }
  }

  return (
    <div className="panel stack" style={{ maxWidth: 640 }}>
      <h1>Set up the testnet demo</h1>
      {result ? (
        <>
          <p>Done. Save this as web/deployment.json, and the whole app switches to it.</p>
          <pre className="note num">{result}</pre>
        </>
      ) : (
        <>
          <p>
            One transaction on Base Sepolia creates test USDC, a test stock, a fixed-price test exchange, your treasury
            and a 5% fee router. Your wallet becomes owner and spender, and receives 1,000 test USDC.
          </p>
          <p className="small muted">
            You need a little free Base Sepolia ETH for gas. Use MetaMask or Rabby; smart wallets cannot send
            deployments.
          </p>
          {MARKET ? <p className="note warn">This site already has a demo. Creating again makes a second one.</p> : null}
          <label className="field">
            <span className="label">Community name</span>
            <input className="input" maxLength={48} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {error ? <p className="note bad">{error}</p> : null}
          {status ? <p className="note" role="status">{status}</p> : null}
          {account ? (
            <button type="button" className="btn" disabled={!name.trim() || !!status || !wallet} onClick={() => void create()}>
              Create the demo
            </button>
          ) : (
            <ConnectWallet disconnectedLabel="Connect wallet to set up" />
          )}
          <p className="small muted">
            Test tokens have no value. Explorer: <a className="proof" href={EXPLORER}>{EXPLORER.slice(8)}</a>
          </p>
        </>
      )}
    </div>
  );
}
