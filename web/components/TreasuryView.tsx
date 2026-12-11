"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useDeployment } from "@/hooks/useDeployment";
import { findStock, useStocks } from "@/hooks/useStocks";
import { useFeeRouter, useTreasury } from "@/hooks/useTreasury";
import { useTreasuryHistory } from "@/hooks/useTreasuryHistory";
import { EXPLORER, IS_DEMO, MARKET, NETWORK_NAME } from "@/lib/config";
import { percent, short } from "@/lib/format";
import { Books } from "./Books";
import { Ledger } from "./Ledger";
import { PotFlow } from "./PotFlow";
import { Rights } from "./Rights";
import { RouterPanel } from "./RouterPanel";
import { SectionTabs } from "./SectionTabs";
import { StockIcon } from "./StockIcon";

const TABS = [
  { id: "pot", label: "The pot" },
  { id: "add", label: "Add fees" },
  { id: "ledger", label: "Ledger" },
  { id: "rights", label: "Spenders" },
];

/** The empty pot, with the one thing to do next. */
export function NoTreasury() {
  const demo = IS_DEMO && !MARKET;
  return (
    <div className="panel empty">
      <div className="stack">
        <h1>This pot is still empty</h1>
        <p>
          No treasury is set for this page yet. Create one for your community, or open an existing one by adding{" "}
          <span className="num">?treasury=0x…</span> to this page&apos;s address.
        </p>
        <div className="row">
          <Link className="btn" href={demo ? "/demo" : "/configure"}>
            {demo ? "Set up the demo" : "Create a treasury"} <span className="arrow">→</span>
          </Link>
          <Link className="btn ghost" href="/#how">
            How it works
          </Link>
        </div>
      </div>
      <Image src="/art/pot.png" alt="A small enamel pot, smiling and empty" width={960} height={760} priority />
    </div>
  );
}

function ShareButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn outline-white"
      onClick={async () => {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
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
  if (!data) {
    return (
      <div className="stack">
        <div className="skeleton" style={{ height: 220, borderRadius: 32 }} aria-label="Loading treasury" />
        <div className="skeleton" style={{ height: 260, borderRadius: 24 }} />
      </div>
    );
  }

  const stock = findStock(stocks.data, data.stockToken);
  const deposit = (mode: string) => `/deposit${query ? `${query}&` : "?"}mode=${mode}`;
  const actions = [
    {
      mode: "buy",
      title: "Deposit and buy",
      text: `Add money and swap the whole pot into ${stock?.symbol ?? "stock"} in the same step.`,
      button: "Buy into the pot",
    },
    { mode: "deposit", title: "Deposit only", text: "Add money now. Anyone can trigger the buy later.", button: "Deposit" },
    ...(router.data
      ? [
          {
            mode: "route",
            title: "Pay through the router",
            text: `A normal payment: ${percent(router.data.basisPoints)} goes to the pot and the rest to the community's wallet.`,
            button: "Make a payment",
          },
        ]
      : []),
  ];

  return (
    <div className="stack-lg">
      <header className="banner">
        <div className="stack">
          <div className="row">
            <span className="tag">
              <span className="dot" style={{ background: data.paused ? "var(--warn)" : "#7ff0b8" }} />
              {data.paused ? "Paused" : "Open for fees"}
            </span>
            <span className="tag">{NETWORK_NAME}</span>
          </div>
          <h1>{data.name}</h1>
          <p style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <StockIcon stock={stock} size={24} />
            <span>
              Saving into {stock ? `${stock.name} (${stock.symbol})` : "a tokenized stock"} from{" "}
              <a className="proof num" href={`${EXPLORER}/address/${data.address}`} target="_blank" rel="noreferrer">
                {short(data.address)}
              </a>
            </span>
          </p>
          <div className="row">
            <Link className="btn white" href={`/deposit${query}`}>
              Add fees <span className="arrow">→</span>
            </Link>
            <ShareButton />
          </div>
        </div>
        <Image className="banner-art" src="/art/pot.png" alt="" width={960} height={760} priority />
      </header>

      {/* A direct child of the page stack, so the tabs stay stuck all the way down. */}
      <SectionTabs tabs={TABS} />

      <section id="pot" className="anchor stack" style={{ marginTop: -24 }}>
        {stocks.error ? (
          <div className="note warn">Stock names and prices are unavailable: the Tokenized Stocks API did not respond.</div>
        ) : null}
        <div>
          <PotFlow treasury={data} stock={stock} />
          <Books treasury={data} stock={stock} items={history.items} complete={history.complete} />
        </div>
      </section>

      <section id="add" className="anchor stack" aria-labelledby="add-title">
        <h2 id="add-title">Add fees</h2>
        <div className="actions">
          {actions.map((action) => (
            <article key={action.mode} className="panel action">
              <h3>{action.title}</h3>
              <p>{action.text}</p>
              <Link className="btn cobalt" href={deposit(action.mode)}>
                {action.button}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <div className="below">
        <div id="ledger" className="anchor stack">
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
        <div id="rights" className="anchor">
          <Rights treasury={data} stock={stock} router={router.data} />
        </div>
      </div>
    </div>
  );
}
