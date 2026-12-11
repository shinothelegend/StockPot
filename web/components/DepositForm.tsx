"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { erc20Abi, formatUnits, parseUnits } from "viem";
import { useAccount, usePublicClient, useReadContract } from "wagmi";
import { useBuyQuote } from "@/hooks/useBuyQuote";
import { useDeployment } from "@/hooks/useDeployment";
import { findStock, useStocks } from "@/hooks/useStocks";
import { useFeeRouter, useTreasury } from "@/hooks/useTreasury";
import { CHAIN_ID, DEFAULT_SLIPPAGE_BPS, IS_DEMO } from "@/lib/config";
import { demoTokenAbi, feeRouterAbi, treasuryAbi } from "@/lib/contracts";
import { amount, percent, usd } from "@/lib/format";
import { INPUT_PLACES, STOCK_PLACES } from "./Amount";
import { call, Send } from "./Send";
import { NoTreasury } from "./TreasuryView";

type Mode = "buy" | "deposit" | "route";
const SLIPPAGE = [50, 100, 200];

export function DepositForm() {
  const { treasury: address, feeRouter } = useDeployment();
  const treasury = useTreasury(address).data;
  const router = useFeeRouter(feeRouter).data;
  const stocks = useStocks();
  const { address: account } = useAccount();
  const client = usePublicClient({ chainId: CHAIN_ID });

  const asked = useSearchParams().get("mode");
  const [mode, setMode] = useState<Mode>(asked === "deposit" || asked === "route" ? asked : "buy");
  const [text, setText] = useState("");
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE_BPS);

  const decimals = treasury?.inputDecimals ?? 6;
  const valid = /^\d*\.?\d+$/.test(text) && (text.split(".")[1]?.length ?? 0) <= decimals;
  const value = valid ? parseUnits(text, decimals) : 0n;

  const balance = useReadContract({
    address: treasury?.inputToken,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account!],
    chainId: CHAIN_ID,
    query: { enabled: !!treasury && !!account, refetchInterval: 6_000 },
  }).data;

  const quote = useBuyQuote(mode === "buy" ? treasury : undefined, value, slippage);

  if (!address) return <NoTreasury />;
  if (!treasury) return <div className="skeleton" style={{ height: 320 }} aria-label="Loading treasury" />;

  const stock = findStock(stocks.data, treasury.stockToken);
  const symbol = stock?.symbol ?? "stock";
  const stockDecimals = stock?.decimals ?? 8;
  const money = (v: bigint) => `${amount(v, decimals, INPUT_PLACES)} ${treasury.inputSymbol}`;
  const short = balance !== undefined && value > balance;
  const routerCut = router ? (value * BigInt(router.basisPoints)) / 10_000n : 0n;
  const spender = mode === "route" && router ? router.address : treasury.address;
  const blocked = mode === "buy" && (!quote.data || quote.data.blocked);

  async function calls() {
    const allowance = await client!.readContract({
      address: treasury!.inputToken,
      abi: erc20Abi,
      functionName: "allowance",
      args: [account!, spender],
    });
    const out = allowance >= value ? [] : [call(treasury!.inputToken, erc20Abi, "approve", [spender, value])];
    if (mode === "route") out.push(call(spender, feeRouterAbi, "route", [value]));
    else if (mode === "deposit") out.push(call(spender, treasuryAbi, "deposit", [value]));
    else {
      const fresh = (await quote.refetch()).data;
      if (!fresh) throw new Error("No quote available");
      out.push(call(spender, treasuryAbi, "depositAndBuy", [value, fresh.minOut]));
    }
    return out;
  }

  const shares = quote.data ? Number(formatUnits(quote.data.expectedOut, stockDecimals)) : 0;

  return (
    <div className="form-page">
      <div className="panel stack">
        <h1>Add fees</h1>
        {treasury.paused ? <p className="note warn">The owner has paused deposits and buys.</p> : null}

        <div className="field">
          <span className="label">What should happen</span>
          <div className="segmented" role="group" aria-label="What should happen">
            <button type="button" aria-pressed={mode === "buy"} onClick={() => setMode("buy")}>
              Deposit and buy
            </button>
            <button type="button" aria-pressed={mode === "deposit"} onClick={() => setMode("deposit")}>
              Deposit only
            </button>
            {router ? (
              <button type="button" aria-pressed={mode === "route"} onClick={() => setMode("route")}>
                Pay through router
              </button>
            ) : null}
          </div>
        </div>

        {IS_DEMO && account && balance === 0n ? (
          <div className="stack">
            <p className="note">This wallet has no test USDC.</p>
            <Send
              label="Get 1,000 test USDC"
              calls={async () => [call(treasury.inputToken, demoTokenAbi, "mint", [account, parseUnits("1000", decimals)])]}
              onDone={() => {}}
            />
          </div>
        ) : null}
        <label className="field">
          <span className="label">Amount in {treasury.inputSymbol}</span>
          <input
            className="input huge num"
            inputMode="decimal"
            placeholder="0.00"
            value={text}
            aria-invalid={(!!text && !valid) || short}
            onChange={(e) => setText(e.target.value.trim())}
          />
          {text && !valid ? (
            <span className="error">Enter a number with at most {decimals} decimals.</span>
          ) : short ? (
            <span className="error">That is more than your balance of {money(balance!)}.</span>
          ) : (
            <span className="hint">{balance === undefined ? "Connect a wallet to see your balance." : `Your balance: ${money(balance)}`}</span>
          )}
        </label>

        {mode === "buy" ? (
          <div className="field">
            <span className="label">Slippage allowed</span>
            <div className="segmented" role="group" aria-label="Slippage allowed">
              {SLIPPAGE.map((bps) => (
                <button key={bps} type="button" aria-pressed={slippage === bps} onClick={() => setSlippage(bps)}>
                  {percent(bps)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <Send
          label={mode === "buy" ? `Deposit and buy ${symbol}` : mode === "deposit" ? "Deposit" : "Route payment"}
          disabled={value === 0n || short || treasury.paused || blocked}
          calls={calls}
          onDone={() => setText("")}
        />
      </div>

      <div className="panel stack aside-sticky" aria-live="polite">
        <Image className="aside-art" src="/art/pot.png" alt="" width={960} height={760} />
        <h2>Before you sign</h2>
        {mode === "buy" ? (
          quote.data ? (
            <>
              <p className="big num copper">
                {amount(quote.data.expectedOut, stockDecimals, STOCK_PLACES)}
                <span className="unit">{symbol} expected</span>
              </p>
              <dl className="facts">
                <dt>Swapped now</dt>
                <dd className="num">{money(quote.data.amountIn)}</dd>
                <dt>of which already waiting</dt>
                <dd className="num">{money(treasury.pending)}</dd>
                <dt>Price per {symbol}</dt>
                <dd className="num">{shares > 0 ? usd(Number(formatUnits(quote.data.amountIn, decimals)) / shares) : "—"}</dd>
                <dt>Least you accept</dt>
                <dd className="num">{amount(quote.data.minOut, stockDecimals, STOCK_PLACES)}</dd>
                <dt>Least the contract accepts</dt>
                <dd className="num">{amount(quote.data.floor, stockDecimals, STOCK_PLACES)}</dd>
              </dl>
              {quote.data.blocked ? (
                <p className="note warn">
                  This size or the current price is outside the contract's {percent(treasury.maxDeviationBps)} tolerance.
                  Try a smaller amount, or deposit only and buy later.
                </p>
              ) : null}
            </>
          ) : quote.error ? (
            <p className="note bad">No quote. The pool may not be able to fill this amount.</p>
          ) : (
            <p className="muted">Enter an amount to see how much {symbol} it buys.</p>
          )
        ) : mode === "deposit" ? (
          <p>
            {value ? money(value) : "The amount"} joins the {money(treasury.pending)} already waiting. Anyone can then
            trigger the buy from the dashboard.
          </p>
        ) : router ? (
          <dl className="facts">
            <dt>To the treasury ({percent(router.basisPoints)})</dt>
            <dd className="num">{money(routerCut)}</dd>
            <dt>To the destination ({percent(10_000 - router.basisPoints)})</dt>
            <dd className="num">{money(value - routerCut)}</dd>
          </dl>
        ) : null}
        <p className="small muted">
          Deposits are final: only the spender can take funds out. Your wallet may ask to approve first, then deposit.
        </p>
      </div>
    </div>
  );
}
