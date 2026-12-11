import Image from "next/image";
import Link from "next/link";
import { LivePot } from "@/components/LivePot";
import { PotStage } from "@/components/PotStage";
import { Reveal } from "@/components/Reveal";
import { SplitCalculator } from "@/components/SplitCalculator";
import { IS_DEMO, MARKET } from "@/lib/config";

const STEPS = [
  {
    title: "Someone pays",
    text: "A tip, a sale, a mint fee. Send it through the fee router and your disclosed percentage goes to the pot in the same transaction. The rest goes to your usual wallet.",
    coins: ["a"],
  },
  {
    title: "The pot collects",
    text: "The share waits in the treasury contract. It can be turned into your chosen stock, or withdrawn by the one spender you named. Nothing else.",
    coins: ["c", "b"],
  },
  {
    title: "Anyone buys the stock",
    text: "One public button swaps the waiting money for tokenized stock. The contract refuses any price too far below the pool's 15-minute average.",
    coins: ["b", "a", "c"],
  },
];

const RECORDS = [
  { what: "A fee comes in", event: "FeeDeposited", holds: "Amount, who sent it, and when." },
  { what: "Stock is bought", event: "StockPurchased", holds: "What was spent, what was received, and who pressed the button." },
  { what: "Something leaves", event: "Withdrawn", holds: "Which token, how much, and where it went." },
  { what: "The share changes", event: "BasisPointsUpdated", holds: "The old percentage and the new one, for everyone to see." },
];

export default function Landing() {
  const create = IS_DEMO && !MARKET ? "/demo" : "/configure";

  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <section className="hero">
        <h1>
          A slice of every fee,{" "}
          <em>
            saved as stock.
            <svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 14C70 5 190 3 296 11" />
            </svg>
          </em>
        </h1>
        <p className="lede">
          Stockpot is a community treasury on Base that anyone can audit. Say what share of your fees you keep, pick a
          tokenized stock, and every cent has a public receipt.
        </p>
        <div className="hero-actions">
          <Link className="btn" href="/treasury">
            Open the treasury <span className="arrow">→</span>
          </Link>
          <Link className="btn ghost" href={create}>
            Create your own
          </Link>
        </div>

        <div className="stage-row">
          <aside className="float-card left stack">
            <span className="small muted">Example split of 100 USDC</span>
            <div className="splitbar" aria-hidden="true">
              <span className="to-pot" style={{ flexGrow: 5 }} />
              <span className="to-you" style={{ flexGrow: 95 }} />
            </div>
            <p>
              <strong className="copper">5 to the pot</strong>, 95 to your wallet. You choose the percentage, and
              it is public.
            </p>
          </aside>
          <PotStage />
          <aside className="float-card right stack">
            <span className="small muted">Fixed in the contract</span>
            <p>
              <strong>Anyone</strong> can trigger the buy.
            </p>
            <p>
              <strong>Only the spender</strong> can take funds out.
            </p>
          </aside>
        </div>
      </section>

      <Reveal>
        <LivePot />
      </Reveal>

      <section className="section" id="how">
        <Reveal className="band">
          <div className="section-head">
            <h2>How a fee becomes a share</h2>
            <p>Three moves, each one a transaction you can open in a block explorer.</p>
          </div>
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="step">
                <span className="index num">0{i + 1}</span>
                <div className="art" aria-hidden="true">
                  {step.coins.map((c) => (
                    <Image key={c} src={`/art/coin-${c}.png`} alt="" width={92} height={92} />
                  ))}
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="section">
        <div className="duo">
          <Reveal>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <h2>Say the number out loud</h2>
              <p>
                &ldquo;Some of the fees go to the treasury&rdquo; is a promise. A router with a public percentage is a
                rule. Try one on a payment.
              </p>
            </div>
          </Reveal>
          <Reveal delay={90}>
            <SplitCalculator />
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="duo">
          <Reveal>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <h2>The books write themselves</h2>
              <p>
                No spreadsheet and no database. The page rebuilds the whole history from onchain events, then checks that
                the totals match what the contract holds.
              </p>
            </div>
          </Reveal>
          <Reveal delay={90}>
            <ul className="sheets">
              {RECORDS.map((r) => (
                <li key={r.event}>
                  <strong>{r.what}</strong>
                  <code>{r.event}</code>
                  <span>{r.holds}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <Reveal>
          <div className="section-head">
            <h2>Who can do what</h2>
            <p>Read this before you send money to any pot, including one built with Stockpot.</p>
          </div>
          <div className="roles">
            <div>
              <h3>Anyone</h3>
              <ul>
                <li>Add fees</li>
                <li>Trigger a buy</li>
                <li>Read every record</li>
              </ul>
            </div>
            <div>
              <h3>Spender</h3>
              <ul>
                <li>Withdraw stock or waiting money, to any address</li>
              </ul>
            </div>
            <div>
              <h3>Owner</h3>
              <ul>
                <li>Pause deposits and buys</li>
                <li>Replace the spender and the swap router, so the owner ultimately controls the funds</li>
                <li>Change the router share</li>
              </ul>
            </div>
            <div>
              <h3>Nobody</h3>
              <ul>
                <li>Switch the treasury to a different stock</li>
                <li>Take a deposit back, unless they are the spender</li>
                <li>Edit the history</li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="section">
        <div className="paths">
          <Reveal>
            <article className="panel path" style={{ height: "100%" }}>
              <h3>Paying a community?</h3>
              <p>Add to its pot and see exactly how much stock your money buys before you sign.</p>
              <Link className="btn cobalt" href="/deposit">
                Add fees <span className="arrow">→</span>
              </Link>
            </article>
          </Reveal>
          <Reveal delay={90}>
            <article className="panel path" style={{ height: "100%" }}>
              <h3>Running one?</h3>
              <p>
                {IS_DEMO
                  ? "Try it with free test tokens: one transaction creates a treasury and a fee router."
                  : "Name it, pick a stock and a spender, and share the link with your members."}
              </p>
              <Link className="btn" href={create}>
                Create a treasury <span className="arrow">→</span>
              </Link>
            </article>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
