# Build report, 11 December 2026

## Status

| Area | State |
| --- | --- |
| Contracts | Written and tested. **Not deployed to mainnet. Not audited.** |
| Web app | Builds for production. Tried in a browser against a local copy of Base. **Not hosted.** |
| Documentation | README, this report, test report, next steps, submission kit |
| Submission | Not started: needs the deployment, real transactions and a video |

## Update: testnet launch

No mainnet funds are available, so the launch target is Base Sepolia, which the contest rules allow. Added
`DemoToken`, `DemoExchange` and `DemoSetup` (one transaction), the `/demo` page, and a switch driven by `chainId` in
`web/deployment.json`. The treasury and router are unchanged.

## Two serious bugs found and fixed on 11 December

| Bug | Effect | Fix |
| --- | --- | --- |
| A constant in `TickMath.sol` had two digits missing | At any odd price tick the treasury's price floor was wrong by about 65,000 times: no protection, or every buy rejected | Constant corrected; every constant checked mathematically; new tests, including a fork test that compares the floor with what the real pool pays |
| The app's success handler ran on every redraw | After any transaction the page looped, flooded the RPC and could freeze | The handler now runs once per transaction |

Both were in the first version pushed to GitHub. Nothing had been deployed, so no funds were exposed.

## What was built

| Part | Contents |
| --- | --- |
| `FeeToStockTreasury` | Deposit, permissionless buy with a price floor, deposit-and-buy, spender withdrawal, pause, two-step ownership |
| `FeeRouter` | Sends a disclosed percentage of any payment to the treasury and the rest to a destination |
| `ActivityIndex` | Lets the dashboard find events without an indexer |
| Dashboard (`/`) | Money flow, books check, full ledger, who holds which rights |
| Deposit (`/deposit`) | Deposit and buy, deposit only, or pay through the router |
| Create (`/configure`) | Deploys a treasury and router from a browser wallet |
| `/api/stocks` | Reads Coinbase's tokenized stock list, following pagination |

## Decisions that differ from the original spec

| Spec | Built | Reason |
| --- | --- | --- |
| Classic Aerodrome router and factory | Aerodrome concentrated liquidity | The classic USDC pools are effectively empty; one held 0.0057 USDC |
| `buy(minOut)` only | `minOut` plus an onchain 15-minute average price floor | A permissionless caller could pass 0 and profit from the bad price |
| `Withdrawn(to, amount, timestamp)` | Also names the token | The spender can withdraw stock or unspent USDC, and the ledger must tell them apart |
| Read all logs from the start block | Read only blocks listed by the contract | Base blocks are 0.2s apart, so a full scan grows too large within days |
| Factory not specified | The browser deploys each treasury | One less contract to trust and review |

## Problems found while testing

| Problem | Fix |
| --- | --- |
| Deposit-and-buy reverted with `IG` | The pool's fee hook needs spare gas; the app sends a 1,500,000 limit |
| Public RPC rate limited history reads | Fallback transport, and a note to use a dedicated RPC |
| Stock names missing on first load | The API route caches a trimmed result |

## Known limits

* Not audited. Keep amounts small.
* The owner controls the funds, because the owner can name itself spender. Use a multisig or renounce ownership.
* Only stocks with a USDC concentrated liquidity pool can be bought.
* A pending balance large enough to move the price past the tolerance cannot be bought in one transaction.
* `nav_price` is missing for most stocks, so USD values show as "—" for them.
* Smart wallet batching and Basescan verification have not been exercised.
* Licensing: the Solidity files are MIT except `TickMath.sol`, which is ported from Uniswap and marked
  GPL-2.0-or-later. The treasury uses it, so reuse of the compiled treasury carries GPL terms. The repository has no
  top-level licence file; choose one before inviting reuse.

## Toolchain

Solidity 0.8.28, Foundry 1.10.1 (`network = "base"`, which B20 tokens require), OpenZeppelin 5.4.0, Next.js 15,
React 19, wagmi 2, viem 2, OnchainKit 1.1.
