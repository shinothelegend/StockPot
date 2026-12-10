# Test report, 11 December 2026

## Summary

| Check | Result |
| --- | --- |
| Unit tests | 27 passed, 0 failed (also from a fresh clone) |
| Base mainnet fork tests | 4 passed, 0 failed |
| Web production build | Succeeded (also from a fresh clone's sources, reusing installed packages) |
| Mainnet deployment | **Not done** |
| Security audit | **Not done** |

## Unit tests

`forge test --match-contract FeeToStockTreasuryTest`, against mock tokens, pool and router.

| Group | Covers |
| --- | --- |
| Construction | Disclosed settings are stored; bad settings are rejected |
| Deposit | Events and totals; zero amounts; fee-on-transfer tokens record what actually arrived |
| Buy | Anyone can buy; the price floor holds; a router that takes money and delivers nothing fails; reentrancy is blocked |
| Withdraw | Only the spender; only the stock and input tokens |
| Admin | Pause, two-step ownership, token rescue, ETH rejected |
| Activity index | Each block listed once, readable in pages |
| Fee router | Split matches the disclosed share; direct transfers can be flushed; fuzzed 512 times |

## Fork tests

`forge test --match-contract ForkTest`, with real USDC, the real NVDAc token and the real Aerodrome pool.

| Test | Result |
| --- | --- |
| Deposit and buy 100 USDC | Bought 0.79051889 NVDAc |
| A stranger triggers the buy, the spender withdraws | Passed |
| Push the price up, then trigger the buy | The buy reverts and the pending USDC stays |
| Payment through a 5% router | 50 of 1,000 USDC reached the treasury and was bought |

These take about 6 to 9 minutes on a public RPC.

## Browser checks, against a local copy of Base

Done on 10 December with a test wallet, before the repository was committed:

* Dashboard history, books check, values and icons, on desktop (light and dark) and at phone width.
* Deposit quote, and deposit-and-buy of 150 USDC.
* Builder Code suffix present on the transaction.
* Create page: deployed a treasury and router for AAPLc.

## Not yet checked

Try these early on launch day.

* The **Buy** button on the dashboard.
* **Deposit only** and **Pay through router** in the app.
* The spender's **Withdraw** control.
* Smart wallets, including batched approve-and-deposit.
* Basescan source verification.
* Anything on live mainnet.
