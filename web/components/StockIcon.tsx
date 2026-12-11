/* eslint-disable @next/next/no-img-element */
import type { Stock } from "@/hooks/useStocks";

export function StockIcon({ stock, size = 28 }: { stock?: Stock; size?: number }) {
  if (!stock) return <span className="stock-icon skeleton" style={{ width: size, minHeight: size }} />;
  // A token without its own logo, such as the testnet demo stock, wears a Stockpot coin.
  if (!stock.icon) return <img src="/art/coin-a.png" alt="" width={size} height={size} />;
  return <img className="stock-icon" src={stock.icon} alt="" width={size} height={size} />;
}
