"use client";

import { treasuryAbi } from "@/lib/contracts";
import { DEFAULT_SLIPPAGE_BPS } from "@/lib/config";
import { amount } from "@/lib/format";
import { useBuyQuote } from "@/hooks/useBuyQuote";
import type { Stock } from "@/hooks/useStocks";
import type { Treasury } from "@/hooks/useTreasury";
import { STOCK_PLACES } from "./Amount";
import { call, Send } from "./Send";

/** `buy()` is open to anyone, so the button is too. */
export function BuyControl({ treasury, stock }: { treasury: Treasury; stock?: Stock }) {
  const quote = useBuyQuote(treasury, 0n, DEFAULT_SLIPPAGE_BPS);
  const symbol = stock?.symbol ?? "stock";

  if (treasury.paused) return <p className="note warn">The owner has paused deposits and buys.</p>;
  if (treasury.pending === 0n) {
    return <p className="small muted">Deposits collect here until someone triggers a buy. Anyone can.</p>;
  }

  return (
    <div className="stack">
      {quote.data ? (
        <p className="small muted">
          Buys about <span className="num">{amount(quote.data.expectedOut, stock?.decimals ?? 8, STOCK_PLACES)}</span>{" "}
          {symbol} now. Anyone can trigger it.
        </p>
      ) : quote.error ? (
        <p className="small error">Could not get a quote. The pool may not be able to fill this size.</p>
      ) : (
        <p className="small muted">Getting a quote…</p>
      )}
      {quote.data?.blocked ? (
        <p className="note warn">
          The price is more than {treasury.maxDeviationBps / 100}% from its {treasury.twapWindow / 60}-minute average,
          so the contract would reject a buy. Try again later.
        </p>
      ) : null}
      <Send
        label={`Buy ${symbol}`}
        disabled={!quote.data || quote.data.blocked}
        calls={async () => {
          const fresh = (await quote.refetch()).data;
          if (!fresh) throw new Error("No quote available");
          return [call(treasury.address, treasuryAbi, "buy", [fresh.minOut])];
        }}
      />
    </div>
  );
}
