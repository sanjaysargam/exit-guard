import Constants from 'expo-constants'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Linking, Pressable, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { APP_IDENTITY } from '@/features/core/data-access/app-identity'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { type IconName, ShellUiIconBubble, ShellUiSectionTitle } from '@/features/shell/ui/shell-ui-brand'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import packageJson from '../../../package.json'

const LINKS: { icon: IconName; label: string; url: string }[] = [
  { icon: 'logo-github', label: 'Source code', url: APP_IDENTITY.uri },
  { icon: 'stats-chart-outline', label: 'Data by CoinGecko & GeckoTerminal', url: 'https://www.coingecko.com/en/api' },
  { icon: 'swap-horizontal-outline', label: 'Swaps routed by Jupiter', url: 'https://jup.ag' },
  { icon: 'lock-closed-outline', label: 'Privacy policy', url: `${APP_IDENTITY.uri}/blob/master/PRIVACY.md` },
]

export function SettingsFeatureEntry() {
  const { tintColor } = useTheme()
  const { cluster } = useAppCluster()
  const appName = Constants.expoConfig?.name ?? 'App'
  const appVersion = packageJson.version

  return (
    <ShellUiPage>
      <ShellUiSectionTitle>Network</ShellUiSectionTitle>
      <Link asChild href="/settings/cluster">
        <Pressable accessibilityRole="button">
          <Card className="flex-row items-center gap-4 p-4">
            <ShellUiIconBubble icon="server-outline" size={48} />
            <View className="flex-1 gap-1">
              <Card.Title className="text-lg font-bold">Cluster</Card.Title>
              <Card.Description>RPC and wallet authorization target.</Card.Description>
            </View>
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(32, 138, 239, 0.12)' }}>
              <Text className="text-xs font-bold" style={{ color: tintColor }}>
                {cluster.label}
              </Text>
            </View>
            <Ionicons color={tintColor} name="chevron-forward" size={18} />
          </Card>
        </Pressable>
      </Link>

      <ShellUiSectionTitle>Appearance</ShellUiSectionTitle>
      <ShellUiThemeSwitcher />

      <ShellUiSectionTitle>About</ShellUiSectionTitle>
      <Card className="gap-1 p-2">
        <View className="flex-row items-center gap-3 p-2">
          <ShellUiIconBubble icon="shield-checkmark" size={48} />
          <View className="flex-1">
            <Text className="text-lg font-bold text-neutral-900 dark:text-white">{appName}</Text>
            <Text className="text-xs text-neutral-500">Version {appVersion} · Built for Solana Seeker</Text>
          </View>
        </View>
        {LINKS.map((link) => (
          <Pressable
            accessibilityRole="link"
            className="flex-row items-center gap-3 rounded-xl px-3 py-3"
            key={link.url}
            onPress={() => void Linking.openURL(link.url)}
          >
            <Ionicons color={tintColor} name={link.icon} size={18} />
            <Text className="flex-1 text-sm text-neutral-800 dark:text-neutral-200">{link.label}</Text>
            <Ionicons color="#a3a3a3" name="open-outline" size={16} />
          </Pressable>
        ))}
      </Card>
    </ShellUiPage>
  )
}
