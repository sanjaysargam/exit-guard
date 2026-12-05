import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hasAuthority, levelFor, scoreRisk, type RiskInput } from './risk.ts'

const safe: RiskInput = {
  isHoneypot: false,
  mintAuthority: 'no',
  freezeAuthority: null,
  gtScore: 80,
  top10HolderPct: 20,
  developerHoldingPct: 0,
  liquidityUsd: 2_000_000,
  priceChange24hPct: 3,
}

test('revoked authorities are not counted', () => {
  assert.equal(hasAuthority(null), false)
  assert.equal(hasAuthority('no'), false)
  assert.equal(hasAuthority('NO'), false)
  assert.equal(hasAuthority('9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'), true)
})

test('a healthy token scores low with no reasons', () => {
  const r = scoreRisk(safe)
  assert.equal(r.score, 0)
  assert.equal(r.level, 'low')
  assert.deepEqual(r.reasons, [])
})

test('a honeypot is critical on its own', () => {
  const r = scoreRisk({ ...safe, isHoneypot: true })
  assert.equal(r.level, 'critical')
})

test('honeypot "unknown" is not treated as a honeypot', () => {
  assert.equal(scoreRisk({ ...safe, isHoneypot: 'unknown' }).score, 0)
})

test('typical rug profile is critical', () => {
  const r = scoreRisk({
    ...safe,
    freezeAuthority: 'Abc123',
    gtScore: 22,
    top10HolderPct: 70,
    developerHoldingPct: 25,
    liquidityUsd: 4_000,
    priceChange24hPct: -80,
  })
  assert.equal(r.level, 'critical')
  assert.equal(r.reasons.length, 6)
})

test('missing data adds no risk', () => {
  const r = scoreRisk({
    isHoneypot: null,
    mintAuthority: null,
    freezeAuthority: null,
    gtScore: null,
    top10HolderPct: null,
    developerHoldingPct: null,
    liquidityUsd: null,
    priceChange24hPct: null,
  })
  assert.equal(r.score, 0)
})

test('level thresholds', () => {
  assert.equal(levelFor(14), 'low')
  assert.equal(levelFor(15), 'medium')
  assert.equal(levelFor(35), 'high')
  assert.equal(levelFor(60), 'critical')
})
