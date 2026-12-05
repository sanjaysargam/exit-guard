import { Text, View } from 'react-native'

import type { RiskLevel } from '@/features/guard/data-access/guard-api'

const STYLES: Record<RiskLevel, { box: string; text: string; label: string }> = {
  critical: { box: 'bg-red-600', label: 'Critical', text: 'text-white' },
  high: { box: 'bg-orange-500', label: 'High', text: 'text-white' },
  low: { box: 'bg-emerald-600', label: 'Low', text: 'text-white' },
  medium: { box: 'bg-amber-400', label: 'Medium', text: 'text-black' },
}

export function GuardUiRiskBadge({ level }: { level: RiskLevel }) {
  const s = STYLES[level]
  return (
    <View className={`rounded-full px-2.5 py-1 ${s.box}`}>
      <Text className={`text-xs font-bold ${s.text}`}>{s.label}</Text>
    </View>
  )
}
