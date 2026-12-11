"use client";

import { useState } from "react";
import { formatUnits, parseUnits } from "viem";

const money = (v: bigint) => Number(formatUnits(v, 6)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });

/** The same arithmetic as FeeRouter: the treasury cut rounds down, the rest goes to the destination. */
export function SplitCalculator() {
  const [text, setText] = useState("100");
  const [share, setShare] = useState(5);

  const valid = /^\d{1,12}(\.\d{0,6})?$/.test(text);
  const gross = valid ? parseUnits(text, 6) : 0n;
  const cut = (gross * BigInt(share * 100)) / 10_000n;

  return (
    <div className="panel stack">
      <label className="field">
        <span className="label">A payment of (USDC)</span>
        <input
          className="input huge num"
          inputMode="decimal"
          value={text}
          aria-invalid={!valid}
          onChange={(e) => setText(e.target.value.trim())}
        />
        {valid ? null : <span className="error">Enter a number with at most 6 decimals.</span>}
      </label>

      <label className="field">
        <span className="row between">
          <span className="label">Share kept for stock</span>
          <strong className="num">{share}%</strong>
        </span>
        <input className="range" type="range" min={1} max={50} value={share} onChange={(e) => setShare(Number(e.target.value))} />
      </label>

      <div className="splitbar" aria-hidden="true">
        <span className="to-pot" style={{ flexGrow: share }} />
        <span className="to-you" style={{ flexGrow: 100 - share }} />
      </div>

      <div className="split-out" aria-live="polite">
        <div>
          <span className="small">To the pot</span>
          <strong className="num">{money(cut)}</strong>
        </div>
        <div>
          <span className="small">To your wallet</span>
          <strong className="num">{money(gross - cut)}</strong>
        </div>
      </div>
      <p className="small muted">A calculator, not a transaction. The router does this split in one step, onchain.</p>
    </div>
  );
}
