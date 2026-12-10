import { amount } from "@/lib/format";

export function Amount({
  value,
  decimals,
  places,
  unit,
  className = "",
}: {
  value: bigint;
  decimals: number;
  places: number;
  unit?: string;
  className?: string;
}) {
  return (
    <span className={className}>
      <span className="num">{amount(value, decimals, places)}</span>
      {unit ? <span className="unit">{unit}</span> : null}
    </span>
  );
}

/** Stock tokens have 8 decimals and small positions are normal; show enough of them to be meaningful. */
export const STOCK_PLACES = 6;
export const INPUT_PLACES = 2;
