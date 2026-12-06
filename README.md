# RugRadar

<p align="center"><img src="store/banner-1200x600.png" alt="RugRadar: see the rug coming" width="720"></p>

Rug, dev-dump and liquidity-pull alerts for the tokens you **already hold**, with a one-tap exit, built for the Solana Seeker phone.

Built for the Superteam × CoinGecko **Long Tail** hackathon, *Seeker Mobile Apps with CoinGecko Data* track.

> Status: wallet triage, risk scoring, watch mode, rug alerts and the one-tap exit swap work, tested on a real Android phone with Phantom (see Roadmap). Release APK: version 1.0.0.

## Screenshots

From the release build on a real Android phone (dark theme). All screens are in [`store/screenshots/`](store/screenshots).

<table>
  <tr>
    <td align="center" width="25%"><img src="store/screenshots/00-connect.png" alt="Connect" width="200"><br><sub>Connect</sub></td>
    <td align="center" width="25%"><img src="store/screenshots/11-watch-triage.png" alt="Wallet triage" width="200"><br><sub>Wallet triage</sub></td>
    <td align="center" width="25%"><img src="store/screenshots/12-watch-token-card.png" alt="Risk score and reasons" width="200"><br><sub>Risk score and reasons</sub></td>
    <td align="center" width="25%"><img src="store/screenshots/13-push-alert.png" alt="Push alert, app closed" width="200"><br><sub>Push alert, app closed</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><img src="store/screenshots/01-guard-connected.png" alt="Your wallet with alerts on" width="200"><br><sub>Your wallet with alerts on</sub></td>
    <td align="center" width="25%"><img src="store/screenshots/09-watch-form.png" alt="Watch any wallet" width="200"><br><sub>Watch any wallet</sub></td>
    <td align="center" width="25%"><img src="store/screenshots/03-wallet.png" alt="Wallet" width="200"><br><sub>Wallet</sub></td>
    <td align="center" width="25%"><img src="store/screenshots/07-settings.png" alt="Settings" width="200"><br><sub>Settings</sub></td>
  </tr>
</table>

## Why

Most Solana memecoins rug or die. Price alerts fire after the crash. RugRadar watches the on-chain signals that come *before* the crash on the tokens in your wallet, and gets you out in one tap.

## Layout

```
exit-guard/
  app/      Expo + React Native app (from the official Solana Mobile expo-kit-wallet template)
  server/   Node + Hono backend: CoinGecko proxy, risk scoring, alert watcher and Jupiter swap proxy (keeps API keys out of the APK)
  store/    dApp Store listing copy, icon, banner and screenshots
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

### Deploy the backend (Render, free plan)

The backend is one long-running Node process: the alert watcher polls on its own timer. It runs on Render's free web service (no card; 750 instance hours a month covers one service all month) using the [`render.yaml`](render.yaml) Blueprint:

1. Push this repo to GitHub.
2. In Render: **New → Blueprint**, pick the repo. Render reads `render.yaml` (root `server/`, `npm ci`, `npm start`, health check `/health`).
3. Enter `COINGECKO_API_KEY` when asked. Optional variables are listed in `server/.env.example` (`JUPITER_API_KEY`, `WATCH_INTERVAL_MS`, `ENABLE_TEST_ALERTS`, ...).
4. Set `EXPO_PUBLIC_API_URL=https://<service>.onrender.com` in `app/.env` and rebuild the app.

How the free tier's limits are handled:

- **Sleep:** free services sleep after 15 minutes without inbound requests, which would stop the watcher. While any wallet is subscribed, the server requests its own public `/health` every 10 minutes (`RENDER_EXTERNAL_URL`, set by Render), so it stays awake only when there is something to watch. A request to a sleeping service takes up to about a minute while it starts.
- **No persistent disk:** alert subscriptions and the feed live in a JSON file that is lost on redeploy or restart. The app re-registers its subscription whenever the backend reports it is not watching the wallet, so alerts recover on the next feed poll. The watcher's one-hour history rebuilds over the following checks.

### App

Requires the Android SDK and a device or emulator. Use a development build; Expo Go is not supported.

```bash
cd app
cp .env.example .env        # optional: EXPO_PUBLIC_API_URL for a local backend (emulator: http://10.0.2.2:8787); default is the hosted one
npm install
npm run android
```

For wallet testing on an emulator, install the Mock MWA Wallet: `npx solana-mobile@latest device install fakewallet`.

### Push alerts (optional setup)

Alerts work without any setup: turn them on and new alerts show in the app's feed, and as notifications while the app is open. For push to a closed app, Android needs Firebase Cloud Messaging through the Expo Push Service:

1. `npx eas-cli login`, then `npx eas-cli init` in `app/`. This creates the EAS project and writes its id to `app.json` (`expo.extra.eas.projectId`). To use a different project without editing `app.json`, set `EAS_PROJECT_ID` in `app/.env`.
2. Create a Firebase project, add an Android app with package `fun.exitguard.app`, and save its `google-services.json` in `app/` (git-ignored).
3. In Firebase → Project settings → Service accounts, generate a private key (keep it out of the repo), then upload it: `npx eas-cli credentials -p android` → Google Service Account → FCM V1 → upload.
4. Regenerate the native project and rebuild: `npx expo prebuild -p android`, then `npm run android`. A plain `run:android` reuses the existing `android/` folder and misses `google-services.json`.
5. In the app, turn Rug alerts on. The card should say push alerts arrive even when the app is closed.

On an emulator, use a Google Play system image: FCM needs Google Play services. Android also drops pushes for an app that was force-stopped, until it is opened again.

Demo helper: start the backend with `ENABLE_TEST_ALERTS=1`, turn alerts on for a wallet, then `curl -X POST http://localhost:8787/alerts/<wallet>/test` to fire a sample alert.

### Release APK

The release build bundles the JS (no Metro), talks to the hosted backend (`https://exit-guard-api.onrender.com` unless `EXPO_PUBLIC_API_URL` is set), and starts on Mainnet. The config plugin `app/plugins/with-release-signing.js` signs it with your own keystore, builds only `arm64-v8a` (Seeker and modern phones) and `x86_64` (emulator), and gives Gradle enough memory for R8.

1. Create a keystore once, in `app/` (both files are git-ignored):

   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore exit-guard-release.jks -alias exit-guard -keyalg RSA -keysize 2048 -validity 10000
   ```

   Then create `app/keystore.properties`:

   ```properties
   storeFile=exit-guard-release.jks
   storePassword=...
   keyAlias=exit-guard
   keyPassword=...
   ```

   **Back up both files somewhere safe.** dApp Store updates must be signed with the same key; if it is lost, the app cannot be updated. Without `keystore.properties`, release builds fall back to the debug key.
2. Build:

   ```bash
   cd app
   npx expo prebuild -p android
   cd android && ./gradlew app:assembleRelease
   ```

   The APK is `app/android/app/build/outputs/apk/release/app-release.apk`. Check its signer with `apksigner verify --print-certs app-release.apk`. To replace a debug build on a device, uninstall that build first, because the signing keys differ.

## How the CoinGecko API is used

All calls go through `server/` and use the Pro API (`x-cg-pro-api-key`). The app never sees the key.

| Endpoint | Used for |
|---|---|
| `GET /onchain/wallets/{address}/balances?networks=solana` | Holdings, USD value, 24h change, pool reserve (liquidity) |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Realized and unrealized PnL per token |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Honeypot flag, mint and freeze authority, GT score, top-10 holder %, developer holding % |
| `GET /onchain/networks/solana/pools/{pool}/liquidity_events?kind=remove` | Liquidity pulls (PumpSwap and Meteora DAMM v2 pools) |

Risk scoring lives in [`server/src/risk.ts`](server/src/risk.ts).

**Rug alerts** come from the same data. The backend watcher ([`server/src/watcher.ts`](server/src/watcher.ts)) re-runs the triage for every subscribed wallet every 5 minutes and compares each token against its last hour of history ([`server/src/alerts.ts`](server/src/alerts.ts)):

| Alert | Signal (CoinGecko field) | Fires at |
|---|---|---|
| Liquidity pulled | `total_reserve_in_usd` from wallet balances | 30% below the hour's peak (critical at 60%) |
| Developer selling | `developer_holding_percentage` from token info | down at least 1 point and 25% of the dev's holding |
| Price crash | `price_usd` from wallet balances | 25% below the hour's peak (critical at 50%) |
| Risk raised | RugRadar's risk score | crosses into high or critical |

Each wallet, token and alert type fires at most once an hour, and positions under $5 are ignored. Every screen that shows this data carries the attribution *"Data provided by CoinGecko · On-chain data provided by GeckoTerminal"*.

## How Solana Mobile is used

- Scaffolded with `npx solana-mobile@latest create` (template `expo-kit-wallet`).
- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`): on a Seeker (any certified device), the Guard screen leads with a *Connect with Seeker* button. It opens the Seeker's own wallet directly, with no wallet chooser, on mainnet, and the cached authorization signs the exit swap too. The app checks `walletAvailability()` first, so other phones see the regular connect button instead, and *Use another wallet* is always there. The SDK's own progress and error dialogs are used as is. The button is the app's own, because the SDK's native `SeekerConnectButton` (0.2.0) crashes under Fabric on React Native 0.88: its ComposeView is measured before it is attached to a window.
- Wallet connect and signing through Mobile Wallet Adapter (`@wallet-ui/react-native-kit`) on every other device.
- **One-tap exit:** on any token in your connected wallet, tap *Exit position*, pick USDC, SOL or SKR and 50% or 100%. The backend gets a Jupiter Swap API v2 order (`/swap/order`), the app has the wallet sign it (Seeker Connect or MWA), and the backend submits it with Jupiter `/execute` (`/swap/execute`). The app shows the quote, price impact and slippage first, warns above 5% impact, and links the confirmed transaction on Solscan. Swaps are mainnet only: Seeker Connect always is, and with MWA the app cluster must be set to Mainnet to sign; the quote shows on any cluster. Exit is hidden in watch mode, since you can't sign for someone else's wallet.
- Seeker Genesis Token check (`@solana-mobile/skr-genesis-token`), planned for unlocking the higher alert tier.

## Roadmap

- [x] Wallet triage: holdings × PnL × risk score
- [x] Watch any wallet (read-only), plus "Try a live wallet": the backend's `/sample-wallet` picks a recent Pump.fun trader so a fresh install never shows an empty screen
- [x] Backend watcher: liquidity pull, dev dump, price crash and risk-raised alerts from polled CoinGecko data
- [x] Push alerts (expo-notifications + Expo Push Service / FCM), with an in-app feed and local-notification fallback
- [ ] Faster detection: the OnchainPoolStats WebSocket for held pools
- [x] One-tap exit: Jupiter Swap V2 order → sign with MWA → execute (USDC / SOL / SKR, 50% / 100%)
- [x] Seeker Connect one-tap connect (needs a test on a real Seeker)
- [ ] SGT-verified Pro tier
- [x] Signed release APK (Mainnet by default, hosted backend)
- [x] dApp Store assets: icon, banner, listing copy, [privacy policy](PRIVACY.md), screenshots
- [ ] dApp Store submission

