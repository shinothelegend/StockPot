"use client";

import { useId, useState } from "react";
import type { StockPool } from "@/hooks/useStockPools";
import { amount } from "@/lib/format";
import { StockIcon } from "./StockIcon";

/** Searchable list of the stocks that have a pool to buy from. Arrow keys move, Enter picks. */
export function StockSelect({
  pools,
  selected,
  onSelect,
  unit,
  decimals,
}: {
  pools: StockPool[];
  selected: StockPool | null;
  onSelect: (pool: StockPool) => void;
  unit: string;
  decimals: number;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const needle = search.trim().toLowerCase();
  const matches = pools
    .filter((p) => !needle || p.stock.symbol.toLowerCase().includes(needle) || p.stock.name.toLowerCase().includes(needle))
    .slice(0, 40);

  return (
    <div className="field">
      <label htmlFor={id}>Stock to buy</label>
      <input
        id={id}
        className="input"
        role="combobox"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-activedescendant={matches[active] ? `${id}-${active}` : undefined}
        placeholder="Search by name or ticker, for example NVDAc"
        autoComplete="off"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next = Math.max(0, Math.min(matches.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
            setActive(next);
            document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
          }
          if (e.key === "Enter" && matches[active]) {
            e.preventDefault();
            onSelect(matches[active]);
          }
        }}
      />
      <ul className="options" role="listbox" id={`${id}-list`} aria-label="Stocks with a pool">
        {matches.map((p, i) => (
          <li
            key={p.stock.address}
            id={`${id}-${i}`}
            role="option"
            aria-selected={selected?.stock.address === p.stock.address}
            data-active={i === active && !!needle}
            onClick={() => onSelect(p)}
          >
            <StockIcon stock={p.stock} size={28} />
            <span style={{ flex: 1, minWidth: 0 }}>
              {p.stock.symbol} <span className="muted">{p.stock.name}</span>
            </span>
            <span className="small muted num">{amount(p.inputHeld, decimals, 0)}</span>
          </li>
        ))}
        {matches.length === 0 ? <li className="muted">No stock with a pool matches.</li> : null}
      </ul>
      <span className="hint">
        The figure on the right is how much {unit} the Aerodrome pool holds. More means less price impact on a buy.
      </span>
    </div>
  );
}
