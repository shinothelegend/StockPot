"use client";

import { useEffect, useRef, useState } from "react";
import { useConnect, useConnectors, type Connector, type CreateConnectorFn } from "wagmi";
import { baseAccount } from "wagmi/connectors";

type Choice = { id: string; name: string; icon?: string; connector: Connector | CreateConnectorFn };

const SLOW_MS = 8000;

/**
 * Connects straight to the wallet extension. The button never waits on a wallet: one that does not answer must not
 * lock the page, so every choice stays available while a request is pending.
 */
export function ConnectButton({ label = "Connect Wallet" }: { label?: string }) {
  const connectors = useConnectors();
  const { connect, error, reset, isPending } = useConnect();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState("");
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  useEffect(() => {
    setSlow(false);
    if (!isPending) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [isPending, chosen]);

  function choose(choice: Choice) {
    reset();
    setSlow(false);
    setChosen(choice.name);
    connect({ connector: choice.connector });
  }

  function close() {
    reset();
    setChosen("");
    setOpen(false);
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? (
        <dialog
          ref={dialog}
          className="wallets"
          aria-labelledby="wallets-title"
          onClose={close}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <div className="stack">
            <div className="row between">
              <h2 id="wallets-title">Connect a wallet</h2>
              <button type="button" className="btn ghost" onClick={close}>
                Close
              </button>
            </div>
            {walletChoices(connectors).map((choice) => (
              <button key={choice.id} type="button" className="wallet-choice" onClick={() => choose(choice)}>
                {/* A wallet supplies its own icon as a data URI, so next/image has nothing to optimise. */}
                {choice.icon ? <img src={choice.icon} alt="" width={32} height={32} /> : null}
                {choice.name}
              </button>
            ))}
            {isPending ? (
              <p className="note" role="status">
                {slow
                  ? `${chosen} is not answering. Open it from the browser toolbar and unlock it, restart it from the extensions page, or pick another wallet.`
                  : `Approve the request in ${chosen}.`}
              </p>
            ) : null}
            {error ? (
              <p className="note bad" role="alert">
                {explain(error, chosen)}
              </p>
            ) : null}
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** Every extension that announced itself, then the two that need no extension. */
function walletChoices(connectors: readonly Connector[]): Choice[] {
  const asChoice = (c: Connector, name = c.name): Choice => ({ id: c.uid, name, icon: c.icon, connector: c });
  const announced = connectors.filter((c) => c.type === "injected" && c.id !== "injected");
  const choices = announced.map((c) => asChoice(c));

  // Older extensions do not announce themselves, but still sit on window.ethereum.
  const plain = connectors.find((c) => c.id === "injected");
  if (!announced.length && plain && "ethereum" in window) choices.push(asChoice(plain, "Browser wallet"));

  const coinbase = connectors.find((c) => c.id === "coinbaseWalletSDK");
  if (coinbase && !announced.some((c) => c.id === "com.coinbase.wallet")) choices.push(asChoice(coinbase, "Coinbase Wallet"));

  choices.push({ id: "base-account", name: "Sign in with Base", connector: baseAccount({ appName: "Stockpot" }) });
  return choices;
}

function explain(error: Error, wallet: string) {
  const text = error.message;
  if (/rejected|denied/i.test(text)) return `You declined the request in ${wallet}.`;
  if (/already pending|-32002/i.test(text)) return `${wallet} already has a request waiting. Open it from the browser toolbar.`;
  return `${wallet} could not connect: ${text.split("\n")[0]}`;
}
