# RugRadar privacy policy

_Last updated: December 6, 2026_

RugRadar is a read-only risk monitor for Solana wallets with a one-tap exit swap. This page
explains what the app and its backend handle, and why.

## What we never see

- **Private keys or seed phrases.** Transactions are signed by your wallet app (Seeker wallet or
  another Mobile Wallet Adapter wallet). RugRadar never has access to your keys.
- **Your name, email, phone number, contacts, location or device identifiers.** The app does not
  ask for them and has no account system.
- **Analytics or ad tracking.** The app contains no analytics, advertising or tracking SDKs.

## What the app sends to the RugRadar backend

| Data | When | Why | Kept |
| --- | --- | --- | --- |
| A public wallet address | When you open triage for a wallet | To look up its token holdings, prices and pool risk | Not stored |
| A public wallet address and an Expo push token | Only when you turn on rug alerts | To check that wallet every 5 minutes and send you a notification | Until you turn alerts off, or the push token stops working |
| Recent alerts for a watched wallet | When an alert fires | To show the alert feed in the app | The last 50 alerts per wallet, while the wallet is watched |
| Swap details (wallet address, token, amount, signed transaction) | Only when you tap Exit and approve in your wallet | To get a quote from Jupiter and submit the signed swap | Not stored |

Wallet addresses are public on the Solana blockchain. Even so, we keep them only for the purposes
above.

## Third parties

To do its job the backend calls these services. It shares only the public wallet address, token
addresses or swap details that each request needs.

- **CoinGecko / GeckoTerminal:** token prices, holdings, PnL and pool data.
- **Jupiter:** swap quotes and swap execution.
- **Solana RPC providers:** reading on-chain data and sending transactions.
- **Expo push service and Firebase Cloud Messaging:** delivering alert notifications, if you turn
  them on.
- **Render:** hosts the backend.

Each of these services has its own privacy policy.

## On your device

The app stores your settings (theme, network, watched wallet) and your wallet connection locally
on the phone. Uninstalling the app removes them.

## Your choices

- Turn rug alerts off at any time from the Guard tab. This deletes your subscription from the
  backend.
- Disconnect your wallet at any time. RugRadar does not keep a list of connected wallets.

## Children

RugRadar is not directed at children under 13 and does not knowingly collect their data.

## Changes

If this policy changes, the new version will be published at this address with a new date.

## Contact

Questions: open an issue at https://github.com/sanjaysargam/exit-guard/issues
