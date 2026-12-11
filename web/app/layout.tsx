import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, Instrument_Sans } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import "@coinbase/onchainkit/styles.css";
import "./globals.css";
import { Header } from "@/components/Header";
import { IS_DEMO } from "@/lib/config";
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
    <html lang="en" className={`${display.variable} ${body.variable} ${numbers.variable}`}>
      <body>
        <Providers>
          <Suspense>
            <Header />
          </Suspense>
          {IS_DEMO ? (
            <div className="wrap">
              <p className="note warn">
                Testnet demo on Base Sepolia. dUSDC and dNVDAc are test tokens with no value; dNVDAc is not real stock.
              </p>
            </div>
          ) : null}
          <main className="wrap">{children}</main>
          <footer className="foot">
            <div className="wrap">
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
