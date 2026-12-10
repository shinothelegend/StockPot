import { formatUnits } from "viem";

/** Group thousands and keep a fixed number of decimals, without going through floating point. */
export function amount(value: bigint, decimals: number, places: number): string {
  const [whole, fraction = ""] = formatUnits(value, decimals).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (places === 0) return grouped;
  const shown = fraction.slice(0, places).padEnd(places, "0");
  // Never display a real, non-zero amount as zero.
  if (value > 0n && whole === "0" && /^0*$/.test(shown)) return `<0.${"0".repeat(places - 1)}1`;
  return `${grouped}.${shown}`;
}

export const usd = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

export const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

export const percent = (bps: number | bigint) => `${Number(bps) / 100}%`;

export function when(timestamp: bigint | undefined): string {
  if (!timestamp) return "—";
  return new Date(Number(timestamp) * 1000).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
