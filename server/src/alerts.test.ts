import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  applyCooldown,
  COOLDOWN_MS,
  detectTokenAlerts,
  type HistoryPoint,
  pruneHistory,
  type Snapshot,
  WINDOW_MS,
} from './alerts.ts'

const W = 'Wallet1111111111111111111111111111111111111'
const NOW = 1_800_000_000_000
const MIN = 60_000

const base: Snapshot = {
  developerHoldingPct: 8,
  liquidityUsd: 100_000,
  mint: 'Mint111111111111111111111111111111111111111',
  priceUsd: 1,
  riskLevel: 'medium',
  symbol: 'RUG',
  valueUsd: 500,
}

const point = (minutesAgo: number, over: Partial<Snapshot> = {}): HistoryPoint => ({
  ...base,
  ...over,
  at: NOW - minutesAgo * MIN,
})

const kinds = (history: HistoryPoint[], current: Partial<Snapshot>) =>
  detectTokenAlerts(W, history, { ...base, ...current }, NOW).map((a) => `${a.kind}:${a.severity}`)

test('no history means no alerts (first sighting is the baseline)', () => {
  assert.deepEqual(kinds([], { liquidityUsd: 1 }), [])
})

test('steady token raises nothing', () => {
  assert.deepEqual(kinds([point(10), point(5)], {}), [])
})

test('liquidity pull: warning at 30%, critical at 60%', () => {
  assert.deepEqual(kinds([point(5)], { liquidityUsd: 65_000 }), ['liquidity_pull:warning'])
  assert.deepEqual(kinds([point(5)], { liquidityUsd: 30_000 }), ['liquidity_pull:critical'])
  assert.deepEqual(kinds([point(5)], { liquidityUsd: 80_000 }), [])
})

test('slow bleed across polls is measured from the window peak', () => {
  const history = [point(15), point(10, { liquidityUsd: 85_000 }), point(5, { liquidityUsd: 75_000 })]
  assert.deepEqual(kinds(history, { liquidityUsd: 68_000 }), ['liquidity_pull:warning'])
})

test('dev dump needs both an absolute and a relative drop', () => {
  assert.deepEqual(kinds([point(5)], { developerHoldingPct: 5 }), ['dev_dump:warning'])
  assert.deepEqual(kinds([point(5)], { developerHoldingPct: 0 }), ['dev_dump:critical'])
  // 8% -> 7.5%: half a point is noise
  assert.deepEqual(kinds([point(5)], { developerHoldingPct: 7.5 }), [])
  // 40% -> 38%: two points but only 5% of their bag
  assert.deepEqual(kinds([point(5, { developerHoldingPct: 40 })], { developerHoldingPct: 38 }), [])
})

test('price crash: warning at 25%, critical at 50%', () => {
  assert.deepEqual(kinds([point(5)], { priceUsd: 0.7 }), ['price_crash:warning'])
  assert.deepEqual(kinds([point(5)], { priceUsd: 0.4 }), ['price_crash:critical'])
})

test('risk_up fires only when crossing into high or critical', () => {
  assert.deepEqual(kinds([point(5)], { riskLevel: 'high' }), ['risk_up:warning'])
  assert.deepEqual(kinds([point(5, { riskLevel: 'high' })], { riskLevel: 'critical' }), ['risk_up:critical'])
  assert.deepEqual(kinds([point(5, { riskLevel: 'low' })], { riskLevel: 'medium' }), [])
})

test('a full rug raises every signal at once', () => {
  const got = kinds([point(5)], { developerHoldingPct: 0, liquidityUsd: 2_000, priceUsd: 0.05, riskLevel: 'critical' })
  assert.deepEqual(got.sort(), ['dev_dump:critical', 'liquidity_pull:critical', 'price_crash:critical', 'risk_up:critical'])
})

test('dust positions are ignored', () => {
  assert.deepEqual(kinds([point(5)], { liquidityUsd: 1_000, valueUsd: 2 }), [])
})

test('cooldown suppresses repeats per wallet, token and kind', () => {
  const lastFired = new Map<string, number>()
  const first = detectTokenAlerts(W, [point(5)], { ...base, liquidityUsd: 10_000 }, NOW)
  assert.equal(applyCooldown(first, lastFired, NOW).length, 1)
  const again = detectTokenAlerts(W, [point(5)], { ...base, liquidityUsd: 10_000 }, NOW + MIN)
  assert.equal(applyCooldown(again, lastFired, NOW + MIN).length, 0)
  const later = detectTokenAlerts(W, [point(5)], { ...base, liquidityUsd: 10_000 }, NOW + COOLDOWN_MS)
  assert.equal(applyCooldown(later, lastFired, NOW + COOLDOWN_MS).length, 1)
})

test('history older than the window is dropped', () => {
  const kept = pruneHistory([point(WINDOW_MS / MIN + 1), point(30)], NOW)
  assert.equal(kept.length, 1)
})
