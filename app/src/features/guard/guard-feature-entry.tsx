import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { useWatchedWallet } from '@/features/guard/data-access/use-watched-wallet'
import { GuardFeatureTriage } from '@/features/guard/guard-feature-triage'
import { GuardUiWatchForm } from '@/features/guard/ui/guard-ui-watch-form'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function GuardFeatureEntry() {
  const { account, connect } = useMobileWallet()
  const { setWatched, watched } = useWatchedWallet()
  const [showWatchForm, setShowWatchForm] = useState(false)
  const { tintColor } = useTheme()

  const watch = (address: string) => {
    setWatched(address)
    setShowWatchForm(false)
  }

  // A watched wallet takes priority over the connected one, so you can inspect any address.
  const address = watched ?? account?.address ?? null

  if (!address) {
    return (
      <ShellUiPage centered>
        <View className="items-center gap-3">
          <Text className="text-3xl font-bold text-neutral-900 dark:text-white">Exit Guard</Text>
          <Text className="text-center text-neutral-500">
            Connect your wallet to see which of your tokens are at risk of a rug, a dev dump or a liquidity pull.
          </Text>
        </View>
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
        <GuardUiWatchForm onWatch={watch} />
      </ShellUiPage>
    )
  }

  return (
    <ShellUiPage>
      {watched ? (
        <View className="flex-row items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 dark:bg-blue-950">
          <Ionicons color={tintColor} name="eye-outline" size={18} />
          <Text className="flex-1 text-sm text-neutral-800 dark:text-neutral-200">
            Watching {ellipsify(watched, 6)} (read-only)
          </Text>
          <Pressable accessibilityRole="button" onPress={() => setWatched(null)}>
            <Text className="text-sm font-semibold text-blue-600">{account ? 'Back to my wallet' : 'Stop'}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setShowWatchForm((v) => !v)}>
          <Text className="text-right text-sm font-semibold text-blue-600">
            {showWatchForm ? 'Cancel' : 'Watch another wallet'}
          </Text>
        </Pressable>
      )}
      {showWatchForm && !watched ? <GuardUiWatchForm onWatch={watch} /> : null}
      <GuardFeatureTriage address={address} canExit={!watched && !!account} />
    </ShellUiPage>
  )
}
