# Next steps: launching the testnet demo

**Hard deadline: 12 December 2026, 11:59 PM UTC.** Aim to submit by **20:00 UTC**.

The contest rules (section 5) allow a Base testnet and say testnet submissions are not judged less favourably:
<https://www.base.org/stocksmaxxing/rules>. Check the current text yourself before submitting.

No real money is needed. Everything that signs a transaction or publishes under your name is yours to do.

## 1. Get what you need

- [ ] MetaMask or Rabby (not a smart wallet), with Base Sepolia added. The app offers to switch.
- [ ] Free Base Sepolia ETH from a faucet listed in Base's docs (search "network faucets"). Setup costs about
      0.00005 ETH at current gas.
- [ ] Optional: a Builder Code in `web/.env.local` (`NEXT_PUBLIC_BUILDER_CODE`).
- [ ] Choose your track (see [the submission kit](SUBMISSION.md#track)).

## 2. Create the demo (one transaction)

```powershell
cd web
```

```powershell
npm run dev
```

In the browser with your wallet, open <http://localhost:3000/demo>, connect, and press **Create the demo**. Save the
JSON it shows as `web/deployment.json`.

- [ ] `web/deployment.json` saved, committed and pushed

## 3. Verify the source on Basescan (optional, adds credibility)

From `contracts`:

```powershell
New-Item -ItemType Directory -Force out\verify
```

```powershell
forge verify-contract --show-standard-json-input 0x0000000000000000000000000000000000000000 src/FeeToStockTreasury.sol:FeeToStockTreasury | Out-File -Encoding ascii out\verify\FeeToStockTreasury.standard.json
```

At <https://sepolia.basescan.org/verifyContract>, enter the treasury address, choose **Solidity
(Standard-Json-Input)**, compiler **0.8.28**, licence **MIT**, and upload the file. Repeat for
`src/FeeRouter.sol:FeeRouter` with the router address.

## 4. Make activity for the video

- [ ] Deposit page: **Deposit and buy** 3 dUSDC.
- [ ] Deposit page: **Pay through router** 20 dUSDC (1 reaches the treasury).
- [ ] Dashboard: press **Buy**.
- [ ] Deposit page: **Deposit only** 2 dUSDC, so something is waiting.
- [ ] The dashboard (`/treasury`) says **Books balance**.

If a button shows "Something went wrong", reload, reconnect and try again.

## 5. Host the app

- [ ] Import the repository into Vercel with **Root Directory** set to `web`.
- [ ] Add `NEXT_PUBLIC_BUILDER_CODE` if you have one. The Sepolia RPC has a working default.
- [ ] Open the live URL and check the dashboard.

## 6. Record, post, submit

Follow the [submission kit](SUBMISSION.md).

- [ ] Video recorded and public
- [ ] Posted on X, tagging @buildonbase
- [ ] Form submitted

## If time runs short

Create the demo, make one deposit and buy, record the local app, post, submit. Hosting and verification can go.

## Moving to mainnet later

Set `chainId` to `8453` and `demo` to `null` in `web/deployment.json`, then deploy from the **Create** page or with
`contracts/script/Deploy.s.sol`. Real tokenized stocks have eligibility limits; they are not offered to US persons.
