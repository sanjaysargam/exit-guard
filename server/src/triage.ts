// Builds the wallet triage view: holdings joined with PnL and a risk score per token.

import type { CoinGeckoClient, TokenInfo } from './coingecko.ts'
import { scoreRisk, toNumber, type RiskResult } from './risk.ts'

export interface TriageToken {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  balance: number | null
  /** Smallest-unit balance as a string, used as the swap amount for an exit. */
  balanceRaw: string
  decimals: number
  priceUsd: number | null
  valueUsd: number | null
  priceChange24hPct: number | null
  liquidityUsd: number | null
  /** Share of supply held by the token's developer wallet, per CoinGecko. */
  developerHoldingPct: number | null
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number | null
  risk: RiskResult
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

const INFO_TTL_MS = 5 * 60 * 1000
const MAX_TOKENS = 20
const infoCache = new Map<string, { at: number; info: TokenInfo | null }>()

async function cachedTokenInfo(cg: CoinGeckoClient, mint: string): Promise<TokenInfo | null> {
  const hit = infoCache.get(mint)
  if (hit && Date.now() - hit.at < INFO_TTL_MS) return hit.info
  // A token CoinGecko can't resolve should not fail the whole triage.
  const info = await cg.tokenInfo(mint).catch(() => null)
  infoCache.set(mint, { at: Date.now(), info })
  return info
}

const RISK_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const

export async function buildTriage(cg: CoinGeckoClient, wallet: string): Promise<Triage> {
  const [balances, pnl] = await Promise.all([cg.walletBalances(wallet), cg.walletPnl(wallet).catch(() => null)])

  const pnlByMint = new Map((pnl?.token_stats ?? []).map((t) => [t.address, t]))
  const held = balances.balances.slice(0, MAX_TOKENS)

  const tokens = await Promise.all(
    held.map(async (b): Promise<TriageToken> => {
      const info = await cachedTokenInfo(cg, b.address)
      const p = pnlByMint.get(b.address)
      const liquidityUsd = toNumber(b.total_reserve_in_usd)
      const priceChange24hPct = toNumber(b.h24_price_change_percentage)
      const developerHoldingPct = toNumber(info?.developer_holding_percentage)
      return {
        mint: b.address,
        symbol: b.symbol,
        name: b.name,
        imageUrl: info?.image_url ?? null,
        balance: toNumber(b.balance),
        balanceRaw: b.balance_raw,
        decimals: b.decimals,
        priceUsd: toNumber(b.price_usd),
        valueUsd: toNumber(b.value_usd),
        priceChange24hPct,
        liquidityUsd,
        developerHoldingPct,
        realizedPnlUsd: toNumber(p?.realized_pnl_usd),
        unrealizedPnlUsd: toNumber(p?.unrealized_pnl_usd),
        risk: scoreRisk({
          isHoneypot: info?.is_honeypot ?? null,
          mintAuthority: info?.mint_authority ?? null,
          freezeAuthority: info?.freeze_authority ?? null,
          gtScore: info?.gt_score ?? null,
          top10HolderPct: toNumber(info?.holders?.distribution_percentage?.top_10),
          developerHoldingPct,
          liquidityUsd,
          priceChange24hPct,
        }),
      }
    }),
  )

  tokens.sort((a, b) => RISK_ORDER[a.risk.level] - RISK_ORDER[b.risk.level] || (b.valueUsd ?? 0) - (a.valueUsd ?? 0))

  return {
    wallet,
    totalValueUsd: toNumber(balances.total_value_usd),
    totalRealizedPnlUsd: toNumber(pnl?.total_realized_pnl_usd),
    totalUnrealizedPnlUsd: toNumber(pnl?.total_unrealized_pnl_usd),
    tokens,
    generatedAt: new Date().toISOString(),
    attribution: ['Data provided by CoinGecko', 'On-chain data provided by GeckoTerminal'],
  }
}
