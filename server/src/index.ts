import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'

import { CoinGeckoClient, CoinGeckoError } from './coingecko.ts'
import { createExitOrder, EXIT_TARGETS, executeExit, isExitTarget, JupiterError } from './jupiter.ts'
import { sampleWallet } from './sample.ts'
import { buildTriage } from './triage.ts'

const apiKey = process.env.COINGECKO_API_KEY
if (!apiKey) {
  console.error('COINGECKO_API_KEY is not set. Copy .env.example to .env and add your key.')
  process.exit(1)
}

const cg = new CoinGeckoClient(apiKey)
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
})
