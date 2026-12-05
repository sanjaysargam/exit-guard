# Exit Guard

Rug, dev-dump and liquidity-pull alerts for the tokens you **already hold**, with a one-tap exit, built for the Solana Seeker phone.

Built for the Superteam × CoinGecko **Long Tail** hackathon, *Seeker Mobile Apps with CoinGecko Data* track.

> Status: wallet triage, risk scoring, watch mode and the one-tap exit swap work. Push alerts come next (see Roadmap).

## Why

Most Solana memecoins rug or die. Price alerts fire after the crash. Exit Guard watches the on-chain signals that come *before* the crash on the tokens in your wallet, and gets you out in one tap.

## Layout

```
exit-guard/
  app/      Expo + React Native app (from the official Solana Mobile expo-kit-wallet template)
  server/   Node + Hono backend: CoinGecko proxy, risk scoring and Jupiter swap proxy (keeps API keys out of the APK)
```

## Setup

### Backend

```bash
cd server
cp .env.example .env        # add your CoinGecko Pro (Analyst) API key
npm install
npm run dev                 # http://localhost:8787
npm test                    # risk scoring tests
```

Try it: `curl http://localhost:8787/wallet/<solana-address>/triage`

Optional: set `JUPITER_API_KEY` in `.env` for higher Jupiter rate limits (keyless is 0.5 req/s on quotes).

### App

Requires the Android SDK and a device or emulator. Use a development build; Expo Go is not supported.

```bash
cd app
cp .env.example .env        # set EXPO_PUBLIC_API_URL (emulator default: http://10.0.2.2:8787)
npm install
npm run android
```

For wallet testing on an emulator, install the Mock MWA Wallet: `npx solana-mobile@latest device install fakewallet`.

## How the CoinGecko API is used

All calls go through `server/` and use the Pro API (`x-cg-pro-api-key`). The app never sees the key.

| Endpoint | Used for |
|---|---|
| `GET /onchain/wallets/{address}/balances?networks=solana` | Holdings, USD value, 24h change, pool reserve (liquidity) |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Realized and unrealized PnL per token |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Honeypot flag, mint and freeze authority, GT score, top-10 holder %, developer holding % |
| `GET /onchain/networks/solana/pools/{pool}/liquidity_events?kind=remove` | Liquidity pulls (PumpSwap and Meteora DAMM v2 pools) |

Risk scoring lives in [`server/src/risk.ts`](server/src/risk.ts). Every screen that shows this data carries the attribution *"Data provided by CoinGecko · On-chain data provided by GeckoTerminal"*.

## How Solana Mobile is used

- Scaffolded with `npx solana-mobile@latest create` (template `expo-kit-wallet`).
- Wallet connect and signing through Mobile Wallet Adapter (`@wallet-ui/react-native-kit`).
- **One-tap exit:** on any token in your connected wallet, tap *Exit position*, pick USDC, SOL or SKR and 50% or 100%. The backend gets a Jupiter Swap API v2 order (`/swap/order`), the app has the wallet sign it over MWA, and the backend submits it with Jupiter `/execute` (`/swap/execute`). The app shows the quote, price impact and slippage first, warns above 5% impact, and links the confirmed transaction on Solscan. Swaps are mainnet only, so the app cluster must be set to Mainnet to sign; the quote shows on any cluster. Exit is hidden in watch mode, since you can't sign for someone else's wallet.
- Seeker Genesis Token check (`@solana-mobile/skr-genesis-token`), planned for unlocking the higher alert tier.

## Roadmap

- [x] Wallet triage: holdings × PnL × risk score
- [x] Watch any wallet (read-only), plus "Try a live wallet": the backend's `/sample-wallet` picks a recent Pump.fun trader so a fresh install never shows an empty screen
- [ ] Backend watcher: liquidity removals and the OnchainPoolStats WebSocket for held pools
- [ ] Push alerts (expo-notifications + FCM)
- [x] One-tap exit: Jupiter Swap V2 order → sign with MWA → execute (USDC / SOL / SKR, 50% / 100%)
- [ ] Seeker Connect one-tap connect
- [ ] SGT-verified Pro tier
- [ ] Release APK + dApp Store submission

## Screenshots

_TODO: 2–4 screenshots or GIFs._
