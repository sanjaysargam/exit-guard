import { useState } from 'react'
import { Image, Text, View } from 'react-native'

import type { RiskLevel } from '@/features/guard/data-access/guard-api'
import { RISK_COLORS } from '@/features/guard/ui/guard-ui-risk-badge'

const SIZE = 40

/** Token logo, or its first letter on the risk colour when there is no logo or it fails to load. */
export function GuardUiTokenAvatar({ imageUrl, level, symbol }: { imageUrl: string | null; level: RiskLevel; symbol: string }) {
  const [failed, setFailed] = useState(false)
  const c = RISK_COLORS[level]

  if (imageUrl && !failed) {
    return (
      <Image
        onError={() => setFailed(true)}
        source={{ uri: imageUrl }}
        style={{ backgroundColor: c.soft, borderRadius: SIZE / 2, height: SIZE, width: SIZE }}
      />
    )
  }
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: c.soft,
        borderRadius: SIZE / 2,
        height: SIZE,
        justifyContent: 'center',
        width: SIZE,
      }}
    >
      <Text style={{ color: c.bg, fontSize: 16, fontWeight: '700' }}>{(symbol || '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  )
}
