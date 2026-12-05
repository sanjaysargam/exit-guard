import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { EXIT_TARGETS, type ExitTarget, type TriageToken } from '@/features/guard/data-access/guard-api'
import { exitAmount, useExitQuote, useExitSwap } from '@/features/guard/data-access/use-exit-swap'
import { useGuardWallet } from '@/features/guard/data-access/use-guard-wallet'
import { formatUsd } from '@/features/guard/util/format'
import { isSeekerCancel } from '@/features/seeker/data-access/use-seeker-connect'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

const TARGETS: ExitTarget[] = ['USDC', 'SOL', 'SKR']
const PERCENTS = [50, 100] as const
const HIGH_IMPACT_PCT = 5

function formatAmount(raw: string | null, decimals: number) {
  if (!raw) return '—'
  const value = Number(raw) / 10 ** decimals
  return value.toLocaleString(undefined, { maximumFractionDigits: value < 1 ? 6 : 2 })
}

// Selected-state colours are inline so they never depend on generated utility classes.
const SELECTED_BLUE = '#2563eb'
const WARNING_AMBER = '#d97706'

function Chip({ label, onPress, selected }: { label: string; onPress: () => void; selected: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className="rounded-full border border-neutral-300 px-3 py-1 dark:border-neutral-700"
      onPress={onPress}
      style={selected ? { backgroundColor: SELECTED_BLUE, borderColor: SELECTED_BLUE } : undefined}
    >
      <Text
        className="text-sm font-semibold text-neutral-800 dark:text-neutral-200"
        style={selected ? { color: '#ffffff' } : undefined}
      >
        {label}
      </Text>
    </Pressable>
  )
}

export function GuardUiExitPanel({ token, walletAddress }: { token: TriageToken; walletAddress: string }) {
  const { cluster } = useAppCluster()
  const [target, setTarget] = useState<ExitTarget>('USDC')
  const [percent, setPercent] = useState<(typeof PERCENTS)[number]>(100)
  const params = {
    amount: exitAmount(token.balanceRaw, percent),
    inputMint: token.mint,
    taker: walletAddress,
    target,
  }
  const isTargetToken = EXIT_TARGETS[target].mint === token.mint
  const quote = useExitQuote(params, !isTargetToken)
  const swap = useExitSwap(walletAddress)
  const { source } = useGuardWallet()
  const order = quote.data
  // Seeker Connect is registered for mainnet; only the MWA path follows the cluster setting.
  const isMainnet = source === 'seeker' || cluster.id === 'solana:mainnet'
  const impact = order?.priceImpact === null || order?.priceImpact === undefined ? null : Math.abs(order.priceImpact)
  const canSign = isMainnet && !isTargetToken && !!order?.transaction && !swap.isPending

  if (swap.isSuccess) {
    const { signature, target: soldInto, totalOutputAmount } = swap.data
    return (
      <View className="gap-2 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950">
        <Text className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          Exited into {formatAmount(totalOutputAmount, EXIT_TARGETS[soldInto].decimals)} {soldInto}
        </Text>
        <Pressable onPress={() => void Linking.openURL(`https://solscan.io/tx/${signature}`)}>
          <Text className="text-sm text-blue-600 underline">View {ellipsify(signature, 8)} on Solscan</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View className="gap-3 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
      <View className="flex-row items-center gap-2">
        <Text className="w-12 text-xs text-neutral-500">Into</Text>
        {TARGETS.map((t) => (
          <Chip key={t} label={t} onPress={() => setTarget(t)} selected={t === target} />
        ))}
      </View>
      <View className="flex-row items-center gap-2">
        <Text className="w-12 text-xs text-neutral-500">Sell</Text>
        {PERCENTS.map((p) => (
          <Chip key={p} label={`${p}%`} onPress={() => setPercent(p)} selected={p === percent} />
        ))}
      </View>

      {isTargetToken ? (
        <Text className="text-sm text-neutral-500">You already hold {target}. Pick another exit token.</Text>
      ) : quote.isPending ? (
        <Text className="text-sm text-neutral-500">Getting the best route from Jupiter…</Text>
      ) : quote.isError ? (
        <Text className="text-sm text-red-600">{formatError(quote.error)}</Text>
      ) : order ? (
        <View className="gap-1">
          <Text className="text-base font-semibold text-neutral-900 dark:text-white">
            You get ~{formatAmount(order.outAmount, EXIT_TARGETS[target].decimals)} {target}{' '}
            <Text className="text-sm font-normal text-neutral-500">({formatUsd(order.outUsdValue)})</Text>
          </Text>
          <Text className="text-xs text-neutral-500">
            Price impact {impact === null ? '—' : `${impact.toFixed(2)}%`} · Max slippage{' '}
            {order.slippageBps === null ? '—' : `${(order.slippageBps / 100).toFixed(1)}%`}
            {order.router ? ` · via ${order.router}` : ''}
          </Text>
          {impact !== null && impact >= HIGH_IMPACT_PCT ? (
            <Text className="text-xs font-semibold" style={{ color: WARNING_AMBER }}>
              High price impact: liquidity is thin. Consider selling 50% first.
            </Text>
          ) : null}
          {order.errorMessage ? <Text className="text-sm text-red-600">{order.errorMessage}</Text> : null}
        </View>
      ) : null}

      {!isMainnet ? (
        <Text className="text-xs" style={{ color: WARNING_AMBER }}>
          Swaps run on mainnet only. Switch the cluster to Mainnet in Settings to sign.
        </Text>
      ) : null}
      {swap.isError && !isSeekerCancel(swap.error) ? <Text className="text-sm text-red-600">{formatError(swap.error)}</Text> : null}

      <Button
        isDisabled={!canSign}
        onPress={() => swap.mutate(params)}
        variant={token.risk.level === 'critical' || token.risk.level === 'high' ? 'danger' : 'primary'}
      >
        <Button.Label>{swap.isPending ? 'Waiting for wallet…' : `Sign & exit to ${target}`}</Button.Label>
      </Button>
      <Text className="text-center text-[10px] text-neutral-500">Swap routed by Jupiter</Text>
    </View>
  )
}
