/* eslint-disable @next/next/no-img-element */
import type { Stock } from "@/hooks/useStocks";

export function StockIcon({ stock, size = 28 }: { stock?: Stock; size?: number }) {
  if (!stock?.icon) return <span className="stock-icon skeleton" style={{ width: size, minHeight: size }} />;
  return <img className="stock-icon" src={stock.icon} alt="" width={size} height={size} />;
}
