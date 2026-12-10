# Stockpot

**Fees go in. Stock comes out. Every drop is on the record.**

Stockpot is an onchain treasury on Base for communities, creators and meme tokens. A disclosed share of fees is
swapped into a Coinbase Tokenized Stock (B20, for example NVDAc), and a public dashboard shows every fee received,
every stock bought, what is held now and who can spend it, rebuilt entirely from onchain events.

Stocks Maxxing Season. Track: **Programmable Stock Markets**. Also fits **Meme and Community Economies**.

**Status:** built and tested on a copy of Base; not yet deployed to mainnet; not audited.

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
| `web/` | Next.js dashboard, deposit flow and treasury setup |
| `web/deployment.json` | The addresses and start block the dashboard shows by default |
