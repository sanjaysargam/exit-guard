// Pure alert detection: compares a fresh triage snapshot with recent history for each held token.
// No I/O, so thresholds are easy to test and tune.

import type { RiskLevel } from './risk.ts'

export type AlertKind = 'liquidity_pull' | 'dev_dump' | 'price_crash' | 'risk_up' | 'test'
export type AlertSeverity = 'warning' | 'critical'

export interface Snapshot {
  mint: string
  symbol: string
  priceUsd: number | null
  liquidityUsd: number | null
  developerHoldingPct: number | null
  riskLevel: RiskLevel
  valueUsd: number | null
}

export interface HistoryPoint extends Snapshot {
  at: number
}

export interface Alert {
  id: string
  wallet: string
  mint: string
  symbol: string
  kind: AlertKind
  severity: AlertSeverity
  title: string
  body: string
  at: string
}

/** Compare against the best value seen in this window, so a slow bleed over several polls still trips. */
export const WINDOW_MS = 60 * 60 * 1000
/** One alert per wallet, token and kind per cooldown. */
export const COOLDOWN_MS = 60 * 60 * 1000
/** Ignore dust: alerts on a $2 position are noise. */
export const MIN_VALUE_USD = 5

export const THRESHOLDS = {
  liquidityDropPct: 30,
  liquidityDropCriticalPct: 60,
  priceDropPct: 25,
  priceDropCriticalPct: 50,
  /** Developer holding must fall by at least this many percentage points... */
  devDropPoints: 1,
  /** ...and by at least this share of what they held. */
  devDropRelativePct: 25,
} as const

const RISK_RANK: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2, critical: 3 }

function maxOf(points: HistoryPoint[], pick: (p: HistoryPoint) => number | null): number | null {
  let best: number | null = null
  for (const p of points) {
    const v = pick(p)
    if (v !== null && (best === null || v > best)) best = v
  }
  return best
}

function dropPct(from: number | null, to: number | null): number | null {
  if (from === null || to === null || from <= 0) return null
  return ((from - to) / from) * 100
}

function fmtUsd(v: number): string {
  return v >= 1000 ? `$${(v / 1000).toFixed(v >= 100_000 ? 0 : 1)}k` : `$${v.toFixed(0)}`
}

/**
 * Alerts for one token, given its history within WINDOW_MS (oldest first, not including `now`).
 * Returns at most one alert per kind.
 */
export function detectTokenAlerts(
  wallet: string,
  history: HistoryPoint[],
  current: Snapshot,
  nowMs: number,
): Alert[] {
  if (history.length === 0) return []
  if (current.valueUsd !== null && current.valueUsd < MIN_VALUE_USD) return []

  const at = new Date(nowMs).toISOString()
  const make = (kind: AlertKind, severity: AlertSeverity, title: string, body: string): Alert => ({
    at,
    body,
    id: `${wallet}:${current.mint}:${kind}:${nowMs}`,
    kind,
    mint: current.mint,
    severity,
    symbol: current.symbol,
    title,
    wallet,
  })
  const alerts: Alert[] = []
  const sym = current.symbol

  const peakLiq = maxOf(history, (p) => p.liquidityUsd)
  const liqDrop = dropPct(peakLiq, current.liquidityUsd)
  if (liqDrop !== null && peakLiq !== null && current.liquidityUsd !== null && liqDrop >= THRESHOLDS.liquidityDropPct) {
    alerts.push(
      make(
        'liquidity_pull',
        liqDrop >= THRESHOLDS.liquidityDropCriticalPct ? 'critical' : 'warning',
        `${sym}: liquidity pulled ${liqDrop.toFixed(0)}%`,
        `Pool reserves fell from ${fmtUsd(peakLiq)} to ${fmtUsd(current.liquidityUsd)} in the last hour. Exiting gets harder as liquidity drains.`,
      ),
    )
  }

  const peakDev = maxOf(history, (p) => p.developerHoldingPct)
  const dev = current.developerHoldingPct
  if (peakDev !== null && dev !== null) {
    const points = peakDev - dev
    if (points >= THRESHOLDS.devDropPoints && (points / peakDev) * 100 >= THRESHOLDS.devDropRelativePct) {
      alerts.push(
        make(
          'dev_dump',
          dev < 0.5 ? 'critical' : 'warning',
          `${sym}: developer is selling`,
          `The developer wallet went from ${peakDev.toFixed(1)}% to ${dev.toFixed(1)}% of supply in the last hour.`,
        ),
      )
    }
  }

  const peakPrice = maxOf(history, (p) => p.priceUsd)
  const priceDrop = dropPct(peakPrice, current.priceUsd)
  if (priceDrop !== null && priceDrop >= THRESHOLDS.priceDropPct) {
    alerts.push(
      make(
        'price_crash',
        priceDrop >= THRESHOLDS.priceDropCriticalPct ? 'critical' : 'warning',
        `${sym}: down ${priceDrop.toFixed(0)}% in the last hour`,
        `Price is falling fast. Check liquidity and the developer wallet before it gets worse.`,
      ),
    )
  }

  const last = history[history.length - 1]
  if (last && RISK_RANK[current.riskLevel] > RISK_RANK[last.riskLevel] && RISK_RANK[current.riskLevel] >= RISK_RANK.high) {
    alerts.push(
      make(
        'risk_up',
        current.riskLevel === 'critical' ? 'critical' : 'warning',
        `${sym}: risk raised to ${current.riskLevel}`,
        `Exit Guard's risk score went from ${last.riskLevel} to ${current.riskLevel}. Open the app to see why.`,
      ),
    )
  }

  return alerts
}

/** Drops alerts whose wallet, token and kind fired within COOLDOWN_MS. Mutates `lastFired`. */
export function applyCooldown(alerts: Alert[], lastFired: Map<string, number>, nowMs: number): Alert[] {
  return alerts.filter((a) => {
    const key = `${a.wallet}:${a.mint}:${a.kind}`
    const prev = lastFired.get(key)
    if (prev !== undefined && nowMs - prev < COOLDOWN_MS) return false
    lastFired.set(key, nowMs)
    return true
  })
}

/** Keeps only points inside WINDOW_MS, oldest first. */
export function pruneHistory(points: HistoryPoint[], nowMs: number): HistoryPoint[] {
  return points.filter((p) => nowMs - p.at <= WINDOW_MS)
}
