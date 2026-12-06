import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import { Card } from 'heroui-native/card'
import type { ComponentProps } from 'react'
import { Pressable, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiIconBubble, ShellUiSectionTitle } from '@/features/shell/ui/shell-ui-brand'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

type ToolIcon = ComponentProps<typeof Ionicons>['name']
type ToolItem = {
  description: string
  href: `/tools/${string}`
  icon: ToolIcon
  id: string
  summary: string
  title: string
}

const toolItems = [
  {
    description: 'Run the example wallet requests for signing in, signing messages, and sending transactions.',
    href: '/tools/wallet-actions',
    icon: 'wallet-outline',
    id: 'wallet-actions',
    summary: 'Wallet examples for signing in, signing messages, and sending transactions.',
    title: 'Wallet actions',
  },
] as const satisfies readonly ToolItem[]

export function ToolsFeatureEntry() {
  const { tintColor } = useTheme()

  return (
    <ShellUiPage>
      <ShellUiSectionTitle>Developer tools</ShellUiSectionTitle>
      {toolItems.map((item) => (
        <Link asChild href={item.href} key={item.id}>
          <Pressable accessibilityRole="button">
            <Card className="flex-row items-center gap-4 p-4">
              <ShellUiIconBubble icon={item.icon} size={48} />
              <View className="flex-1 gap-1">
                <Card.Title className="text-lg font-bold">{item.title}</Card.Title>
                <Card.Description className="leading-relaxed">{item.description}</Card.Description>
              </View>
              <Ionicons color={tintColor} name="chevron-forward" size={18} />
            </Card>
          </Pressable>
        </Link>
      ))}
    </ShellUiPage>
  )
}
