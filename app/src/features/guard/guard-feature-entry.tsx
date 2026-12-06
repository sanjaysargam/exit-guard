import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { useGuardWallet } from '@/features/guard/data-access/use-guard-wallet'
import { useWatchedWallet } from '@/features/guard/data-access/use-watched-wallet'
import { GuardFeatureTriage } from '@/features/guard/guard-feature-triage'
import { GuardUiWatchForm } from '@/features/guard/ui/guard-ui-watch-form'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { BRAND, type IconName, ShellUiGradientCard, ShellUiIconBubble } from '@/features/shell/ui/shell-ui-brand'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

/** The Seeker SDK draws its own progress and error dialogs; rejections only need swallowing. */
const ignore = () => undefined

const FEATURES: { body: string; icon: IconName; title: string }[] = [
  { body: 'Liquidity, dev holdings, pool score and price action', icon: 'speedometer-outline', title: 'Risk score per token' },
  { body: 'Push alerts for pulls, dev dumps and crashes, even when closed', icon: 'notifications-outline', title: 'Rug alerts' },
  { body: 'Sell into USDC, SOL or SKR through Jupiter', icon: 'flash-outline', title: 'One-tap exit' },
]

export function GuardFeatureEntry() {
  const wallet = useGuardWallet()
  const { seeker } = wallet
  const { setWatched, watched } = useWatchedWallet()
  const [showWatchForm, setShowWatchForm] = useState(false)
  const { tintColor } = useTheme()

  const watch = (address: string) => {
    setWatched(address)
    setShowWatchForm(false)
  }

  // A watched wallet takes priority over the connected one, so you can inspect any address.
  const address = watched ?? wallet.address

  if (!address) {
    return (
      <ShellUiPage>
        <ShellUiGradientCard>
          <ShellUiIconBubble background={BRAND.glass} color={BRAND.onGradient} icon="shield-checkmark" size={56} />
          <View className="gap-2">
            <Text style={{ color: BRAND.onGradient, fontSize: 30, fontWeight: '800', lineHeight: 36 }}>
              Get out before the rug.
            </Text>
            <Text className="text-base leading-6" style={{ color: BRAND.onGradientMuted }}>
              Exit Guard scores every token you hold, warns you when liquidity is pulled or the dev sells, and gets
              you out in one tap.
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {['CoinGecko on-chain data', 'Jupiter swaps', 'Seeker ready'].map((tag) => (
              <View className="rounded-full px-3 py-1" key={tag} style={{ backgroundColor: BRAND.glass }}>
                <Text className="text-xs font-semibold" style={{ color: BRAND.onGradient }}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        </ShellUiGradientCard>
        <Card className="w-full gap-4 p-4">
          {FEATURES.map((f) => (
            <View className="flex-row items-center gap-3" key={f.title}>
              <ShellUiIconBubble icon={f.icon} />
              <View className="flex-1">
                <Text className="text-sm font-semibold text-neutral-900 dark:text-white">{f.title}</Text>
                <Text className="text-xs text-neutral-500">{f.body}</Text>
              </View>
            </View>
          ))}
        </Card>
        {seeker.available ? (
          <>
            {/* The SDK's native SeekerConnectButton crashes under Fabric on RN 0.88 (its ComposeView is
                measured before it is attached), so this is the app's own button for the same connect(). */}
            <Button
              className="self-stretch"
              isDisabled={seeker.connect.isPending}
              onPress={() => void seeker.connect.mutateAsync().catch(ignore)}
              size="lg"
            >
              <Ionicons color="#ffffff" name="phone-portrait-outline" size={20} />
              <Button.Label>{seeker.connect.isPending ? 'Opening Seeker wallet…' : 'Connect with Seeker'}</Button.Label>
            </Button>
            <WalletUiConnectButton connect={wallet.connectMwa} variant="secondary">
              Use another wallet
            </WalletUiConnectButton>
          </>
        ) : (
          <WalletUiConnectButton connect={wallet.connectMwa} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        )}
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
            <Text className="text-sm font-semibold text-blue-600">{wallet.address ? 'Back to my wallet' : 'Stop'}</Text>
          </Pressable>
        </View>
      ) : (
        <View className="flex-row items-center gap-2">
          {wallet.source === 'seeker' ? (
            <>
              <Ionicons color={tintColor} name="phone-portrait-outline" size={16} />
              <Text className="text-sm text-neutral-500">Seeker wallet</Text>
              <Pressable accessibilityRole="button" onPress={() => seeker.disconnect.mutate()}>
                <Text className="text-sm font-semibold text-blue-600">Disconnect</Text>
              </Pressable>
            </>
          ) : null}
          <Pressable accessibilityRole="button" className="flex-1" onPress={() => setShowWatchForm((v) => !v)}>
            <Text className="text-right text-sm font-semibold text-blue-600">
              {showWatchForm ? 'Cancel' : 'Watch another wallet'}
            </Text>
          </Pressable>
        </View>
      )}
      {showWatchForm && !watched ? <GuardUiWatchForm onWatch={watch} /> : null}
      <GuardFeatureTriage address={address} canExit={!watched && !!wallet.source} />
    </ShellUiPage>
  )
}
