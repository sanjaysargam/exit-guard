import { Text, View } from 'react-native'

import type { RiskLevel } from '@/features/guard/data-access/guard-api'

// Inline colours (not utility classes) so they work in every component and both themes.
export const RISK_COLORS: Record<RiskLevel, { bg: string; fg: string; label: string; soft: string }> = {
  critical: { bg: '#dc2626', fg: '#ffffff', label: 'Critical', soft: 'rgba(220, 38, 38, 0.12)' },
  high: { bg: '#ea580c', fg: '#ffffff', label: 'High', soft: 'rgba(234, 88, 12, 0.12)' },
  low: { bg: '#059669', fg: '#ffffff', label: 'Low', soft: 'rgba(5, 150, 105, 0.12)' },
  medium: { bg: '#d97706', fg: '#ffffff', label: 'Medium', soft: 'rgba(217, 119, 6, 0.12)' },
}

export const RISK_LEVELS: RiskLevel[] = ['critical', 'high', 'medium', 'low']

export function isAtRisk(level: RiskLevel) {
  return level === 'critical' || level === 'high'
}

export function GuardUiRiskBadge({ level }: { level: RiskLevel }) {
  const c = RISK_COLORS[level]
  return (
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: c.bg }}>
      <Text className="text-xs font-bold" style={{ color: c.fg }}>
        {c.label}
      </Text>
    </View>
  )
}

/** Score bar: the risk score (0–100, critical from 60) as a filled track in the level's colour. */
export function GuardUiRiskMeter({ level, score }: { level: RiskLevel; score: number }) {
  const c = RISK_COLORS[level]
  const pct = Math.max(4, Math.min(100, score))
  return (
    <View className="gap-1">
      <View className="flex-row justify-between">
        <Text className="text-xs text-neutral-500">Risk score</Text>
        <Text className="text-xs font-semibold" style={{ color: c.bg }}>
          {Math.round(score)}/100
        </Text>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: c.soft, height: 6 }}>
        <View className="h-full rounded-full" style={{ backgroundColor: c.bg, height: 6, width: `${pct}%` }} />
      </View>
    </View>
  )
}
