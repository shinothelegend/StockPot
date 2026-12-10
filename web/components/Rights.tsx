"use client";

import { useState } from "react";
import { isAddress, parseUnits, zeroAddress, type Address } from "viem";
import { useAccount } from "wagmi";
import type { Stock } from "@/hooks/useStocks";
import type { Router, Treasury } from "@/hooks/useTreasury";
import { treasuryAbi } from "@/lib/contracts";
import { EXPLORER } from "@/lib/config";
import { amount, percent, short } from "@/lib/format";
import { STOCK_PLACES } from "./Amount";
import { call, Send } from "./Send";
import { Who } from "./Who";

const link = (address: string) => (
  <a className="proof num" href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">
    {short(address)}
  </a>
);

export function Rights({ treasury, stock, router }: { treasury: Treasury; stock?: Stock; router?: Router }) {
  const { address } = useAccount();
  const isSpender = address?.toLowerCase() === treasury.spender.toLowerCase();

  return (
    <aside className="panel stack" aria-labelledby="rights-title">
      <div className="row between">
        <h2 id="rights-title">Who can spend</h2>
        <span className={treasury.paused ? "tag paused" : "tag"}>{treasury.paused ? "Paused" : "Active"}</span>
      </div>

      <div className="field">
        <span className="label">Spender</span>
        <Who address={treasury.spender} />
        <span className="hint">The only address that can withdraw.</span>
      </div>
      <div className="field">
        <span className="label">Owner</span>
        <Who address={treasury.owner} />
        <span className="hint">
          {treasury.owner === zeroAddress
            ? "The spender and router can never change."
            : "Can change the spender, so it ultimately controls the funds."}
        </span>
      </div>

      <dl className="facts">
        <dt>Fee share routed here</dt>
        <dd className="num">{router ? percent(router.basisPoints) : "No router"}</dd>
        <dt>Price tolerance on buys</dt>
        <dd className="num">{percent(treasury.maxDeviationBps)}</dd>
        <dt>Price average window</dt>
        <dd className="num">{treasury.twapWindow / 60} min</dd>
        <dt>Treasury contract</dt>
        <dd>{link(treasury.address)}</dd>
        <dt>Price pool</dt>
        <dd>{link(treasury.pool)}</dd>
        <dt>Swap router</dt>
        <dd>{link(treasury.swapRouter)}</dd>
      </dl>

      {isSpender ? <Withdraw treasury={treasury} stock={stock} spender={address!} /> : null}
    </aside>
  );
}

function Withdraw({ treasury, stock, spender }: { treasury: Treasury; stock?: Stock; spender: Address }) {
  const [token, setToken] = useState<"stock" | "input">("stock");
  const [value, setValue] = useState("");
  const [to, setTo] = useState<string>(spender);

  const decimals = token === "stock" ? (stock?.decimals ?? 8) : treasury.inputDecimals;
  const available = token === "stock" ? treasury.stockBalance : treasury.pending;
  const symbol = token === "stock" ? (stock?.symbol ?? "stock") : treasury.inputSymbol;
  const parsed = /^\d*\.?\d+$/.test(value) ? parseUnits(value, decimals) : 0n;
  const tooMuch = parsed > available;
  const badAddress = !isAddress(to);

  return (
    <details>
      <summary className="btn ghost">Withdraw</summary>
      <div className="stack" style={{ paddingTop: 16 }}>
        <div className="segmented" role="group" aria-label="Token to withdraw">
          <button type="button" aria-pressed={token === "stock"} onClick={() => setToken("stock")}>
            {stock?.symbol ?? "Stock"}
          </button>
          <button type="button" aria-pressed={token === "input"} onClick={() => setToken("input")}>
            {treasury.inputSymbol}
          </button>
        </div>
        <label className="field">
          <span className="label">Amount</span>
          <input
            className="input num"
            inputMode="decimal"
            value={value}
            aria-invalid={tooMuch}
            onChange={(e) => setValue(e.target.value.trim())}
          />
          <span className={tooMuch ? "error" : "hint"}>
            {amount(available, decimals, token === "stock" ? STOCK_PLACES : 2)} {symbol} available
          </span>
        </label>
        <label className="field">
          <span className="label">Send to</span>
          <input className="input num addr" value={to} aria-invalid={badAddress} onChange={(e) => setTo(e.target.value.trim())} />
          {badAddress ? <span className="error">Enter a full 0x address.</span> : null}
        </label>
        <Send
          label={`Withdraw ${symbol}`}
          disabled={parsed === 0n || tooMuch || badAddress}
          onDone={() => setValue("")}
          calls={async () => [
            call(treasury.address, treasuryAbi, "withdraw", [
              token === "stock" ? treasury.stockToken : treasury.inputToken,
              to,
              parsed,
            ]),
          ]}
        />
      </div>
    </details>
  );
}
