// Small JSON-file store for alert subscriptions and the recent alert feed.
// Enough for a single-instance backend; swap for a database before scaling out.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

import type { Alert } from './alerts.ts'

export interface Subscription {
  wallet: string
  /** Expo push token, or null for an in-app-feed-only subscription (no FCM set up yet). */
  pushToken: string | null
  createdAt: string
}

interface StoreData {
  subscriptions: Subscription[]
  alerts: Alert[]
}

/** Per wallet, the feed keeps this many recent alerts. */
const FEED_LIMIT = 50

export class AlertStore {
  private data: StoreData = { alerts: [], subscriptions: [] }

  constructor(private path: string) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<StoreData>
      this.data = { alerts: parsed.alerts ?? [], subscriptions: parsed.subscriptions ?? [] }
    } catch {
      // First run, or an unreadable file: start empty.
    }
  }

  private save() {
    mkdirSync(dirname(this.path), { recursive: true })
    const tmp = `${this.path}.tmp`
    writeFileSync(tmp, JSON.stringify(this.data, null, 1))
    renameSync(tmp, this.path)
  }

  subscribe(wallet: string, pushToken: string | null) {
    const exists = this.data.subscriptions.some((s) => s.wallet === wallet && s.pushToken === pushToken)
    if (!exists) {
      this.data.subscriptions.push({ createdAt: new Date().toISOString(), pushToken, wallet })
      this.save()
    }
  }

  unsubscribe(wallet: string, pushToken: string | null) {
    const before = this.data.subscriptions.length
    this.data.subscriptions = this.data.subscriptions.filter((s) => !(s.wallet === wallet && s.pushToken === pushToken))
    if (this.data.subscriptions.length !== before) this.save()
  }

  /** Drops a push token everywhere, e.g. after Expo reports DeviceNotRegistered. */
  removePushToken(pushToken: string) {
    this.data.subscriptions = this.data.subscriptions.filter((s) => s.pushToken !== pushToken)
    this.save()
  }

  isWatched(wallet: string): boolean {
    return this.data.subscriptions.some((s) => s.wallet === wallet)
  }

  watchedWallets(): string[] {
    return [...new Set(this.data.subscriptions.map((s) => s.wallet))]
  }

  pushTokensFor(wallet: string): string[] {
    return [
      ...new Set(
        this.data.subscriptions.filter((s) => s.wallet === wallet && s.pushToken).map((s) => s.pushToken as string),
      ),
    ]
  }

  addAlerts(alerts: Alert[]) {
    if (alerts.length === 0) return
    this.data.alerts.unshift(...alerts)
    const perWallet = new Map<string, number>()
    this.data.alerts = this.data.alerts.filter((a) => {
      const n = (perWallet.get(a.wallet) ?? 0) + 1
      perWallet.set(a.wallet, n)
      return n <= FEED_LIMIT
    })
    this.save()
  }

  alertsFor(wallet: string): Alert[] {
    return this.data.alerts.filter((a) => a.wallet === wallet)
  }
}
