"use client";

import { useEffect, useRef, useState } from "react";
import type { Activity } from "@/hooks/useTreasuryHistory";
import type { Stock } from "@/hooks/useStocks";
import type { Treasury } from "@/hooks/useTreasury";
import { EXPLORER } from "@/lib/config";
import { amount, percent, short, usd, when } from "@/lib/format";
import { formatUnits } from "viem";
import { INPUT_PLACES, STOCK_PLACES } from "./Amount";

const PER_PAGE = 15;

type Row = { what: string; detail?: string; value?: string; who?: string; whoLabel?: string; buy?: boolean };

type Kind = "all" | "FeeDeposited" | "StockPurchased" | "Withdrawn" | "settings";
const KINDS: { id: Kind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "FeeDeposited", label: "Fees in" },
  { id: "StockPurchased", label: "Buys" },
  { id: "Withdrawn", label: "Withdrawals" },
  { id: "settings", label: "Settings" },
];
const MOVEMENTS = ["FeeDeposited", "StockPurchased", "Withdrawn"];

function describe(item: Activity, treasury: Treasury, stock: Stock | undefined, router: string | null): Row | null {
  const a = item.args;
  const big = (k: string) => a[k] as bigint;
  const addr = (k: string) => a[k] as string;
  const symbol = stock?.symbol ?? "stock";
  const stockDecimals = stock?.decimals ?? 8;
  const isInput = (token: string) => token.toLowerCase() === treasury.inputToken.toLowerCase();
  const input = (v: bigint) => `${amount(v, treasury.inputDecimals, INPUT_PLACES)} ${treasury.inputSymbol}`;
  const shares = (v: bigint) => `${amount(v, stockDecimals, STOCK_PLACES)} ${symbol}`;

  // Router payments have their own panel; only its disclosed-share changes belong in the main record.
  if (item.source === "router") {
    if (item.name === "BasisPointsUpdated")
      return {
        what: "Router share set",
        detail: `${percent(a.oldBasisPoints as number)} to ${percent(a.newBasisPoints as number)}`,
        value: percent(a.newBasisPoints as number),
      };
    if (item.name === "DestinationUpdated")
      return { what: "Router destination set", who: addr("newDestination"), whoLabel: "now" };
    return null;
  }

  switch (item.name) {
    case "FeeDeposited": {
      const viaRouter = router && addr("from").toLowerCase() === router.toLowerCase();
      return {
        what: "Fee in",
        detail: viaRouter ? "Through the fee router" : "Direct deposit",
        value: `+${input(big("amount"))}`,
        who: addr("from"),
        whoLabel: "from",
      };
    }
    case "StockPurchased": {
      const price = Number(formatUnits(big("amountIn"), treasury.inputDecimals)) / Number(formatUnits(big("amountOut"), stockDecimals));
      return {
        what: `Bought ${symbol}`,
        detail: `For ${input(big("amountIn"))} at ${usd(price)} each`,
        value: `+${shares(big("amountOut"))}`,
        who: addr("caller"),
        whoLabel: "triggered by",
        buy: true,
      };
    }
    case "Withdrawn":
      return {
        what: "Withdrawal",
        value: `−${isInput(addr("token")) ? input(big("amount")) : shares(big("amount"))}`,
        who: addr("to"),
        whoLabel: "to",
      };
    case "SpenderUpdated":
      return { what: "Spender set", who: addr("newSpender"), whoLabel: "now" };
    case "SwapRouterUpdated":
      return { what: "Swap router set", who: addr("newRouter"), whoLabel: "now" };
    case "OwnershipTransferred":
      return { what: "Owner set", who: addr("newOwner"), whoLabel: "now" };
    case "OwnershipTransferStarted":
      return { what: "Ownership offered", who: addr("newOwner"), whoLabel: "to" };
    case "Paused":
      return { what: "Paused deposits and buys", who: addr("account"), whoLabel: "by" };
    case "Unpaused":
      return { what: "Resumed deposits and buys", who: addr("account"), whoLabel: "by" };
    case "TokenRescued":
      return { what: "Recovered a stray token", who: addr("to"), whoLabel: "to" };
    default:
      return null;
  }
}

export function Ledger({
  treasury,
  stock,
  items,
  router,
  complete,
  progress,
  error,
  onRetry,
}: {
  treasury: Treasury;
  stock?: Stock;
  items: Activity[];
  router: string | null;
  complete: boolean;
  progress: string;
  error: Error | null;
  onRetry: () => void;
}) {
  const [limit, setLimit] = useState(PER_PAGE);
  const [kind, setKind] = useState<Kind>("all");

  // Rows that appear after the first full load get a brief highlight.
  const seen = useRef<Set<string> | null>(null);
  const fresh = new Set(seen.current ? items.filter((i) => !seen.current!.has(i.key)).map((i) => i.key) : []);
  useEffect(() => {
    if (complete) seen.current = new Set(items.map((i) => i.key));
  }, [items, complete]);

  const rows = items.flatMap((item) => {
    const row = describe(item, treasury, stock, router);
    const wanted =
      kind === "all" || (kind === "settings" ? !MOVEMENTS.includes(item.name) : item.name === kind);
    return row && wanted ? [{ item, row }] : [];
  });

  return (
    <section className="panel stack" aria-labelledby="ledger-title">
      <div className="row between">
        <h2 id="ledger-title">Every movement</h2>
        <span className="small muted">Rebuilt from onchain events</span>
      </div>

      <div className="chips" role="group" aria-label="Filter the record">
        {KINDS.map((k) => (
          <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
            {k.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="note bad row between">
          <span>Could not read some events from the RPC. Rows may be missing.</span>
          <button type="button" className="btn ghost" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : null}

      <table className="ledger">
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">What happened</th>
            <th scope="col" className="right">
              Amount
            </th>
            <th scope="col">Who</th>
            <th scope="col" className="right">
              Proof
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map(({ item, row }) => (
            <tr key={item.key} className={`${row.buy ? "buy" : ""} ${fresh.has(item.key) ? "fresh" : ""}`}>
              <td className="when-cell small muted num">{when(item.timestamp)}</td>
              <td className="what-cell">
                <div className={`what ${row.buy ? "copper" : ""}`}>{row.what}</div>
                {row.detail ? <div className="sub">{row.detail}</div> : null}
              </td>
              <td className={`amount-cell right num ${row.buy ? "copper" : ""}`}>{row.value}</td>
              <td className="who-cell small">
                {row.who ? (
                  <>
                    <span className="muted">{row.whoLabel} </span>
                    <a className="proof num" href={`${EXPLORER}/address/${row.who}`} target="_blank" rel="noreferrer">
                      {short(row.who)}
                    </a>
                  </>
                ) : null}
              </td>
              <td className="proof-cell right">
                <a className="proof num" href={`${EXPLORER}/tx/${item.hash}`} target="_blank" rel="noreferrer">
                  {item.hash.slice(0, 8)}
                  <span className="muted"> tx</span>
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!complete && !error ? <p className="small muted">Reading events… {progress}</p> : null}
      {complete && rows.length === 0 ? (
        <p className="muted">
          {kind === "all" ? "No movements yet. Deposit a fee to start the record." : "Nothing of this kind yet."}
        </p>
      ) : null}
      {rows.length > limit ? (
        <button type="button" className="btn ghost" onClick={() => setLimit((l) => l + PER_PAGE)}>
          Show older entries
        </button>
      ) : null}
    </section>
  );
}
