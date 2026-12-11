"use client";

import Link from "next/link";
import { useDeployment } from "@/hooks/useDeployment";
import { findStock, useStocks } from "@/hooks/useStocks";
import { useFeeRouter, useTreasury } from "@/hooks/useTreasury";
import { useTreasuryHistory } from "@/hooks/useTreasuryHistory";
import { EXPLORER, NETWORK_NAME } from "@/lib/config";
import { short } from "@/lib/format";
import { Books } from "./Books";
import { Ledger } from "./Ledger";
import { PotFlow } from "./PotFlow";
import { Rights } from "./Rights";
import { RouterPanel } from "./RouterPanel";
import { StockIcon } from "./StockIcon";

export function NoTreasury() {
  return (
    <div className="panel stack" style={{ maxWidth: 560 }}>
      <h1>No treasury to show yet</h1>
      <p>
        Create one for your community: pick a tokenized stock, say who can spend, and share the dashboard link. Or open
        an existing one by adding <span className="num">?treasury=0x…</span> to this page's address.
      </p>
      <div>
        <Link className="btn" href="/configure">
          Create a treasury
        </Link>
      </div>
    </div>
  );
}

export function TreasuryView() {
  const { treasury: address, feeRouter, query } = useDeployment();
  const treasury = useTreasury(address);
  const router = useFeeRouter(feeRouter);
  const stocks = useStocks();
  const history = useTreasuryHistory(address, feeRouter);

  if (!address) return <NoTreasury />;
  if (treasury.error) {
    return (
      <div className="note bad">
        Could not read a treasury at {short(address)} on {NETWORK_NAME}. Check the address and your RPC, then reload.
      </div>
    );
  }
  const data = treasury.data;
  if (!data) return <div className="skeleton" style={{ height: 280 }} aria-label="Loading treasury" />;

  const stock = findStock(stocks.data, data.stockToken);

  return (
    <div className="stack">
      <div className="row between">
        <div className="stack" style={{ gap: 6 }}>
          <h1>{data.name}</h1>
          <p style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <StockIcon stock={stock} size={20} />
            <span>
              Saving into {stock ? `${stock.name} (${stock.symbol})` : "a tokenized stock"} from{" "}
              <a className="proof num" href={`${EXPLORER}/address/${data.address}`} target="_blank" rel="noreferrer">
                {short(data.address)}
              </a>
            </span>
          </p>
        </div>
        <Link className="btn" href={`/deposit${query}`}>
          Add fees
        </Link>
      </div>

      {stocks.error ? (
        <div className="note warn">Stock names and prices are unavailable: the Tokenized Stocks API did not respond.</div>
      ) : null}

      <div>
        <PotFlow treasury={data} stock={stock} />
        <Books treasury={data} stock={stock} items={history.items} complete={history.complete} />
      </div>

      <div className="below">
        <div className="stack">
          <Ledger
            treasury={data}
            stock={stock}
            items={history.items}
            router={feeRouter}
            complete={history.complete}
            progress={history.totalPages ? `${history.loadedPages} of ${history.totalPages}` : ""}
            error={history.error}
            onRetry={history.retry}
          />
          {router.data ? <RouterPanel router={router.data} treasury={data} items={history.items} /> : null}
        </div>
        <Rights treasury={data} stock={stock} router={router.data} />
      </div>
    </div>
  );
}
