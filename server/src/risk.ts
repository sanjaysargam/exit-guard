// Pure risk scoring for a held token. No I/O, so it is easy to test and tune.

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export interface RiskInput {
  isHoneypot: boolean | string | null
  mintAuthority: string | null
  freezeAuthority: string | null
  gtScore: number | null
  top10HolderPct: number | null
  developerHoldingPct: number | null
  liquidityUsd: number | null
  priceChange24hPct: number | null
}

export interface RiskResult {
  score: number
  level: RiskLevel
  reasons: string[]
}

/** CoinGecko reports a revoked authority as null or the string "no". */
export function hasAuthority(value: string | null): boolean {
  if (value === null) return false
  const v = value.trim().toLowerCase()
  return v !== '' && v !== 'no' && v !== 'none' && v !== 'null'
}

export function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const n = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(n) ? n : null
}

export function levelFor(score: number): RiskLevel {
  if (score >= 60) return 'critical'
  if (score >= 35) return 'high'
  if (score >= 15) return 'medium'
  return 'low'
}

export function scoreRisk(input: RiskInput): RiskResult {
  let score = 0
  const reasons: string[] = []
  const add = (points: number, reason: string) => {
    score += points
    reasons.push(reason)
  }

  if (input.isHoneypot === true) add(60, 'Flagged as a honeypot: you may not be able to sell')
  if (hasAuthority(input.freezeAuthority)) add(30, 'Freeze authority is active: the issuer can freeze your tokens')
  if (hasAuthority(input.mintAuthority)) add(20, 'Mint authority is active: supply can be inflated')

  if (input.gtScore !== null) {
    if (input.gtScore < 30) add(20, `Very low GeckoTerminal score (${input.gtScore.toFixed(0)})`)
    else if (input.gtScore < 50) add(10, `Low GeckoTerminal score (${input.gtScore.toFixed(0)})`)
  }

  if (input.top10HolderPct !== null) {
    if (input.top10HolderPct > 50) add(15, `Top 10 holders own ${input.top10HolderPct.toFixed(0)}% of supply`)
    else if (input.top10HolderPct > 30) add(8, `Top 10 holders own ${input.top10HolderPct.toFixed(0)}% of supply`)
  }

  if (input.developerHoldingPct !== null && input.developerHoldingPct > 10) {
    add(15, `Developer still holds ${input.developerHoldingPct.toFixed(0)}% of supply`)
  }

  if (input.liquidityUsd !== null) {
    if (input.liquidityUsd < 10_000) add(15, `Thin liquidity ($${Math.round(input.liquidityUsd).toLocaleString('en-US')})`)
    else if (input.liquidityUsd < 50_000) add(5, `Limited liquidity ($${Math.round(input.liquidityUsd).toLocaleString('en-US')})`)
  }

  if (input.priceChange24hPct !== null && input.priceChange24hPct < -50) {
    add(15, `Down ${Math.abs(input.priceChange24hPct).toFixed(0)}% in 24h`)
  }

  return { score, level: levelFor(score), reasons }
}
