// Client for the Exit Guard backend. The app never talks to CoinGecko directly,
// so no API key ships in the APK.

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export interface TriageToken {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  balance: number | null
  /** Smallest-unit balance, the swap amount for a 100% exit. */
  balanceRaw: string
  decimals: number
  priceUsd: number | null
  valueUsd: number | null
  priceChange24hPct: number | null
  liquidityUsd: number | null
  developerHoldingPct: number | null
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number | null
  risk: { score: number; level: RiskLevel; reasons: string[] }
}

export interface Triage {
  wallet: string
  totalValueUsd: number | null
  totalRealizedPnlUsd: number | null
  totalUnrealizedPnlUsd: number | null
  tokens: TriageToken[]
  generatedAt: string
  attribution: string[]
}

// Defaults to the hosted backend (Render), so any build works out of the box.
// For local development set EXPO_PUBLIC_API_URL in app/.env, e.g. http://10.0.2.2:8787 on the
// Android emulator (the host machine) or your machine's LAN IP on a real device.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://exit-guard-api.onrender.com'

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, init)
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? `Exit Guard API error ${res.status}`)
  }
  return (await res.json()) as T
}

export function fetchTriage(wallet: string): Promise<Triage> {
  return getJson<Triage>(`/wallet/${wallet}/triage`)
}

/** A live wallet with real holdings, picked by the backend from recent Pump.fun traders. */
export async function fetchSampleWallet(): Promise<string> {
  return (await getJson<{ wallet: string }>('/sample-wallet')).wallet
}

/** Tokens you can exit into. Decimals are used to display the quoted amount. */
export const EXIT_TARGETS = {
  USDC: { decimals: 6, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  SOL: { decimals: 9, mint: 'So11111111111111111111111111111111111111112' },
  SKR: { decimals: 6, mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3' },
} as const

export type ExitTarget = keyof typeof EXIT_TARGETS

export interface ExitOrder {
  target: ExitTarget
  requestId: string | null
  /** Base64 unsigned transaction for the wallet to sign; null or empty when Jupiter could not build one. */
  transaction: string | null
  inAmount: string | null
  outAmount: string | null
  inUsdValue: number | null
  outUsdValue: number | null
  /** Percentage points, e.g. -1.5 means -1.5%. */
  priceImpact: number | null
  slippageBps: number | null
  router: string | null
  errorCode: number | null
  errorMessage: string | null
}

export interface ExitResult {
  status: 'Success' | 'Failed'
  signature: string | null
  code: number | null
  error: string | null
  totalOutputAmount: string | null
}

/** Jupiter swap order from a held token into an exit target, built by the backend. */
export function fetchExitOrder(params: {
  inputMint: string
  amount: string
  taker: string
  target: ExitTarget
}): Promise<ExitOrder> {
  const query = new URLSearchParams(params).toString()
  return getJson<ExitOrder>(`/swap/order?${query}`)
}

/** Submits the wallet-signed order through the backend to Jupiter, which lands it on-chain. */
export function executeExit(signedTransaction: string, requestId: string): Promise<ExitResult> {
  return getJson<ExitResult>('/swap/execute', {
    body: JSON.stringify({ requestId, signedTransaction }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
}

export type AlertKind = 'liquidity_pull' | 'dev_dump' | 'price_crash' | 'risk_up' | 'test'

export interface GuardAlert {
  id: string
  wallet: string
  mint: string
  symbol: string
  kind: AlertKind
  severity: 'warning' | 'critical'
  title: string
  body: string
  at: string
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return getJson<T>(path, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
}

/** Starts backend watching for a wallet. Without a push token alerts only reach the in-app feed. */
export function subscribeAlerts(wallet: string, pushToken: string | null): Promise<{ ok: true; push: boolean }> {
  return postJson('/alerts/subscribe', { pushToken, wallet })
}

export function unsubscribeAlerts(wallet: string, pushToken: string | null): Promise<{ ok: true }> {
  return postJson('/alerts/unsubscribe', { pushToken, wallet })
}

export function fetchAlerts(wallet: string): Promise<{ alerts: GuardAlert[]; watching: boolean }> {
  return getJson(`/alerts/${wallet}`)
}
