import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import type { GuardAlert } from '@/features/guard/data-access/guard-api'
import { useAlerts } from '@/features/guard/data-access/use-alerts'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiIconBubble } from '@/features/shell/ui/shell-ui-brand'
import { formatError } from '@/features/wallet/util/format-error'

const CRITICAL_RED = '#dc2626'
const WARNING_AMBER = '#d97706'
const ON_GREEN = '#059669'
const SHOWN = 5

function timeAgo(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86_400)}d ago`
}

function statusText(status: ReturnType<typeof useAlerts>['status']): string {
  switch (status) {
    case 'push':
      return 'On. Push alerts arrive even when the app is closed.'
    case 'local':
      return 'On, in-app only: push needs Firebase set up in this build. Keep the app open to get notified.'
    case 'denied':
      return 'On, but notifications are blocked in system settings. Alerts only show here.'
    default:
      return 'Get notified when liquidity is pulled, the developer sells, or price crashes on a token in this wallet.'
  }
}

function AlertRow({ alert }: { alert: GuardAlert }) {
  const color = alert.severity === 'critical' ? CRITICAL_RED : WARNING_AMBER
  return (
    <View className="flex-row gap-2">
      <Ionicons color={color} name={alert.severity === 'critical' ? 'alert-circle' : 'warning'} size={18} />
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-neutral-900 dark:text-white">{alert.title}</Text>
        <Text className="text-xs text-neutral-500">{alert.body}</Text>
      </View>
      <Text className="text-xs text-neutral-500">{timeAgo(alert.at)}</Text>
    </View>
  )
}

export function GuardUiAlertsCard({ wallet }: { wallet: string }) {
  const { alerts, disable, enable, enabled, status } = useAlerts(wallet)
  const { tintColor } = useTheme()
  const busy = enable.isPending || disable.isPending
  const error = enable.error ?? disable.error

  return (
    <Card className="w-full p-4">
      <Card.Body className="gap-3">
        <View className="flex-row items-center gap-3">
          <ShellUiIconBubble
            background={enabled ? 'rgba(5, 150, 105, 0.12)' : undefined}
            color={enabled ? ON_GREEN : tintColor}
            icon={enabled ? 'notifications' : 'notifications-outline'}
          />
          <View className="flex-1 gap-0.5">
            <Card.Title className="text-lg font-bold">Rug alerts</Card.Title>
            <View className="flex-row items-center gap-1.5">
              <View
                style={{ backgroundColor: enabled ? ON_GREEN : '#a3a3a3', borderRadius: 4, height: 8, width: 8 }}
              />
              <Text className="text-xs font-semibold" style={{ color: enabled ? ON_GREEN : '#737373' }}>
                {enabled ? 'Watching every 5 min' : 'Off'}
              </Text>
            </View>
          </View>
          <Button
            isDisabled={busy}
            onPress={() => (enabled ? disable.mutate() : enable.mutate())}
            size="sm"
            style={{ minWidth: 104 }}
            variant={enabled ? 'secondary' : 'primary'}
          >
            <Button.Label numberOfLines={1}>{busy ? '…' : enabled ? 'Turn off' : 'Turn on'}</Button.Label>
          </Button>
        </View>
        <Text className="text-sm text-neutral-500">{statusText(status)}</Text>
        {error ? <Text className="text-sm text-red-600">{formatError(error)}</Text> : null}
        {alerts.length > 0 ? (
          <View className="gap-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
            {alerts.slice(0, SHOWN).map((a) => (
              <AlertRow alert={a} key={a.id} />
            ))}
          </View>
        ) : enabled ? (
          <Text className="text-xs text-neutral-500">
            No alerts yet. Exit Guard checks this wallet every 5 minutes.
          </Text>
        ) : null}
      </Card.Body>
    </Card>
  )
}
