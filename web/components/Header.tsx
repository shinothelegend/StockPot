"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wallet } from "@coinbase/onchainkit/wallet";
import { useDeployment } from "@/hooks/useDeployment";
import { IS_DEMO } from "@/lib/config";

const PAGES = [
  { href: "/", label: "Treasury" },
  { href: "/deposit", label: "Deposit" },
  { href: "/configure", label: "Create" },
  ...(IS_DEMO ? [{ href: "/demo", label: "Setup" }] : []),
];

export function Header() {
  const path = usePathname();
  const { query } = useDeployment();
  return (
    <header className="wrap top">
      <Link className="brand" href={`/${query}`}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 9h16v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9Z" />
          <path d="M2 9h20M2 13h2M20 13h2" />
          <path d="M9 5.5c0-1 1-1 1-2.5M14 5.5c0-1 1-1 1-2.5" stroke="var(--copper)" />
        </svg>
        Stockpot
      </Link>
      <nav className="nav" aria-label="Main">
        {PAGES.map((p) => (
          <Link key={p.href} href={`${p.href}${query}`} aria-current={path === p.href ? "page" : undefined}>
            {p.label}
          </Link>
        ))}
      </nav>
      <div className="wallet">
        <Wallet />
      </div>
    </header>
  );
}
