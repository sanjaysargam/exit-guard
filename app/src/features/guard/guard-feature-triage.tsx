import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native'

import type { RiskLevel, Triage } from '@/features/guard/data-access/guard-api'
import { useWalletTriage } from '@/features/guard/data-access/use-wallet-triage'
import { GuardUiAlertsCard } from '@/features/guard/ui/guard-ui-alerts-card'
import { isAtRisk, RISK_COLORS, RISK_LEVELS } from '@/features/guard/ui/guard-ui-risk-badge'
import { GuardUiTokenCard } from '@/features/guard/ui/guard-ui-token-card'
import { formatSignedUsd, formatUsd } from '@/features/guard/util/format'
import { BRAND, ShellUiGradientCard, ShellUiSectionTitle } from '@/features/shell/ui/shell-ui-brand'
import { formatError } from '@/features/wallet/util/format-error'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'

function updatedAgo(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'Updated just now'
  if (s < 3600) return `Updated ${Math.floor(s / 60)}m ago`
  return `Updated ${Math.floor(s / 3600)}h ago`
}

// Light tints that stay readable on the blue-violet gradient.
const UP_ON_GRADIENT = '#6EE7B7'
const DOWN_ON_GRADIENT = '#FCA5A5'

function PnlStat({ label, value }: { label: string; value: number | null }) {
  const up = value !== null && value > 0
  const down = value !== null && value < 0
  return (
    <View className="flex-1 gap-1 rounded-2xl px-3 py-2" style={{ backgroundColor: BRAND.glass }}>
      <Text className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: BRAND.onGradientMuted }}>
        {label}
      </Text>
      <View className="flex-row items-center gap-1">
        {up || down ? (
          <Ionicons
            color={up ? UP_ON_GRADIENT : DOWN_ON_GRADIENT}
            name={up ? 'trending-up' : 'trending-down'}
            size={16}
          />
        ) : null}
        <Text className="text-base font-bold" style={{ color: up ? UP_ON_GRADIENT : down ? DOWN_ON_GRADIENT : BRAND.onGradient }}>
          {formatSignedUsd(value)}
        </Text>
      </View>
    </View>
  )
}

/** One pill per risk level that has holdings, e.g. "2 Critical", in the level's colour. */
function RiskBreakdown({ tokens }: { tokens: Triage['tokens'] }) {
  const counts = new Map<RiskLevel, number>()
  for (const t of tokens) counts.set(t.risk.level, (counts.get(t.risk.level) ?? 0) + 1)
  const levels = RISK_LEVELS.filter((l) => counts.has(l))
  if (levels.length === 0) return null
  return (
    <View className="flex-row flex-wrap gap-2">
      {levels.map((level) => {
        const c = RISK_COLORS[level]
        return (
          <View
            className="flex-row items-center gap-1.5 rounded-full px-2.5 py-1"
            key={level}
            style={{ backgroundColor: '#FFFFFF' }}
          >
            <View style={{ backgroundColor: c.bg, borderRadius: 4, height: 8, width: 8 }} />
            <Text className="text-xs font-semibold" style={{ color: c.bg }}>
              {counts.get(level)} {c.label}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

/** `canExit` is true when `address` is the connected wallet (not a watched one), so swaps can be signed. */
export function GuardFeatureTriage({ address, canExit = false }: { address: string; canExit?: boolean }) {
  const triage = useWalletTriage(address)
  const data = triage.data
  const atRisk = data?.tokens.filter((t) => isAtRisk(t.risk.level)).length ?? 0
  const statusColor = atRisk > 0 ? RISK_COLORS.critical : RISK_COLORS.low

  return (
    <View className="gap-4">
      <ShellUiGradientCard>
        <View className="flex-row items-center gap-2">
          <Ionicons color={BRAND.onGradient} name="shield-checkmark" size={20} />
          <Text className="flex-1 text-base font-bold" style={{ color: BRAND.onGradient }}>
            Wallet triage
          </Text>
          <Pressable
            accessibilityLabel="Refresh triage"
            className="rounded-full p-2"
            disabled={triage.isFetching}
            hitSlop={8}
            onPress={() => void triage.refetch()}
            style={{ backgroundColor: BRAND.glass }}
          >
            {triage.isFetching ? (
              <ActivityIndicator color={BRAND.onGradient} size="small" />
            ) : (
              <Ionicons color={BRAND.onGradient} name="refresh" size={18} />
            )}
          </Pressable>
        </View>
        {data ? (
          <>
            <View className="gap-0.5">
              <Text className="text-xs font-semibold uppercase tracking-widest" style={{ color: BRAND.onGradientMuted }}>
                Holdings value
              </Text>
              <Text style={{ color: BRAND.onGradient, fontSize: 44, fontWeight: '800', lineHeight: 52 }}>
                {formatUsd(data.totalValueUsd)}
              </Text>
            </View>
            <View className="flex-row gap-3">
              <PnlStat label="Unrealized" value={data.totalUnrealizedPnlUsd} />
              <PnlStat label="Realized" value={data.totalRealizedPnlUsd} />
            </View>
            <View
              className="flex-row items-center gap-2"
              style={{ backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 }}
            >
              <Ionicons color={statusColor.bg} name={atRisk > 0 ? 'alert-circle' : 'checkmark-circle'} size={20} />
              <Text className="flex-1 text-sm font-bold" style={{ color: statusColor.bg }}>
                {atRisk > 0
                  ? `${atRisk} holding${atRisk === 1 ? ' needs' : 's need'} attention`
                  : 'No high-risk holdings'}
              </Text>
            </View>
            <RiskBreakdown tokens={data.tokens} />
            <Text className="text-xs" style={{ color: BRAND.onGradientMuted }}>
              {updatedAgo(data.generatedAt)}
            </Text>
          </>
        ) : triage.isError ? (
          <Text style={{ color: BRAND.onGradient }}>Unable to load</Text>
        ) : (
          <View className="flex-row items-center gap-3 py-6">
            <ActivityIndicator color={BRAND.onGradient} />
            <Text style={{ color: BRAND.onGradientMuted }}>Scanning holdings, PnL and pool risk…</Text>
          </View>
        )}
      </ShellUiGradientCard>

      <GuardUiAlertsCard wallet={address} />

      {triage.isError ? (
        <WalletUiStatusAlert description={formatError(triage.error)} status="danger" title="Triage error" />
      ) : null}

      {data && data.tokens.length > 0 ? (
        <ShellUiSectionTitle
          right={<Text className="text-xs text-neutral-500">riskiest first</Text>}
        >{`Holdings · ${data.tokens.length}`}</ShellUiSectionTitle>
      ) : null}

      {data?.tokens.map((token) => (
        <GuardUiTokenCard exitWallet={canExit ? address : undefined} key={token.mint} token={token} />
      ))}

      {data && data.tokens.length === 0 ? (
        <Card className="w-full items-center gap-2 p-6">
          <Ionicons color={RISK_COLORS.low.bg} name="leaf-outline" size={28} />
          <Text className="text-center text-neutral-500">No SPL tokens worth over $1 in this wallet.</Text>
        </Card>
      ) : null}

      {/* CoinGecko attribution is required wherever its data is shown. */}
      <Pressable onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}>
        <Text className="text-center text-xs text-neutral-500 underline">
          Data provided by CoinGecko · On-chain data provided by GeckoTerminal
        </Text>
      </Pressable>
    </View>
  )
}
