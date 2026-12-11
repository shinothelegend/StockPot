# Submission kit

The launch-day checklist is in [NEXT-STEPS.md](NEXT-STEPS.md).

## Video script (about 2 minutes)

0. **Say it up front (5s).** "This is a testnet demo: the stock is a test token. The same contracts are tested against the real pool on a copy of Base."
1. **The problem (15s).** "Communities collect fees, and members cannot see where the money goes. Stockpot turns a
   disclosed share into tokenized stock, with every step onchain."
2. **Dashboard (40s).** Fees in on the left, waiting in the middle, stock held on the right. Point at "Books balance":
   the events add up to what the contract holds. Show who can spend.
3. **Deposit and buy (35s).** Enter an amount, show the quote and the contract's minimum, sign, watch the row land.
4. **Proof (20s).** Click the transaction through to Basescan and show the verified contract.
5. **Why it is safe (20s).** "Anyone can trigger a buy, so the contract has its own price floor from the pool's
   15-minute average. We tested a manipulation attack against the real pool."

## X post (public, with the video)

> Stockpot: community fees, held as stock.
>
> A disclosed share of fees is turned into tokenized stock, and anyone can check every fee, buy and spender
> onchain. No indexer, no database.
>
> Live as a testnet demo on Base Sepolia (test tokens).
>
> Demo: LOOM_LINK
> App: APP_LINK
> Code: https://github.com/shinothelegend/StockPot
>
> @buildonbase #StocksMaxxing

## Form

<https://docs.google.com/forms/d/1zotYvkeAtDjR2MKk3qNxyNIAfJ_IPQtzTtjNhOAF8js/viewform>

- **One line:** An onchain treasury that routes a disclosed share of community fees into Coinbase Tokenized Stocks,
  with a public ledger rebuilt from events.
- **Repository:** https://github.com/shinothelegend/StockPot
- **Network:** Base Sepolia testnet, with test tokens standing in for USDC, the stock and the exchange. The
  contracts are also fork-tested against the real NVDAc pool on Base mainnet.
- **What was built during the season:** all of it (contracts, fee router, dashboard, deposit and setup flows).
- **What is novel:** a permissionless buy protected by an onchain average-price floor; a fee router that works even
  with fee sources that can only name a recipient address; a dashboard that proves its own totals.

### Track

The form answers above are written for **Programmable Stock Markets**, which the build spec named, with a sentence
saying it also fits **Meme and Community Economies**. The original request named the Meme and Community track. Choose
one before submitting and check the current rules on <https://www.base.org/stocksmaxxing>.

## Do not claim

That Base or Coinbase endorse the project, that holders get shareholder rights, or that the contracts are audited.
