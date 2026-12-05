// Jupiter Swap API v2 (order -> sign -> execute). Docs: developers.jup.ag/docs/swap/order-and-execute
// Mainnet only. Keyless works (0.5 rps on /order); set JUPITER_API_KEY for higher limits.

const BASE_URL = 'https://api.jup.ag/swap/v2'

/** Tokens the app lets you exit into. Anything else is rejected before it reaches Jupiter. */
export const EXIT_TARGETS = {
  SKR: { decimals: 6, mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3' },
  SOL: { decimals: 9, mint: 'So11111111111111111111111111111111111111112' },
  USDC: { decimals: 6, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
} as const

export type ExitTarget = keyof typeof EXIT_TARGETS

export function isExitTarget(value: string): value is ExitTarget {
  return Object.hasOwn(EXIT_TARGETS, value)
}

export interface ExitOrder {
  requestId: string | null
  /** Base64 unsigned versioned transaction for the taker to sign; empty when it could not be built. */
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

export class JupiterError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' }
  if (process.env.JUPITER_API_KEY) h['x-api-key'] = process.env.JUPITER_API_KEY
  return h
}

async function readJson(res: Response, path: string): Promise<Record<string, unknown>> {
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null
  if (!res.ok || !body) {
    const message = typeof body?.error === 'string' ? body.error : `HTTP ${res.status}`
    throw new JupiterError(res.status, `Jupiter ${path}: ${message}`)
  }
  return body
}

const str = (v: unknown) => (typeof v === 'string' ? v : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export async function createExitOrder(params: {
  inputMint: string
  target: ExitTarget
  amount: string
  taker: string
}): Promise<ExitOrder> {
  const url = new URL(`${BASE_URL}/order`)
  url.searchParams.set('inputMint', params.inputMint)
  url.searchParams.set('outputMint', EXIT_TARGETS[params.target].mint)
  url.searchParams.set('amount', params.amount)
  url.searchParams.set('taker', params.taker)
  const b = await readJson(await fetch(url, { headers: headers() }), '/order')
  return {
    errorCode: num(b.errorCode),
    errorMessage: str(b.errorMessage) ?? str(b.error),
    inAmount: str(b.inAmount),
    inUsdValue: num(b.inUsdValue),
    outAmount: str(b.outAmount),
    outUsdValue: num(b.outUsdValue),
    priceImpact: num(b.priceImpact),
    requestId: str(b.requestId),
    router: str(b.router),
    slippageBps: num(b.slippageBps),
    transaction: str(b.transaction),
  }
}

export async function executeExit(signedTransaction: string, requestId: string): Promise<ExitResult> {
  const res = await fetch(`${BASE_URL}/execute`, {
    body: JSON.stringify({ requestId, signedTransaction }),
    headers: headers(),
    method: 'POST',
  })
  const b = await readJson(res, '/execute')
  return {
    code: num(b.code),
    error: str(b.error),
    signature: str(b.signature),
    status: b.status === 'Success' ? 'Success' : 'Failed',
    totalOutputAmount: str(b.totalOutputAmount),
  }
}
