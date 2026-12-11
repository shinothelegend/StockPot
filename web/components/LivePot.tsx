"use client";

import Link from "next/link";
import { findStock, useStocks } from "@/hooks/useStocks";
import { useTreasury } from "@/hooks/useTreasury";
import { defaultDeployment, NETWORK_NAME } from "@/lib/config";
import { Amount, INPUT_PLACES, STOCK_PLACES } from "./Amount";

/** This site's own treasury, read from the chain. Without one, it says so instead of showing sample numbers. */
export function LivePot() {
  const address = defaultDeployment.treasury;
  const { data, error } = useTreasury(address);
  const stocks = useStocks();

  if (!address) {
    return (
      <div className="panel row between">
        <p>
          <strong>No treasury is set for this site yet.</strong>{" "}
          <span className="muted">Its live balance will appear here once one is created.</span>
        </p>
        <Link className="btn ghost" href="/treasury">
          See the treasury page
        </Link>
      </div>
    );
  }
  if (error) return <p className="note bad">Could not read this site&apos;s treasury on {NETWORK_NAME}.</p>;
  if (!data) return <div className="skeleton" style={{ height: 120 }} aria-label="Reading the treasury" />;

  const stock = findStock(stocks.data, data.stockToken);
  return (
    <div className="panel row between" style={{ gap: "16px 48px" }}>
      <div>
        <span className="tag">
          <span className="dot" /> Live on {NETWORK_NAME}
        </span>
        <h3 style={{ marginTop: 8 }}>{data.name}</h3>
      </div>
      <div>
        <span className="small muted">Fees in</span>
        <div>
          <Amount className="mid" value={data.totalDeposited} decimals={data.inputDecimals} places={INPUT_PLACES} unit={data.inputSymbol} />
        </div>
      </div>
      <div>
        <span className="small muted">Stock held</span>
        <div>
          <Amount
            className="mid copper"
            value={data.stockBalance}
            decimals={stock?.decimals ?? 8}
            places={STOCK_PLACES}
            unit={stock?.symbol ?? "stock"}
          />
        </div>
      </div>
      <Link className="btn" href="/treasury">
        Open the ledger <span className="arrow">→</span>
      </Link>
    </div>
  );
}
