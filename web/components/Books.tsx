import type { Activity } from "@/hooks/useTreasuryHistory";
import type { Stock } from "@/hooks/useStocks";
import type { Treasury } from "@/hooks/useTreasury";
import { amount } from "@/lib/format";
import { INPUT_PLACES, STOCK_PLACES } from "./Amount";

/** Add up the events and compare them with what the chain says the treasury holds. */
export function Books({
  treasury,
  stock,
  items,
  complete,
}: {
  treasury: Treasury;
  stock?: Stock;
  items: Activity[];
  complete: boolean;
}) {
  let deposited = 0n;
  let spent = 0n;
  let bought = 0n;
  let withdrawnInput = 0n;
  let withdrawnStock = 0n;

  for (const item of items) {
    if (item.source !== "treasury") continue;
    const a = item.args as Record<string, bigint> & { token?: string };
    if (item.name === "FeeDeposited") deposited += a.amount;
    if (item.name === "StockPurchased") {
      spent += a.amountIn;
      bought += a.amountOut;
    }
    if (item.name === "Withdrawn") {
      if (a.token?.toLowerCase() === treasury.inputToken.toLowerCase()) withdrawnInput += a.amount;
      else withdrawnStock += a.amount;
    }
  }

  // The totals stored in the contract must agree with the events before the comparison means anything.
  const caughtUp = complete && deposited === treasury.totalDeposited && bought === treasury.totalStockBought;
  if (!caughtUp) {
    return (
      <div className="books" role="status">
        Reading events from the chain to check the totals…
      </div>
    );
  }

  const stockDecimals = stock?.decimals ?? 8;
  const input = (v: bigint) => amount(v, treasury.inputDecimals, INPUT_PLACES);
  const shares = (v: bigint) => amount(v, stockDecimals, STOCK_PLACES);
  // Anything transferred straight to the address, without `deposit`, shows up as a difference here.
  const extraInput = treasury.pending - (deposited - spent - withdrawnInput);
  const extraStock = treasury.stockBalance - (bought - withdrawnStock);
  const balanced = extraInput === 0n && extraStock === 0n;

  return (
    <div className="books">
      {balanced ? (
        <span className="ok">Books balance</span>
      ) : (
        <strong>Balances differ from the deposit record</strong>
      )}
      <span>
        <span className="num">{input(deposited)}</span> in − <span className="num">{input(spent)}</span> spent −{" "}
        <span className="num">{input(withdrawnInput)}</span> withdrawn ={" "}
        <strong className="num">{input(deposited - spent - withdrawnInput)}</strong> {treasury.inputSymbol}
      </span>
      <span>
        <span className="num">{shares(bought)}</span> bought − <span className="num">{shares(withdrawnStock)}</span>{" "}
        withdrawn = <strong className="num">{shares(bought - withdrawnStock)}</strong> {stock?.symbol}
      </span>
      {extraInput > 0n ? (
        <span>
          Plus <span className="num">{input(extraInput)}</span> {treasury.inputSymbol} sent directly, not yet counted
          as fees.
        </span>
      ) : null}
      {extraStock > 0n ? (
        <span>
          Plus <span className="num">{shares(extraStock)}</span> {stock?.symbol} sent directly.
        </span>
      ) : null}
    </div>
  );
}
