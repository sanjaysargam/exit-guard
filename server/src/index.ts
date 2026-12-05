import { join } from 'node:path'

import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'

import type { Alert } from './alerts.ts'
import { CoinGeckoClient, CoinGeckoError } from './coingecko.ts'
import { createExitOrder, EXIT_TARGETS, executeExit, isExitTarget, JupiterError } from './jupiter.ts'
import { EXPO_PUSH_TOKEN } from './push.ts'
import { sampleWallet } from './sample.ts'
import { AlertStore } from './store.ts'
import { buildTriage } from './triage.ts'
import { DEFAULT_INTERVAL_MS, Watcher } from './watcher.ts'

const apiKey = process.env.COINGECKO_API_KEY
if (!apiKey) {
  console.error('COINGECKO_API_KEY is not set. Copy .env.example to .env and add your key.')
  process.exit(1)
}

const cg = new CoinGeckoClient(apiKey)
// On Railway, keep subscriptions on the attached volume so they survive redeploys.
const storePath =
  process.env.ALERTS_STORE_PATH ??
  (process.env.RAILWAY_VOLUME_MOUNT_PATH ? join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'alerts.json') : 'data/alerts.json')
const store = new AlertStore(storePath)
const watcher = new Watcher(cg, store, Number(process.env.WATCH_INTERVAL_MS) || DEFAULT_INTERVAL_MS)
const app = new Hono()

// Base58, 32–44 chars: rejects junk before it costs API credits.
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

app.use('*', cors())

app.get('/health', (c) => c.json({ ok: true }))

app.get('/wallet/:address/triage', async (c) => {
  const address = c.req.param('address')
  if (!SOLANA_ADDRESS.test(address)) return c.json({ error: 'Invalid Solana address' }, 400)
  return c.json(await buildTriage(cg, address))
})

// A live wallet with real holdings, for demos and first-run (Fake Wallet starts empty).
app.get('/sample-wallet', async (c) => {
  const triage = await sampleWallet(cg)
  if (!triage) return c.json({ error: 'No sample wallet found right now, try again shortly' }, 503)
  return c.json({ wallet: triage.wallet })
})

// One-tap exit: build a Jupiter swap from a held token into USDC / SOL / SKR for the taker to sign.
app.get('/swap/order', async (c) => {
  const { amount, inputMint, taker, target = 'USDC' } = c.req.query()
  if (!inputMint || !SOLANA_ADDRESS.test(inputMint)) return c.json({ error: 'Invalid inputMint' }, 400)
  if (!taker || !SOLANA_ADDRESS.test(taker)) return c.json({ error: 'Invalid taker' }, 400)
  if (!amount || !/^[1-9][0-9]*$/.test(amount)) return c.json({ error: 'amount must be a positive integer (raw units)' }, 400)
  if (!isExitTarget(target)) return c.json({ error: 'target must be USDC, SOL or SKR' }, 400)
  if (EXIT_TARGETS[target].mint === inputMint) return c.json({ error: 'Already holding the exit token' }, 400)
  return c.json({ ...(await createExitOrder({ amount, inputMint, taker, target })), target })
})

app.post('/swap/execute', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { signedTransaction?: unknown; requestId?: unknown } | null
  if (typeof body?.signedTransaction !== 'string' || typeof body.requestId !== 'string') {
    return c.json({ error: 'signedTransaction and requestId are required' }, 400)
  }
  return c.json(await executeExit(body.signedTransaction, body.requestId))
})

// Push alerts. pushToken is optional: without one the wallet is still watched and alerts
// land in the in-app feed (useful before Firebase/FCM is set up).
function readSubscription(body: { wallet?: unknown; pushToken?: unknown } | null) {
  const wallet = typeof body?.wallet === 'string' ? body.wallet : ''
  const pushToken = typeof body?.pushToken === 'string' && body.pushToken ? body.pushToken : null
  if (!SOLANA_ADDRESS.test(wallet)) return { error: 'Invalid wallet' } as const
  if (pushToken !== null && !EXPO_PUSH_TOKEN.test(pushToken)) return { error: 'Invalid Expo push token' } as const
  return { pushToken, wallet } as const
}

app.post('/alerts/subscribe', async (c) => {
  const sub = readSubscription(await c.req.json().catch(() => null))
  if ('error' in sub) return c.json({ error: sub.error }, 400)
  const isNew = !store.isWatched(sub.wallet)
  store.subscribe(sub.wallet, sub.pushToken)
  if (isNew) void watcher.prime(sub.wallet)
  return c.json({ ok: true, push: sub.pushToken !== null })
})

app.post('/alerts/unsubscribe', async (c) => {
  const sub = readSubscription(await c.req.json().catch(() => null))
  if ('error' in sub) return c.json({ error: sub.error }, 400)
  store.unsubscribe(sub.wallet, sub.pushToken)
  return c.json({ ok: true })
})

app.get('/alerts/:wallet', (c) => {
  const wallet = c.req.param('wallet')
  if (!SOLANA_ADDRESS.test(wallet)) return c.json({ error: 'Invalid wallet' }, 400)
  return c.json({ alerts: store.alertsFor(wallet), watching: store.isWatched(wallet) })
})

// Demo helper: fires a sample alert for a watched wallet's top holding. Off unless ENABLE_TEST_ALERTS=1.
app.post('/alerts/:wallet/test', async (c) => {
  if (process.env.ENABLE_TEST_ALERTS !== '1') return c.json({ error: 'Test alerts are disabled' }, 403)
  const wallet = c.req.param('wallet')
  if (!SOLANA_ADDRESS.test(wallet) || !store.isWatched(wallet)) return c.json({ error: 'Wallet is not watched' }, 400)
  const top = (await buildTriage(cg, wallet)).tokens[0]
  const now = new Date()
  const alert: Alert = {
    at: now.toISOString(),
    body: 'Test alert: this is what a liquidity pull warning looks like. No action needed.',
    id: `${wallet}:${top?.mint ?? 'none'}:test:${now.getTime()}`,
    kind: 'test',
    mint: top?.mint ?? '',
    severity: 'critical',
    symbol: top?.symbol ?? 'TEST',
    title: `${top?.symbol ?? 'TEST'}: liquidity pulled 72% (test)`,
    wallet,
  }
  await watcher.deliver(wallet, [alert])
  return c.json({ alert, pushed: store.pushTokensFor(wallet).length })
})

app.get('/pool/:pool/liquidity-removals', async (c) => {
  const pool = c.req.param('pool')
  if (!SOLANA_ADDRESS.test(pool)) return c.json({ error: 'Invalid pool address' }, 400)
  return c.json({ events: await cg.liquidityRemovals(pool), attribution: 'On-chain data provided by GeckoTerminal' })
})

app.onError((err, c) => {
  if (err instanceof CoinGeckoError) {
    console.error(err.message)
    return c.json({ error: 'Upstream data error', status: err.status }, 502)
  }
  if (err instanceof JupiterError) {
    console.error(err.message)
    return c.json({ error: err.message }, err.status === 429 ? 429 : 502)
  }
  console.error(err)
  return c.json({ error: 'Internal error' }, 500)
})

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, () => {
  console.log(`Exit Guard API listening on http://localhost:${port}`)
  console.log(`Alert store: ${storePath}`)
  if (process.env.DISABLE_WATCHER !== '1') {
    watcher.start()
    startKeepAwake()
  }
})

// Render's free tier sleeps after 15 minutes without inbound requests, which would stop the
// watcher. While any wallet is subscribed, call our own public URL so the service stays awake.
// RENDER_EXTERNAL_URL is set by Render; KEEP_AWAKE_URL overrides it for other hosts.
function startKeepAwake() {
  const base = process.env.KEEP_AWAKE_URL ?? process.env.RENDER_EXTERNAL_URL
  if (!base) return
  const url = `${base.replace(/\/$/, '')}/health`
  setInterval(
    () => {
      if (store.watchedWallets().length === 0) return
      fetch(url).catch((e: Error) => console.error(`Keep-awake ping failed: ${e.message}`))
    },
    10 * 60 * 1000,
  )
  console.log(`Keep-awake: pinging ${url} every 10 min while wallets are watched`)
}
