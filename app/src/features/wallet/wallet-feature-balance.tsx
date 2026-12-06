import Ionicons from '@expo/vector-icons/Ionicons'
import type { Lamports } from '@solana/kit'
import { Account } from '@wallet-ui/react-native-kit'
import { Pressable, Text, View } from 'react-native'

import { BRAND, ShellUiGradientCard } from '@/features/shell/ui/shell-ui-brand'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatError } from './util/format-error'
import { WalletUiStatusAlert } from './ui/wallet-ui-status-alert'

export const LAMPORTS_PER_SOL = 1_000_000_000n
function formatLamports(lamports: Lamports) {
  const fractional = lamports % LAMPORTS_PER_SOL
  const whole = lamports / LAMPORTS_PER_SOL

  if (fractional === 0n) {
    return `${whole.toLocaleString()} SOL`
  }

  const fractionalDisplay = fractional.toString().padStart(9, '0').replace(/0+$/, '')
  return `${whole.toLocaleString()}.${fractionalDisplay} SOL`
}

export function WalletFeatureBalance({ account }: { account: Account }) {
  const balance = useGetBalance(account.address)
  const value = balance.data?.value
  const balanceText = value !== undefined ? formatLamports(value) : balance.isError ? 'Unable to load' : 'Loading...'
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = value !== undefined && balance.isError

  return (
    <View className="gap-3">
      <ShellUiGradientCard>
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 text-xs font-semibold uppercase tracking-widest" style={{ color: BRAND.onGradientMuted }}>
            SOL balance
          </Text>
          <Pressable
            accessibilityLabel="Refresh balance"
            className="rounded-full p-2"
            disabled={balance.isFetching}
            onPress={() => void balance.refetch()}
            style={{ backgroundColor: BRAND.glass }}
          >
            <Ionicons color={BRAND.onGradient} name={balance.isFetching ? 'sync' : 'refresh'} size={18} />
          </Pressable>
        </View>
        <Text style={{ color: BRAND.onGradient, fontSize: 36, fontWeight: '800', lineHeight: 44 }}>
          {balanceText}
        </Text>
        {isStale ? (
          <Text className="text-sm" style={{ color: BRAND.onGradientMuted }}>
            Last known value; refresh failed
          </Text>
        ) : null}
      </ShellUiGradientCard>
      {balance.isError ? (
        <WalletUiStatusAlert description={formatError(balance.error)} status="danger" title="Balance error" />
      ) : null}
    </View>
  )
}
