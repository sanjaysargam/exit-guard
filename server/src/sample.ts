// Finds a "sample" wallet for demos: a recent Pump.fun AMM trader that holds tokens worth scoring.
// Picked live from public on-chain activity, so no individual's address is hardcoded in the app.

import type { CoinGeckoClient } from './coingecko.ts'
import { buildTriage, type Triage } from './triage.ts'

const RPC_URL = process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com'
const PUMP_AMM_PROGRAM = 'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA'
const MAX_CANDIDATES = 6 // each candidate costs a triage's worth of CoinGecko credits
const CACHE_MS = 15 * 60 * 1000

let cached: { at: number; triage: Triage } | null = null
let inFlight: Promise<Triage | null> | null = null

async function rpc<T>(method: string, params: unknown[]): Promise<T | null> {
  const res = await fetch(RPC_URL, {
    body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  if (!res.ok) return null
  const body = (await res.json()) as { result?: T }
  return body.result ?? null
}

async function recentTraders(): Promise<string[]> {
  const sigs = await rpc<{ signature: string; err: unknown }[]>('getSignaturesForAddress', [
    PUMP_AMM_PROGRAM,
    { limit: 20 },
  ])
  const traders: string[] = []
  for (const sig of sigs ?? []) {
    if (sig.err || traders.length >= MAX_CANDIDATES) continue
    const tx = await rpc<{ transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } } }>(
      'getTransaction',
      [sig.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }],
    )
    const signer = tx?.transaction.message.accountKeys.find((k) => k.signer)?.pubkey
    if (signer && !traders.includes(signer)) traders.push(signer)
  }
  return traders
}

async function findSample(cg: CoinGeckoClient): Promise<Triage | null> {
  let fallback: Triage | null = null
  for (const wallet of await recentTraders()) {
    const triage = await buildTriage(cg, wallet).catch(() => null)
    if (!triage || triage.tokens.length === 0) continue
    // Prefer a wallet that actually shows something worth warning about.
    if (triage.tokens.some((t) => t.risk.level === 'critical' || t.risk.level === 'high')) return triage
    fallback ??= triage
  }
  return fallback
}

export async function sampleWallet(cg: CoinGeckoClient): Promise<Triage | null> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.triage
  inFlight ??= findSample(cg).finally(() => {
    inFlight = null
  })
  const triage = await inFlight
  if (triage) cached = { at: Date.now(), triage }
  return triage
}
