"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ConnectWallet } from "@coinbase/onchainkit/wallet";
import { encodeDeployData, erc20Abi, isAddress, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useSwitchChain, useWalletClient } from "wagmi";
import { useStocks } from "@/hooks/useStocks";
import { useStockPools, type StockPool } from "@/hooks/useStockPools";
import { CHAIN_ID, CL_ROUTER, EXPLORER, IS_DEMO, MARKET, USDC } from "@/lib/config";
import { feeRouterAbi, feeRouterBytecode, treasuryAbi, treasuryBytecode } from "@/lib/contracts";
import { short } from "@/lib/format";
import { StockSelect } from "./StockSelect";

const TWAP_WINDOW = 900;
type Result = { treasury: Address; router: Address | null; startBlock: bigint };

function AddressField({
  label,
  hint,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  const bad = !!value && !isAddress(value);
  return (
    <label className="field">
      <span className="label">{label}</span>
      <input
        className="input num addr"
        value={value}
        placeholder={placeholder}
        aria-invalid={bad}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value.trim())}
      />
      <span className={bad ? "error" : "hint"}>{bad ? "Enter a full 0x address." : hint}</span>
    </label>
  );
}

export function ConfigureForm() {
  const { address: account, chainId } = useAccount();
  const { data: wallet } = useWalletClient();
  const client = usePublicClient({ chainId: CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();

  const [name, setName] = useState("");
  const [inputText, setInputText] = useState<string>(USDC);
  const [selected, setSelected] = useState<StockPool | null>(null);
  const [spender, setSpender] = useState("");
  const [owner, setOwner] = useState("");
  const [tolerance, setTolerance] = useState(300);
  const [useRouter, setUseRouter] = useState(false);
  const [share, setShare] = useState("5");
  const [destination, setDestination] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const input = isAddress(inputText) ? (inputText as Address) : null;
  const inputInfo = { address: input ?? undefined, abi: erc20Abi, chainId: CHAIN_ID } as const;
  const inputSymbol = useReadContract({ ...inputInfo, functionName: "symbol", query: { enabled: !!input } }).data;
  const inputDecimals = useReadContract({ ...inputInfo, functionName: "decimals", query: { enabled: !!input } }).data;

  const stocks = useStocks();
  const pools = useStockPools(stocks.data, input);

  const spenderAddress = spender || account || "";
  const ownerAddress = owner || account || "";
  const bps = Math.round(Number(share) * 100);
  const routerOk = !useRouter || (bps > 0 && bps <= 10_000 && isAddress(destination));
  const nameOk = name.trim().length > 0 && name.length <= 48;
  const ready =
    !!selected && !!input && nameOk && routerOk && isAddress(spenderAddress) && isAddress(ownerAddress) && !status;

  async function deploy(data: Hex) {
    const hash = await wallet!.sendTransaction({ data, chain: wallet!.chain });
    const receipt = await client!.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success" || !receipt.contractAddress) {
      throw new Error("The deployment transaction did not create a contract.");
    }
    return { address: receipt.contractAddress, block: receipt.blockNumber };
  }

  async function create() {
    setError("");
    try {
      if (chainId !== CHAIN_ID) await switchChainAsync({ chainId: CHAIN_ID });
      setStatus("Confirm the treasury deployment in your wallet…");
      const treasury = await deploy(
        encodeDeployData({
          abi: treasuryAbi,
          bytecode: treasuryBytecode,
          args: [
            {
              name: name.trim(),
              inputToken: input!,
              stockToken: selected!.stock.address,
              pool: selected!.pool,
              swapRouter: CL_ROUTER,
              owner: ownerAddress as Address,
              spender: spenderAddress as Address,
              maxDeviationBps: tolerance,
              twapWindow: TWAP_WINDOW,
            },
          ],
        }),
      );
      let router: Address | null = null;
      if (useRouter) {
        setStatus("Treasury created. Now confirm the fee router…");
        router = (
          await deploy(
            encodeDeployData({
              abi: feeRouterAbi,
              bytecode: feeRouterBytecode,
              args: [treasury.address, destination as Address, bps, ownerAddress as Address],
            }),
          )
        ).address;
      }
      setResult({ treasury: treasury.address, router, startBlock: treasury.block });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(/rejected|denied/i.test(message) ? "You declined the transaction." : message.split("\n")[0]);
    } finally {
      setStatus("");
    }
  }

  if (IS_DEMO && !MARKET) {
    return (
      <div className="panel stack" style={{ maxWidth: 560 }}>
        <h1>Set up the demo first</h1>
        <p>The testnet needs its test tokens and exchange before a treasury can be created.</p>
        <div>
          <Link className="btn" href="/demo">
            Go to setup
          </Link>
        </div>
      </div>
    );
  }

  if (result) {
    const query = `?treasury=${result.treasury}${result.router ? `&router=${result.router}` : ""}`;
    const json = JSON.stringify(
      { chainId: CHAIN_ID, treasury: result.treasury, feeRouter: result.router, startBlock: Number(result.startBlock), ...(MARKET ? { demo: MARKET } : {}) },
      null,
      2,
    );
    return (
      <div className="panel stack" style={{ maxWidth: 640 }}>
        <h1>Treasury created</h1>
        <p>
          Treasury{" "}
          <a className="proof num" href={`${EXPLORER}/address/${result.treasury}`} target="_blank" rel="noreferrer">
            {short(result.treasury)}
          </a>
          {result.router ? (
            <>
              {" "}
              and fee router{" "}
              <a className="proof num" href={`${EXPLORER}/address/${result.router}`} target="_blank" rel="noreferrer">
                {short(result.router)}
              </a>
            </>
          ) : null}{" "}
          are live. The link below is your public dashboard.
        </p>
        <div>
          <Link className="btn" href={`/treasury${query}`}>
            Open the dashboard
          </Link>
        </div>
        <p className="small muted">To make it the default treasury of this site, save this as web/deployment.json:</p>
        <pre className="note num">{json}</pre>
      </div>
    );
  }

  return (
    <div className="form-page">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) void create();
        }}
      >
        <h1>Create a treasury</h1>

        <label className="field">
          <span className="label">Community name</span>
          <input
            className="input"
            maxLength={48}
            value={name}
            placeholder="Shown on the public dashboard"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <AddressField
          label="Fees arrive in"
          hint={inputSymbol ? `${inputSymbol}${input === USDC ? ", the default" : ""}` : "Token address"}
          value={inputText}
          onChange={(v) => {
            setInputText(v);
            setSelected(null);
          }}
        />

        {stocks.error ? <p className="note bad">The Tokenized Stocks API did not respond. Reload to try again.</p> : null}
        {pools.error ? <p className="note bad">Could not check which stocks have pools. Reload to try again.</p> : null}
        {pools.data && inputDecimals !== undefined ? (
          <StockSelect
            pools={pools.data}
            selected={selected}
            onSelect={setSelected}
            unit={inputSymbol ?? "input"}
            decimals={inputDecimals}
          />
        ) : (
          <div className="field">
            <span className="label">Stock to buy</span>
            <div className="skeleton" style={{ height: 120 }} />
            <span className="hint">Checking which stocks have a pool…</span>
          </div>
        )}
        {selected ? <p className="note">Buying {selected.stock.symbol} ({selected.stock.name})</p> : null}

        <AddressField
          label="Spender"
          hint="The only address that can withdraw. Leave empty to use your wallet."
          placeholder={account ?? "0x…"}
          value={spender}
          onChange={setSpender}
        />
        <AddressField
          label="Owner"
          hint="Can pause and change the spender. A multisig is best. Leave empty to use your wallet."
          placeholder={account ?? "0x…"}
          value={owner}
          onChange={setOwner}
        />

        <div className="field">
          <span className="label">Price tolerance on buys</span>
          <div className="segmented" role="group" aria-label="Price tolerance on buys">
            {[200, 300, 500].map((v) => (
              <button key={v} type="button" aria-pressed={tolerance === v} onClick={() => setTolerance(v)}>
                {v / 100}%
              </button>
            ))}
          </div>
          <span className="hint">How far below the 15-minute average a buy may execute. Fixed for good.</span>
        </div>

        <label className="row" style={{ minHeight: 44 }}>
          <input type="checkbox" checked={useRouter} onChange={(e) => setUseRouter(e.target.checked)} />
          <span style={{ fontWeight: 600 }}>Also create a fee router</span>
        </label>
        {useRouter ? (
          <>
            <label className="field">
              <span className="label">Share sent to the treasury (%)</span>
              <input
                className="input num"
                inputMode="decimal"
                value={share}
                aria-invalid={!(bps > 0 && bps <= 10_000)}
                onChange={(e) => setShare(e.target.value.trim())}
              />
              <span className="hint">Public onchain. Every change is recorded.</span>
            </label>
            <AddressField
              label="Everything else goes to"
              hint="Your usual fee wallet."
              value={destination}
              onChange={setDestination}
            />
          </>
        ) : null}

        {error ? <p className="note bad">{error}</p> : null}
        {status ? <p className="note" role="status">{status}</p> : null}
        {account ? (
          <button type="submit" className="btn" disabled={!ready}>
            {useRouter ? "Create treasury and router" : "Create treasury"}
          </button>
        ) : (
          <ConnectWallet disconnectedLabel="Connect wallet to create" />
        )}
      </form>

      <div className="panel stack aside-sticky">
        <Image className="aside-art" src="/art/pot.png" alt="" width={960} height={760} />
        <h2>What you are setting up</h2>
        <p>
          A contract that holds your community's fees and can only turn them into the stock you pick. Anyone can trigger
          the buy; only the spender can take anything out.
        </p>
        <p>The stock and the input token cannot be changed later.</p>
        <p className="small muted">
          Use a browser wallet such as MetaMask or Rabby for this step. Smart wallets cannot send contract deployments.
        </p>
      </div>
    </div>
  );
}
