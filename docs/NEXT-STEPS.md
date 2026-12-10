# Next steps: launch day, 12 December 2026

**Hard deadline: 12 December, 11:59 PM UTC.** Aim to submit by **20:00 UTC** and keep the rest as buffer.

| By (UTC) | Step | Time needed |
| --- | --- | --- |
| 09:00 | [1. Gather what you need](#1-gather-what-you-need) | 30 min |
| 11:00 | [2. Deploy](#2-deploy-the-treasury-and-router) | 30 min |
| 12:00 | [3. Verify on Basescan](#3-verify-the-source-on-basescan) | 30 min |
| 14:00 | [4. Seed real activity](#4-seed-real-activity) | 45 min |
| 16:00 | [5. Host the app](#5-host-the-app) | 45 min |
| 19:00 | [6. Record, post, submit](#6-record-post-submit) | 1 to 2 h |

Everything that spends money, signs a transaction, creates an account or publishes under your name is yours to do.

## 1. Gather what you need

- [ ] Confirm you may hold Coinbase Tokenized Stocks where you live. They are not offered to US persons, and US-user
      trading projects are not eligible for the season. If this is a no, decide that before spending anything.
- [ ] A browser wallet that can deploy contracts: MetaMask or Rabby. Smart wallets cannot.
- [ ] On Base mainnet: about 0.001 ETH for gas, and 25 USDC to seed with.
- [ ] A Builder Code from <https://dashboard.base.org> (Settings, then Builder Code).
- [ ] A free API key from <https://etherscan.io/apis> for source verification.
- [ ] A dedicated Base RPC URL (for example from the Coinbase Developer Platform). Public ones rate limit.
- [ ] Foundry 1.9 or newer on your PATH. On Windows it is usually in `%USERPROFILE%\.foundry\bin`.
- [ ] Decide the track (see [the submission kit](SUBMISSION.md#track)).
- [ ] Decide who the **owner** and **spender** of the treasury are. The owner controls the funds.

## 2. Deploy the treasury and router

Copy `web/.env.example` to `web/.env.local` and fill in the RPC URL and Builder Code **before** deploying. Then:

```powershell
cd web
```

```powershell
npm install
```

```powershell
npm run dev
```

Open <http://localhost:3000/configure>, connect, name the community, pick the stock (NVDAc, METAc and SPCXc had deep
pools), tick **Also create a fee router**, and create. Save the JSON it shows as `web/deployment.json`.

- [ ] Treasury address recorded
- [ ] Router address recorded
- [ ] `web/deployment.json` saved, committed and pushed

## 3. Verify the source on Basescan

From the `contracts` folder, with your addresses and key:

```powershell
forge verify-contract TREASURY_ADDRESS src/FeeToStockTreasury.sol:FeeToStockTreasury --chain base --rpc-url https://mainnet.base.org --guess-constructor-args --etherscan-api-key YOUR_KEY --watch
```

```powershell
forge verify-contract ROUTER_ADDRESS src/FeeRouter.sol:FeeRouter --chain base --rpc-url https://mainnet.base.org --guess-constructor-args --etherscan-api-key YOUR_KEY --watch
```

- [ ] Both show a green check and readable source on Basescan

## 4. Seed real activity

On the Deposit page unless noted. Start small: the contracts are not audited.

- [ ] Deposit and buy 3 USDC (first real buy).
- [ ] Pay 20 USDC through the router (1 USDC reaches the treasury at 5%).
- [ ] On the dashboard, press **Buy** (second real buy, and shows that anyone can trigger it).
- [ ] Deposit 2 USDC only, and leave it waiting so the demo has a pending balance.
- [ ] Open one transaction on Basescan: the input data should end with `8021` repeated. That is the Builder Code.
- [ ] The dashboard says **Books balance**.

If a buy fails:

| What you see | Why | What to do |
| --- | --- | --- |
| Reverts with `IG` | Gas limit too low for the pool's fee hook | Use the app, or set the gas limit to 1,500,000 |
| Reverts just after a big price move | The contract's 15-minute average price floor | Wait about 15 minutes and retry |
| Dashboard slow or erroring | Public RPC rate limit | Set `NEXT_PUBLIC_RPC_URL` to a dedicated one |

## 5. Host the app

- [ ] Import the GitHub repository into Vercel with **Root Directory** set to `web`.
- [ ] Add `NEXT_PUBLIC_RPC_URL` and `NEXT_PUBLIC_BUILDER_CODE` (`NEXT_PUBLIC_ONCHAINKIT_API_KEY` is optional).
      These reach the browser, so use an RPC key that is restricted to your domain.
- [ ] Open the live URL on your phone.

## 6. Record, post, submit

Follow the [submission kit](SUBMISSION.md): video script, X post draft and form answers.

- [ ] Video recorded and public
- [ ] Posted on X, tagging @buildonbase
- [ ] Form submitted, and the confirmation screen saved

## If time runs short

Do these in this order and skip the rest: deploy and verify, one deposit-and-buy, video of the local app against
mainnet, X post, form. Hosting is the first thing to drop.
