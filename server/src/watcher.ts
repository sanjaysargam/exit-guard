// Polls every subscribed wallet, detects rug signals against the last hour of history,
// stores the alerts for the in-app feed and pushes them to subscribed devices.

import { type Alert, applyCooldown, detectTokenAlerts, type HistoryPoint, pruneHistory, type Snapshot } from './alerts.ts'
import type { CoinGeckoClient } from './coingecko.ts'
import { sendAlertPushes } from './push.ts'
import type { AlertStore } from './store.ts'
import { buildTriage, type Triage } from './triage.ts'

/** Each poll costs about 2 CoinGecko calls per wallet, plus token info for tokens not cached in the last 5 minutes. */
export const DEFAULT_INTERVAL_MS = 5 * 60 * 1000
/** Bounds API credit use; the oldest subscriptions are watched first. */
export const MAX_WALLETS = 50

export function toSnapshots(triage: Triage): Snapshot[] {
  return triage.tokens.map((t) => ({
    developerHoldingPct: t.developerHoldingPct,
    liquidityUsd: t.liquidityUsd,
    mint: t.mint,
    priceUsd: t.priceUsd,
    riskLevel: t.risk.level,
    symbol: t.symbol,
    valueUsd: t.valueUsd,
  }))
}

export class Watcher {
  /** wallet -> mint -> recent points */
  private history = new Map<string, Map<string, HistoryPoint[]>>()
  private lastFired = new Map<string, number>()
  private timer: NodeJS.Timeout | null = null
  private running = false

  constructor(
    private cg: CoinGeckoClient,
    private store: AlertStore,
    private intervalMs = DEFAULT_INTERVAL_MS,
  ) {}

  start() {
    if (this.timer) return
    this.timer = setInterval(() => void this.tick(), this.intervalMs)
    void this.tick()
    console.log(`Alert watcher polling every ${Math.round(this.intervalMs / 1000)}s`)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  /** Records a baseline for a wallet right away, so the first real poll can already compare. */
  async prime(wallet: string, triage?: Triage) {
    try {
      this.record(wallet, triage ?? (await buildTriage(this.cg, wallet)), Date.now())
    } catch (e) {
      console.error(`Watcher prime ${wallet}: ${(e as Error).message}`)
    }
  }

  async tick() {
    if (this.running) return
    this.running = true
    try {
      for (const wallet of this.store.watchedWallets().slice(0, MAX_WALLETS)) {
        await this.checkWallet(wallet).catch((e: Error) => console.error(`Watcher ${wallet}: ${e.message}`))
      }
    } finally {
      this.running = false
    }
  }

  private record(wallet: string, triage: Triage, nowMs: number): Alert[] {
    const byMint = this.history.get(wallet) ?? new Map<string, HistoryPoint[]>()
    this.history.set(wallet, byMint)
    const alerts: Alert[] = []
    for (const snap of toSnapshots(triage)) {
      const past = pruneHistory(byMint.get(snap.mint) ?? [], nowMs)
      alerts.push(...detectTokenAlerts(wallet, past, snap, nowMs))
      past.push({ ...snap, at: nowMs })
      byMint.set(snap.mint, past)
    }
    // Forget tokens the wallet no longer holds.
    const held = new Set(triage.tokens.map((t) => t.mint))
    for (const mint of byMint.keys()) if (!held.has(mint)) byMint.delete(mint)
    return applyCooldown(alerts, this.lastFired, nowMs)
  }

  private async checkWallet(wallet: string) {
    const alerts = this.record(wallet, await buildTriage(this.cg, wallet), Date.now())
    if (alerts.length === 0) return
    console.log(`Watcher ${wallet}: ${alerts.map((a) => a.title).join(' | ')}`)
    await this.deliver(wallet, alerts)
  }

  async deliver(wallet: string, alerts: Alert[]) {
    this.store.addAlerts(alerts)
    const tokens = this.store.pushTokensFor(wallet)
    if (tokens.length === 0) return
    const dead = await sendAlertPushes(tokens, alerts).catch((e: Error) => {
      console.error(`Push send failed: ${e.message}`)
      return []
    })
    for (const token of dead) this.store.removePushToken(token)
  }
}
