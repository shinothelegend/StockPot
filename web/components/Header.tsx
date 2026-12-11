"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { Wallet } from "@coinbase/onchainkit/wallet";
import { useDeployment } from "@/hooks/useDeployment";
import { ConnectButton } from "./ConnectButton";
import { ThemeToggle } from "./ThemeToggle";
import { IS_DEMO } from "@/lib/config";

const PAGES = [
  { href: "/treasury", label: "Treasury" },
  { href: "/deposit", label: "Deposit" },
  { href: "/configure", label: "Create" },
  ...(IS_DEMO ? [{ href: "/demo", label: "Setup" }] : []),
];

export function Header() {
  const path = usePathname();
  const { query } = useDeployment();
  const { status } = useAccount();
  const [scrolled, setScrolled] = useState(false);
  const landing = path === "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = PAGES.map((p) => (
    <Link key={p.href} href={`${p.href}${query}`} aria-current={path === p.href ? "page" : undefined}>
      {p.label}
    </Link>
  ));

  return (
    <>
      <header className="topbar" data-scrolled={scrolled}>
        <div className="wrap top">
          <Link className="brand" href="/">
            <Image src="/art/pot.png" alt="" width={40} height={32} priority />
            Stockpot
          </Link>
          <nav className="nav" aria-label="Main">
            {links}
          </nav>
          <div className="top-end">
            <ThemeToggle />
            {landing ? (
              <Link className="btn" href={`/treasury${query}`}>
                Open app
              </Link>
            ) : (
              // OnchainKit's menu once connected. Before that, a button that no silent wallet can lock.
              status === "connected" ? <Wallet /> : <ConnectButton />
            )}
          </div>
        </div>
      </header>
      {landing ? null : (
        <nav className="tabbar" aria-label="Pages">
          {links}
        </nav>
      )}
    </>
  );
}
