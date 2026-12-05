import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import { Linking, Pressable, Text, View } from 'react-native'

import { useWalletTriage } from '@/features/guard/data-access/use-wallet-triage'
import { GuardUiAlertsCard } from '@/features/guard/ui/guard-ui-alerts-card'
import { GuardUiTokenCard } from '@/features/guard/ui/guard-ui-token-card'
import { formatSignedUsd, formatUsd } from '@/features/guard/util/format'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { formatError } from '@/features/wallet/util/format-error'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'

/** `canExit` is true when `address` is the connected wallet (not a watched one), so swaps can be signed. */
export function GuardFeatureTriage({ address, canExit = false }: { address: string; canExit?: boolean }) {
  const triage = useWalletTriage(address)
  const { tintColor } = useTheme()
  const data = triage.data
  const atRisk = data?.tokens.filter((t) => t.risk.level === 'critical' || t.risk.level === 'high').length ?? 0

  return (
    <View className="gap-4">
      <Card className="w-full p-4">
        <Card.Body className="gap-2">
          <View className="flex-row items-center gap-2">
            <Ionicons color={tintColor} name="shield-checkmark-outline" size={22} />
            <Card.Title className="flex-1 text-xl font-bold">Wallet triage</Card.Title>
            <Pressable
              accessibilityLabel="Refresh triage"
              disabled={triage.isFetching}
              onPress={() => void triage.refetch()}
            >
              <Ionicons color={tintColor} name={triage.isFetching ? 'sync-outline' : 'refresh-outline'} size={20} />
            </Pressable>
          </View>
          {data ? (
            <>
              <Text className="text-3xl font-bold text-neutral-900 dark:text-white">
                {formatUsd(data.totalValueUsd)}
              </Text>
              <Text className="text-sm text-neutral-500">
                Unrealized {formatSignedUsd(data.totalUnrealizedPnlUsd)} · Realized{' '}
                {formatSignedUsd(data.totalRealizedPnlUsd)}
              </Text>
              <Text className={`text-sm font-semibold ${atRisk > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                {atRisk > 0
                  ? `${atRisk} holding${atRisk === 1 ? ' needs' : 's need'} attention`
                  : 'No high-risk holdings'}
              </Text>
            </>
          ) : (
            <Text className="text-neutral-500">{triage.isError ? 'Unable to load' : 'Scanning your holdings…'}</Text>
          )}
        </Card.Body>
      </Card>

      <GuardUiAlertsCard wallet={address} />

      {triage.isError ? (
        <WalletUiStatusAlert description={formatError(triage.error)} status="danger" title="Triage error" />
      ) : null}

      {data?.tokens.map((token) => (
        <GuardUiTokenCard exitWallet={canExit ? address : undefined} key={token.mint} token={token} />
      ))}

      {data && data.tokens.length === 0 ? (
        <Text className="text-center text-neutral-500">No SPL tokens worth over $1 in this wallet.</Text>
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
