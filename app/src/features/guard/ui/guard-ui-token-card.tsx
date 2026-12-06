import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import type { TriageToken } from '@/features/guard/data-access/guard-api'
import { GuardUiExitPanel } from '@/features/guard/ui/guard-ui-exit-panel'
import { GuardUiRiskBadge, GuardUiRiskMeter, isAtRisk, RISK_COLORS } from '@/features/guard/ui/guard-ui-risk-badge'
import { GuardUiTokenAvatar } from '@/features/guard/ui/guard-ui-token-avatar'
import { formatPct, formatSignedUsd, formatUsd } from '@/features/guard/util/format'

const UP_GREEN = '#059669'
const DOWN_RED = '#dc2626'
const MUTED = '#737373'

function signedColor(value: number | null) {
  if (value === null || value === 0) return MUTED
  return value > 0 ? UP_GREEN : DOWN_RED
}

function Stat({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className="text-[11px] uppercase tracking-wide text-neutral-500">{label}</Text>
      <Text className="text-sm font-semibold text-neutral-900 dark:text-white" style={color ? { color } : undefined}>
        {value}
      </Text>
    </View>
  )
}

/** `exitWallet` is the connected wallet; when set, the card offers a one-tap exit swap. */
export function GuardUiTokenCard({ exitWallet, token }: { exitWallet?: string; token: TriageToken }) {
  const atRisk = isAtRisk(token.risk.level)
  const [open, setOpen] = useState(atRisk)
  const [exiting, setExiting] = useState(false)
  const c = RISK_COLORS[token.risk.level]
  const hasReasons = token.risk.reasons.length > 0

  return (
    <Card
      className="w-full p-4"
      // At-risk holdings get a coloured edge so they stand out while scrolling.
      style={atRisk ? { borderLeftColor: c.bg, borderLeftWidth: 4 } : undefined}
    >
      <Pressable
        accessibilityHint={hasReasons ? 'Shows why this token got its risk score' : undefined}
        accessibilityRole="button"
        disabled={!hasReasons}
        onPress={() => setOpen((v) => !v)}
      >
        <Card.Body className="gap-3">
          <View className="flex-row items-center gap-3">
            <GuardUiTokenAvatar imageUrl={token.imageUrl} level={token.risk.level} symbol={token.symbol} />
            <View className="flex-1">
              <Text className="text-base font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
                {token.symbol}
              </Text>
              <Text className="text-xs text-neutral-500" numberOfLines={1}>
                {token.name}
              </Text>
            </View>
            <View className="items-end gap-1">
              <Text className="text-base font-semibold text-neutral-900 dark:text-white">
                {formatUsd(token.valueUsd)}
              </Text>
              <GuardUiRiskBadge level={token.risk.level} />
            </View>
          </View>

          <GuardUiRiskMeter level={token.risk.level} score={token.risk.score} />

          <View className="flex-row gap-3">
            <Stat color={signedColor(token.priceChange24hPct)} label="24h" value={formatPct(token.priceChange24hPct)} />
            <Stat
              color={signedColor(token.unrealizedPnlUsd)}
              label="Unrealized"
              value={formatSignedUsd(token.unrealizedPnlUsd)}
            />
            <Stat label="Liquidity" value={formatUsd(token.liquidityUsd)} />
          </View>

          {hasReasons ? (
            open ? (
              <View className="gap-2 rounded-xl p-3" style={{ backgroundColor: c.soft }}>
                {token.risk.reasons.map((reason) => (
                  <View className="flex-row items-start gap-2" key={reason}>
                    <Ionicons color={c.bg} name="warning-outline" size={16} style={{ marginTop: 1 }} />
                    <Text className="flex-1 text-sm text-neutral-800 dark:text-neutral-200">{reason}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <View className="flex-row items-center gap-1">
                <Text className="text-xs text-neutral-500">
                  {token.risk.reasons.length} risk signal{token.risk.reasons.length === 1 ? '' : 's'}
                </Text>
                <Ionicons color={MUTED} name="chevron-down" size={14} />
              </View>
            )
          ) : null}
        </Card.Body>
      </Pressable>
      {exitWallet ? (
        <View className="mt-3 gap-3">
          {exiting ? (
            <GuardUiExitPanel token={token} walletAddress={exitWallet} />
          ) : (
            <Button onPress={() => setExiting(true)} size="sm" variant={atRisk ? 'danger-soft' : 'secondary'}>
              <Ionicons color={atRisk ? c.bg : MUTED} name="exit-outline" size={16} />
              <Button.Label>Exit position</Button.Label>
            </Button>
          )}
        </View>
      ) : null}
    </Card>
  )
}
