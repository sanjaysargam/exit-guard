import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'

import type { TriageToken } from '@/features/guard/data-access/guard-api'
import { GuardUiExitPanel } from '@/features/guard/ui/guard-ui-exit-panel'
import { GuardUiRiskBadge } from '@/features/guard/ui/guard-ui-risk-badge'
import { formatPct, formatSignedUsd, formatUsd } from '@/features/guard/util/format'

function pnlClass(value: number | null) {
  if (value === null) return 'text-neutral-500'
  return value >= 0 ? 'text-emerald-600' : 'text-red-600'
}

/** `exitWallet` is the connected wallet; when set, the card offers a one-tap exit swap. */
export function GuardUiTokenCard({ exitWallet, token }: { exitWallet?: string; token: TriageToken }) {
  const atRisk = token.risk.level === 'critical' || token.risk.level === 'high'
  const [open, setOpen] = useState(atRisk)
  const [exiting, setExiting] = useState(false)

  return (
    <Card className="w-full p-4">
      <Pressable accessibilityRole="button" onPress={() => setOpen((v) => !v)}>
        <Card.Body className="gap-3">
          <View className="flex-row items-center gap-3">
            {token.imageUrl ? (
              <Image className="h-9 w-9 rounded-full" source={{ uri: token.imageUrl }} />
            ) : (
              <View className="h-9 w-9 rounded-full bg-neutral-200 dark:bg-neutral-800" />
            )}
            <View className="flex-1">
              <Text className="text-base font-bold text-neutral-900 dark:text-white">{token.symbol}</Text>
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

          <View className="flex-row justify-between">
            <Text className="text-xs text-neutral-500">24h {formatPct(token.priceChange24hPct)}</Text>
            <Text className={`text-xs ${pnlClass(token.unrealizedPnlUsd)}`}>
              Unrealized {formatSignedUsd(token.unrealizedPnlUsd)}
            </Text>
            <Text className="text-xs text-neutral-500">Liq {formatUsd(token.liquidityUsd)}</Text>
          </View>

          {open && token.risk.reasons.length > 0 ? (
            <View className="gap-1 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-900">
              {token.risk.reasons.map((reason) => (
                <Text className="text-sm text-neutral-800 dark:text-neutral-200" key={reason}>
                  • {reason}
                </Text>
              ))}
            </View>
          ) : null}
        </Card.Body>
      </Pressable>
      {exitWallet ? (
        <View className="mt-3 gap-3">
          {exiting ? (
            <GuardUiExitPanel token={token} walletAddress={exitWallet} />
          ) : (
            <Button onPress={() => setExiting(true)} size="sm" variant={atRisk ? 'danger-soft' : 'secondary'}>
              <Button.Label>Exit position</Button.Label>
            </Button>
          )}
        </View>
      ) : null}
    </Card>
  )
}
