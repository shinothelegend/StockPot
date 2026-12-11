"use client";

import { formatUnits } from "viem";
import type { Stock } from "@/hooks/useStocks";
import type { Treasury } from "@/hooks/useTreasury";
import { usd } from "@/lib/format";
import { Amount, INPUT_PLACES, STOCK_PLACES } from "./Amount";
import { BuyControl } from "./BuyControl";
import { StockIcon } from "./StockIcon";

/** The treasury at a glance: money in on the left, waiting in the middle, stock out on the right. */
export function PotFlow({ treasury, stock }: { treasury: Treasury; stock?: Stock }) {
  const symbol = stock?.symbol ?? "stock";
  const stockDecimals = stock?.decimals ?? 8;
  const held = Number(formatUnits(treasury.stockBalance, stockDecimals));
  const value = stock?.navPrice ? held * stock.navPrice : null;
  const bought = Number(formatUnits(treasury.totalStockBought, stockDecimals));
  const spent = Number(formatUnits(treasury.totalInputSpent, treasury.inputDecimals));

  return (
    <div className="pot">
      <section aria-labelledby="in-title">
        <h2 id="in-title">Fees in</h2>
        <Amount
          className="big"
          value={treasury.totalDeposited}
          decimals={treasury.inputDecimals}
          places={INPUT_PLACES}
          unit={treasury.inputSymbol}
        />
        <p className="small muted">Everything ever deposited, including fee router cuts.</p>
        <dl className="facts">
          <dt>Spent on stock</dt>
          <dd>
            <Amount value={treasury.totalInputSpent} decimals={treasury.inputDecimals} places={INPUT_PLACES} />
          </dd>
          <dt>Buys executed</dt>
          <dd className="num">{treasury.purchaseCount.toString()}</dd>
        </dl>
      </section>

      <section className="simmer" aria-labelledby="pending-title">
        <span className="flow" aria-hidden="true" />
        <div className="stack">
          <h2 id="pending-title">Waiting to buy</h2>
          <Amount
            className="mid"
            value={treasury.pending}
            decimals={treasury.inputDecimals}
            places={INPUT_PLACES}
            unit={treasury.inputSymbol}
          />
        </div>
        <BuyControl treasury={treasury} stock={stock} />
      </section>

      <section className="out" aria-labelledby="held-title">
        <span className="flow" aria-hidden="true" style={{ animationDelay: "1.4s" }} />
        <div className="row between">
          <h2 id="held-title">Stock held</h2>
          <StockIcon stock={stock} size={32} />
        </div>
        <Amount
          className="big copper"
          value={treasury.stockBalance}
          decimals={stockDecimals}
          places={STOCK_PLACES}
          unit={symbol}
        />
        {value === null ? (
          <p className="small muted">No NAV is published for this token, so no dollar value is shown.</p>
        ) : (
          <p className="mid num">
            {usd(value)}
            <span className="unit">at NAV</span>
          </p>
        )}
        <dl className="facts">
          <dt>NAV per {symbol}</dt>
          <dd className="num">{stock?.navPrice ? usd(stock.navPrice) : "—"}</dd>
          <dt>Average price paid</dt>
          <dd className="num">{bought > 0 ? usd(spent / bought) : "—"}</dd>
          <dt>Share multiplier</dt>
          <dd className="num">{stock ? `${stock.multiplier.toFixed(6)}×` : "—"}</dd>
          <dt>Bought all time</dt>
          <dd>
            <Amount value={treasury.totalStockBought} decimals={stockDecimals} places={STOCK_PLACES} />
          </dd>
        </dl>
      </section>
    </div>
  );
}
