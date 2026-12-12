import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, Instrument_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import "@coinbase/onchainkit/styles.css";
import "./globals.css";
import { Aurora } from "@/components/Aurora";
import { Header } from "@/components/Header";
import { PageTransition } from "@/components/PageTransition";
import { IS_DEMO } from "@/lib/config";
import { IGNORE_EXTENSION_ERRORS } from "@/lib/extensionErrors";
import { THEME_SCRIPT } from "@/lib/theme";
import { Providers } from "./providers";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });
const numbers = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-num" });

export const metadata: Metadata = {
  title: "Stockpot: community fees, held as stock",
  description: "A transparent onchain treasury on Base that turns a disclosed share of fees into tokenized stock.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${numbers.variable}`} suppressHydrationWarning>
      <head>
        {/* Wallet extensions add their own scripts here before React loads, and React then compares them with ours. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} suppressHydrationWarning />
        {process.env.NODE_ENV === "development" ? (
          <script dangerouslySetInnerHTML={{ __html: IGNORE_EXTENSION_ERRORS }} suppressHydrationWarning />
        ) : null}
      </head>
      <body>
        <Providers>
          <Aurora />
          <PageTransition />
          {IS_DEMO ? (
            <p className="demo-strip">
              <span className="wrap" style={{ display: "block" }}>
                Testnet demo on Base Sepolia. dUSDC and dNVDAc are test tokens with no value; dNVDAc is not real stock.
              </span>
            </p>
          ) : null}
          <Suspense>
            <Header />
          </Suspense>
          <main>{children}</main>
          <footer className="foot">
            <div className="wrap stack">
              <div className="foot-grid">
                <Link className="brand" href="/">
                  Stockpot
                </Link>
                <nav aria-label="Footer">
                  <Link href="/treasury">Treasury</Link>
                  <Link href="/deposit">Deposit</Link>
                  <Link href="/configure">Create</Link>
                  <a href="https://github.com/shinothelegend/StockPot" target="_blank" rel="noreferrer">
                    Source code
                  </a>
                </nav>
              </div>
              <p>
                Coinbase Tokenized Stocks are available only to eligible persons in jurisdictions outside the United
                States. Nothing here is investment advice. The contracts are not audited.
              </p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
