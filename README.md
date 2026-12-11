# Stockpot

**Fees go in. Stock comes out. Every drop is on the record.**

Stockpot is an onchain treasury on Base for communities, creators and meme tokens. A disclosed share of fees is
swapped into a Coinbase Tokenized Stock (B20, for example NVDAc), and a public dashboard shows every fee received,
every stock bought, what is held now and who can spend it, rebuilt entirely from onchain events.

Stocks Maxxing Season. Track: **Programmable Stock Markets**. Also fits **Meme and Community Economies**.

**Status:** running as a **testnet demo on Base Sepolia**. Not deployed to mainnet, not audited.

## Testnet demo

The contest accepts testnet entries. Base Sepolia is used here with stand-ins for the market only:

| Part | On the testnet |
| --- | --- |
| `FeeToStockTreasury`, `FeeRouter` | The real contracts, unchanged |
| USDC and NVDAc | Test tokens `dUSDC` and `dNVDAc`. **They have no value and `dNVDAc` is not a share** |
| Aerodrome | `DemoExchange`, a fixed-price test exchange (`contracts/src/demo/`) |

Open `/demo` and one transaction creates all of it. The fork tests in `contracts/test/Fork.t.sol` run the same
treasury against the real USDC, NVDAc and Aerodrome pool on a copy of Base mainnet. `chainId` in
`web/deployment.json` switches the app between the two.

| Document | What it covers |
| --- | --- |
| [Next steps](docs/NEXT-STEPS.md) | The launch-day checklist |
| [Build report](docs/BUILD-REPORT.md) | What was built, decisions and known limits |
| [Test report](docs/TEST-REPORT.md) | What was checked, and what was not |
| [Submission kit](docs/SUBMISSION.md) | Video script, X post and form answers |

## What is in the box

| Path | What it is |
| --- | --- |
| `contracts/src/FeeToStockTreasury.sol` | Holds fees, buys the stock, enforces a price floor, records who can spend |
| `contracts/src/FeeRouter.sol` | Splits any payment: a disclosed percentage to the treasury, the rest to you |
| `contracts/test/` | Unit tests against mocks and fork tests against Base mainnet |
| `web/` | Next.js site: landing page, dashboard, deposit flow and treasury setup |
| `web/deployment.json` | The addresses and start block the dashboard shows by default |

### Pages

| Route | What it shows |
| --- | --- |
| `/` | Landing page: how it works, a split calculator, who can do what, and the live pot once one exists |
| `/treasury` | The public dashboard. `?treasury=0x…&router=0x…` shows any other treasury |
| `/deposit` | Deposit and buy, deposit only, or pay through the router |
| `/configure` | Create a treasury and fee router from a browser wallet |
| `/demo` | Testnet only: one transaction creates the demo market and treasury |

The pot and coin art is original, rendered by `node web/scripts/render-art.mjs` (a small ray marcher, no image
service or third-party assets).

## Which stocks can be bought (checked 10 December 2026)

Tokenized stock liquidity on Aerodrome is in its **concentrated liquidity** pools, not the classic vAMM pools.

* The classic factory (`0x420DD381b31aEf6683db6B902084cB0FFECe40Da`) has USDC pools for only NVDAc, SPCXc and
  AAPLc, and they are effectively empty: the NVDAc one held 0.0057 USDC. A buy routed there would lose almost the
  whole amount. **Stockpot does not use them.**
* The concentrated liquidity factory (`0x9CB220581b91b0C83223012FE69688b92aD07a76`) had 95 USDC pools covering 86
  stocks, 39 of them holding more than 10,000 USDC, all at tick spacing 10 among the largest.

Largest by USDC held in the pool at the time of checking:

| Stock | USDC in pool | Pool |
| --- | ---: | --- |
| SPCXc | 499,875 | `0x880dB7Dda4407D99508574E680d067D1164B3cFE` |
| METAc | 459,517 | `0xd072410fa13D242e1d53721Bcf7AF02e3455DC96` |
| AMZNc | 431,377 | `0x532e0F46d1e528507FC9454d5847C231f23bDDf6` |
| GOOGLc | 331,089 | `0x16c70F04C3080a127486Cdf5a4C33c066bBF47C3` |
| SNDKc | 315,000 | `0x2836e062a3fe75943a7F4A552E2365b98E414E75` |
| NVDAc | 192,962 | `0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC` |

On a Base mainnet fork, 100 USDC bought 0.78991969 NVDAc (about $126.60 a share).

The setup page repeats this check live and only offers stocks that have a pool.

### Contracts used

Listed in [Aero's security documentation](https://app.aero.xyz/docs/security/):

| Contract | Address |
| --- | --- |
| CLFactory | `0x9CB220581b91b0C83223012FE69688b92aD07a76` |
| SwapRouter | `0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418` |
| Metaquoter | `0x1dDfeC5058180C207F55BB77D95AcDd0d8227868` |

## Why `buy()` has a price floor

`buy()` can be called by anyone. That is deliberate, but a caller also chooses `minOut`, so a contract that only
enforced `minOut` could be drained: push the pool price up, call `buy(0)`, sell into the treasury's order.

The treasury therefore computes its own floor from the pool's 15-minute average price (TWAP) and rejects any buy
that returns less than that, minus a tolerance fixed at deployment (3% by default, covering the pool fee, price
impact and normal movement). `test_fork_priceManipulationCannotDrainPending` runs the attack against the real pool.

Consequences to know:

* The most a manipulator can extract from one buy is bounded by the tolerance.
* After a sharp move in the stock, buys can revert for up to 15 minutes. Nothing is lost; try again later.
* A pending balance so large that its own price impact exceeds the tolerance cannot be bought in one transaction.
  The spender can withdraw part of it and deposit it back in pieces.

## Gas: set a limit on anything that swaps

Aerodrome's dynamic fee hook reverts with `IG` unless at least 250,000 gas remains when it records a price
observation. A gas estimate taken just before one is due comes out too low and the swap fails. The app sends `buy` and
`depositAndBuy` with a 1,500,000 gas limit (unused gas is not charged). If you call them from a script or another
contract, or from Basescan, leave the same headroom.

## What was tested

* 27 unit tests, including a router that tries to take the money without delivering, and reentrancy.
* 4 Base mainnet fork tests: a real buy, permissionless buy and withdrawal, the price manipulation attack, and a
  router payment.
* On a local fork, through the browser with a test wallet: deposit-and-buy, deploying a treasury and router from the
  Create page, and the dashboard on desktop and phone widths.

Not yet exercised on live mainnet: no contracts have been deployed.

## Trust model

| Role | Can | Cannot |
| --- | --- | --- |
| Anyone | deposit, trigger a buy, flush the router | choose a worse price than the floor, withdraw |
| Spender | withdraw the stock and unspent input token, at any time, even while paused | change settings |
| Owner | pause deposits and buys, change the spender, change the router, recover unrelated tokens | withdraw directly, block withdrawals, change the price pool or tolerance |

**The owner controls the funds**, because the owner can name itself spender. Use a multisig as owner, or call
`renounceOwnership()` to freeze the spender and router forever (refused while paused). The dashboard shows the
current owner, spender and pause state, and every change is an event in the history.

A router owner can change the router's percentage and destination; both are events and show on the dashboard.

Not audited.

## Verify everything yourself

1. Open the treasury on Basescan and read `spender`, `owner`, `paused`, `maxDeviationBps` and the totals.
2. Open the Events tab: `FeeDeposited`, `StockPurchased` and `Withdrawn` are the complete money trail.
3. Check that deposits minus amounts spent minus input withdrawals equals `pendingInput()`. The dashboard does this
   sum for you and says so, or shows the difference (tokens sent directly, without `deposit`).

### How the dashboard rebuilds history without an indexer

Base now produces blocks every 0.2 seconds, so `getLogs` from the deployment block would mean hundreds of requests
within days. Each contract keeps a list of the block numbers in which it emitted an event
(`activityCount`, `activityBlocks`). The dashboard reads that list and calls `getLogs` for just those blocks. Events
remain the only record of what happened. Anyone can ignore the list and scan from `startBlock` in
`deployment.json` to get the same result.

## Tokenized Stocks API

`GET https://api.coinbase.com/v1/tokenized-stocks`, no key. The app reads it in `web/app/api/stocks/route.ts`
(the API sends no CORS headers) and takes **every stock address from it**.

* **Pagination:** the route follows `next_page_token` until it is absent.
* **`nav_price`:** only 13 of 498 tokens had one when checked. A missing or zero value is shown as "—", never as a
  price. It is a reference value, not a quote, and its feed stops updating outside market hours. Buys never use it.
* **`multiplier`:** shares per token. It is displayed beside holdings; USD value is token balance × `nav_price`, which
  the API describes as the reference value of the token.

## Run it

Needs Node 20+ and [Foundry](https://getfoundry.sh) 1.9 or newer (older versions cannot run B20 tokens).

```bash
git clone --recurse-submodules https://github.com/shinothelegend/StockPot
cd StockPot

cd contracts
forge test                 # unit tests plus Base mainnet fork tests

cd ../web
cp .env.example .env.local
npm install
npm run dev
```

## Deploy

```bash
cd contracts
cp .env.example .env                                     # fill it in
cast wallet import stockpot-deployer --interactive       # paste the key into the prompt, never into a file
forge script script/Deploy.s.sol --rpc-url base --account stockpot-deployer --broadcast --verify
```

Deployment costs well under 0.001 ETH of gas. It writes `web/deployment.json`. You can also create a treasury from
the app's **Create** page with a browser wallet, which needs no private key on disk.

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `BASE_RPC_URL` | contracts | RPC for tests and deployment |
| `ETHERSCAN_API_KEY` | contracts | Source verification on Basescan |
| `TREASURY_NAME`, `STOCK_TOKEN` | contracts | What to deploy |
| `OWNER`, `SPENDER`, `INPUT_TOKEN`, `TICK_SPACING`, `MAX_DEVIATION_BPS`, `TWAP_WINDOW` | contracts | Optional |
| `ROUTER_BPS`, `ROUTER_DESTINATION` | contracts | Also deploy a FeeRouter |
| `NEXT_PUBLIC_RPC_URL` | web | Base RPC; use a dedicated one for a live demo |
| `NEXT_PUBLIC_BUILDER_CODE` | web | Attributes app transactions to your Builder Code |
| `NEXT_PUBLIC_ONCHAINKIT_API_KEY` | web | Optional |

## Eligibility

Coinbase Tokenized Stocks are available only to eligible persons in jurisdictions outside the United States. Nothing
in this repository is investment advice.
