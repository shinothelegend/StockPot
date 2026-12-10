"use client";

import type { Activity } from "@/hooks/useTreasuryHistory";
import type { Router, Treasury } from "@/hooks/useTreasury";
import { EXPLORER } from "@/lib/config";
import { amount, percent, short, when } from "@/lib/format";
import { Amount, INPUT_PLACES } from "./Amount";

/** The disclosed percentage, and every payment it was applied to. */
export function RouterPanel({ router, treasury, items }: { router: Router; treasury: Treasury; items: Activity[] }) {
  const routed = items.filter((i) => i.source === "router" && i.name === "Routed").slice(0, 8);
  const money = (v: bigint) => amount(v, treasury.inputDecimals, INPUT_PLACES);
  const keeps = router.treasury.toLowerCase() === treasury.address.toLowerCase();

  return (
    <section className="panel stack" aria-labelledby="router-title">
      <div className="row between">
        <h2 id="router-title">Fee router: {percent(router.basisPoints)} to this treasury</h2>
        <a className="proof num" href={`${EXPLORER}/address/${router.address}`} target="_blank" rel="noreferrer">
          {short(router.address)}
        </a>
      </div>
      {!keeps ? <div className="note bad">This router feeds a different treasury.</div> : null}
      <p className="small muted">
        Payments sent through the router are split in the same transaction. {percent(router.basisPoints)} is deposited
        here and {percent(10_000 - router.basisPoints)} goes to{" "}
        <a className="proof num" href={`${EXPLORER}/address/${router.destination}`} target="_blank" rel="noreferrer">
          {short(router.destination)}
        </a>
        .
      </p>
      <dl className="facts">
        <dt>Routed all time</dt>
        <dd>
          <Amount value={router.totalRouted} decimals={treasury.inputDecimals} places={INPUT_PLACES} unit={treasury.inputSymbol} />
        </dd>
        <dt>Reached the treasury</dt>
        <dd>
          <Amount value={router.totalToTreasury} decimals={treasury.inputDecimals} places={INPUT_PLACES} unit={treasury.inputSymbol} />
        </dd>
      </dl>
      {routed.length ? (
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Payment</th>
              <th scope="col" className="right">
                Treasury cut
              </th>
              <th scope="col">From</th>
              <th scope="col" className="right">
                Proof
              </th>
            </tr>
          </thead>
          <tbody>
            {routed.map((item) => {
              const payer = item.args.payer as string;
              const flushed = payer.toLowerCase() === router.address.toLowerCase();
              return (
                <tr key={item.key}>
                  <td className="when-cell small muted num">{when(item.timestamp)}</td>
                  <td className="what-cell num" data-label="Paid">
                    {money(item.args.grossAmount as bigint)}
                  </td>
                  <td className="amount-cell right num" data-label="To treasury">
                    {money(item.args.treasuryCut as bigint)}
                  </td>
                  <td className="who-cell small num" data-label="From">
                    {flushed ? "sent directly" : short(payer)}
                  </td>
                  <td className="proof-cell right">
                    <a className="proof num" href={`${EXPLORER}/tx/${item.hash}`} target="_blank" rel="noreferrer">
                      {item.hash.slice(0, 8)}
                      <span className="muted"> tx</span>
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="small muted">No payments routed yet.</p>
      )}
    </section>
  );
}
