// Thin CoinGecko Pro API client. Response types follow docs.coingecko.com (checked Dec 2026).

const BASE_URL = 'https://pro-api.coingecko.com/api/v3'
export const NETWORK = 'solana'

export interface WalletBalance {
  network: string
  address: string
  token_type: string
  name: string
  symbol: string
  decimals: number
  coingecko_coin_id: string | null
  balance_raw: string
  balance: string | null
  price_usd: string | null
  value_usd: string | null
  h24_price_change_percentage: string | null
  total_reserve_in_usd: string | null
}

export interface WalletBalances {
  wallet_address: string
  total_value_usd: string
  total_holdings: number
  balances: WalletBalance[]
}

export interface TokenPnl {
  network: string
  address: string
  symbol: string
  realized_pnl_usd: string | null
  unrealized_pnl_usd: string | null
  average_buy_price_usd: string | null
  total_buy_usd: string | null
  total_sell_usd: string | null
}

export interface WalletPnl {
  wallet_address: string
  total_realized_pnl_usd: string | null
  total_unrealized_pnl_usd: string | null
  token_stats: TokenPnl[]
}

export interface TokenInfo {
  address: string
  name: string
  symbol: string
  image_url: string | null
  gt_score: number | null
  gt_verified: boolean | null
  holders: {
    count: number | null
    distribution_percentage: Record<string, string> | null
  } | null
  mint_authority: string | null
  freeze_authority: string | null
  is_honeypot: boolean | string | null
  developer_address: string | null
  developer_holding_percentage: string | null
}

export interface LiquidityEvent {
  block_timestamp: string
  kind: 'add' | 'remove'
  tx_hash: string
  tx_from_address: string
  volume_in_usd: string
}

export class CoinGeckoError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export class CoinGeckoClient {
  constructor(private apiKey: string) {}

  private async get<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
    const url = new URL(BASE_URL + path)
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
    const res = await fetch(url, { headers: { accept: 'application/json', 'x-cg-pro-api-key': this.apiKey } })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new CoinGeckoError(res.status, `CoinGecko ${res.status} on ${path}: ${body.slice(0, 200)}`)
    }
    return (await res.json()) as T
  }

  async walletBalances(wallet: string): Promise<WalletBalances> {
    const res = await this.get<{ data: { attributes: WalletBalances } }>(
      `/onchain/wallets/${encodeURIComponent(wallet)}/balances`,
      { networks: NETWORK, token_type: 'non_native', value_usd_min: 1, per_page: 50 },
    )
    return res.data.attributes
  }

  async walletPnl(wallet: string): Promise<WalletPnl> {
    const res = await this.get<{ data: { attributes: WalletPnl } }>(`/onchain/wallets/${encodeURIComponent(wallet)}/pnl`, {
      networks: NETWORK,
      per_page: 300,
    })
    return res.data.attributes
  }

  async tokenInfo(mint: string): Promise<TokenInfo> {
    const res = await this.get<{ data: { attributes: TokenInfo } }>(
      `/onchain/networks/${NETWORK}/tokens/${encodeURIComponent(mint)}/info`,
    )
    return res.data.attributes
  }

  /** Only PumpSwap and Meteora DAMM v2 pools are supported on Solana; others return 400. */
  async liquidityRemovals(pool: string, minUsd = 1000): Promise<LiquidityEvent[]> {
    const res = await this.get<{ data: { attributes: LiquidityEvent }[] }>(
      `/onchain/networks/${NETWORK}/pools/${encodeURIComponent(pool)}/liquidity_events`,
      { kind: 'remove', volume_in_usd_greater_than: minUsd, per_page: 50 },
    )
    return res.data.map((d) => d.attributes)
  }
}
