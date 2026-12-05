import Constants from 'expo-constants'
import {
  AndroidImportance,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications'
import { Platform } from 'react-native'

import type { GuardAlert } from '@/features/guard/data-access/guard-api'

/** Must match ALERT_CHANNEL_ID on the backend and defaultChannel in app.json. */
export const ALERT_CHANNEL_ID = 'exit-alerts'

// Show alerts as banners even while the app is open: a rug warning should never be silent.
setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export type PushSetup =
  | { status: 'push'; token: string }
  /** Notifications allowed, but no Expo push token (no EAS project id or Firebase config yet). */
  | { status: 'local'; reason: string }
  | { status: 'denied' }

async function ensureChannel() {
  if (Platform.OS !== 'android') return
  await setNotificationChannelAsync(ALERT_CHANNEL_ID, {
    importance: AndroidImportance.MAX,
    lightColor: '#DC2626',
    name: 'Rug alerts',
    vibrationPattern: [0, 250, 150, 250],
  })
}

/** Asks for notification permission and tries to get an Expo push token. */
export async function setUpNotifications(): Promise<PushSetup> {
  // Android 13+ only shows the permission prompt once a channel exists.
  await ensureChannel()
  const current = await getPermissionsAsync()
  const granted = current.granted || (await requestPermissionsAsync()).granted
  if (!granted) return { status: 'denied' }

  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId
  if (!projectId) return { reason: 'No EAS project id configured', status: 'local' }
  try {
    const { data } = await getExpoPushTokenAsync({ projectId })
    return { status: 'push', token: data }
  } catch (e) {
    // Usually a missing google-services.json (Firebase) in the build.
    return { reason: e instanceof Error ? e.message : String(e), status: 'local' }
  }
}

/** Fallback when there is no push token: show an alert the app saw while polling the feed. */
export async function showLocalAlert(alert: GuardAlert) {
  await scheduleNotificationAsync({
    content: {
      body: alert.body,
      data: { kind: alert.kind, mint: alert.mint, wallet: alert.wallet },
      title: alert.severity === 'critical' ? `🚨 ${alert.title}` : alert.title,
    },
    trigger: Platform.OS === 'android' ? { channelId: ALERT_CHANNEL_ID } : null,
  })
}
