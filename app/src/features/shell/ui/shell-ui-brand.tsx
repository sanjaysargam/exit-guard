import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react'
import { useId, useState } from 'react'
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

/** Exit Guard's brand gradient: shield blue into violet. */
export const BRAND = {
  from: '#1D4ED8',
  primary: '#208AEF',
  soft: 'rgba(32, 138, 239, 0.12)',
  to: '#7C3AED',
  /** Text and icons on the gradient. */
  onGradient: '#FFFFFF',
  onGradientMuted: 'rgba(255, 255, 255, 0.78)',
  /** Translucent white fill for chips and bubbles on the gradient. */
  glass: 'rgba(255, 255, 255, 0.16)',
} as const

export type IconName = ComponentProps<typeof Ionicons>['name']

const RADIUS = 24

/**
 * A card filled with the brand gradient, with two soft glow circles for depth. Drawn with
 * react-native-svg, so it needs no extra native module. Put white text inside.
 */
export function ShellUiGradientCard({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  // Unique ids: several gradient cards can be mounted at once (tabs stay alive).
  const id = useId().replace(/:/g, '')
  // Explicit pixel sizes: on Fabric a percentage-sized Svg keeps its first layout and
  // does not grow when the card's content does.
  const [size, setSize] = useState({ height: 0, width: 0 })
  const { height, width } = size
  return (
    <View
      onLayout={(e) => {
        const { height: h, width: w } = e.nativeEvent.layout
        if (h !== height || w !== width) setSize({ height: h, width: w })
      }}
      style={[{ backgroundColor: BRAND.from, borderRadius: RADIUS, overflow: 'hidden' }, style]}
    >
      {width > 0 ? (
        <Svg height={height} style={StyleSheet.absoluteFill} width={width}>
          <Defs>
            <LinearGradient id={`g${id}`} x1="0" x2="1" y1="0" y2="1">
              <Stop offset="0" stopColor={BRAND.from} />
              <Stop offset="1" stopColor={BRAND.to} />
            </LinearGradient>
          </Defs>
          <Rect fill={`url(#g${id})`} height={height} width={width} />
          <Circle cx={width * 0.92} cy={height * 0.08} fill="#FFFFFF" fillOpacity={0.1} r={90} />
          <Circle cx={width * 0.04} cy={height} fill="#FFFFFF" fillOpacity={0.07} r={120} />
        </Svg>
      ) : null}
      <View style={{ gap: 14, padding: 20 }}>{children}</View>
    </View>
  )
}

/** A round, softly tinted backdrop for an icon. */
export function ShellUiIconBubble({
  background = BRAND.soft,
  color = BRAND.primary,
  icon,
  size = 40,
}: {
  background?: string
  color?: string
  icon: IconName
  size?: number
}) {
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: background,
        borderRadius: size / 2,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
    >
      <Ionicons color={color} name={icon} size={Math.round(size * 0.5)} />
    </View>
  )
}

/** Small uppercase heading above a group of cards. */
export function ShellUiSectionTitle({ children, right }: PropsWithChildren<{ right?: ReactNode }>) {
  return (
    <View className="flex-row items-center px-1">
      <Text className="flex-1 text-xs font-bold uppercase tracking-widest text-neutral-500">{children}</Text>
      {right}
    </View>
  )
}

/** Centered icon, title and body for a screen with nothing to show yet; actions go in children. */
export function ShellUiEmptyState({
  body,
  children,
  icon,
  title,
}: PropsWithChildren<{ body: string; icon: IconName; title: string }>) {
  return (
    <View className="items-center gap-4 py-6">
      <ShellUiIconBubble icon={icon} size={88} />
      <View className="items-center gap-2">
        <Text className="text-center text-2xl font-bold text-neutral-900 dark:text-white">{title}</Text>
        <Text className="text-center text-base leading-6 text-neutral-500">{body}</Text>
      </View>
      {children ? <View className="w-full gap-3">{children}</View> : null}
    </View>
  )
}
