// Sends alerts through the Expo Push Service, which delivers to Android via FCM.
// Docs: docs.expo.dev/push-notifications/sending-notifications

import type { Alert } from './alerts.ts'

const PUSH_URL = 'https://exp.host/--/api/v2/push/send'
const CHUNK = 100

/** Must match the channel id the app creates. */
export const ALERT_CHANNEL_ID = 'exit-alerts'

export const EXPO_PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/

interface PushTicket {
  status: 'ok' | 'error'
  message?: string
  details?: { error?: string }
}

/**
 * Pushes each alert to every token. Returns the tokens Expo says are no longer registered,
 * so the caller can drop them.
 */
export async function sendAlertPushes(tokens: string[], alerts: Alert[]): Promise<string[]> {
  const messages = tokens.flatMap((to) =>
    alerts.map((a) => ({
      body: a.body,
      channelId: ALERT_CHANNEL_ID,
      data: { kind: a.kind, mint: a.mint, wallet: a.wallet },
      priority: 'high',
      sound: 'default',
      title: a.severity === 'critical' ? `🚨 ${a.title}` : a.title,
      to,
    })),
  )
  const dead = new Set<string>()
  const headers: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' }
  if (process.env.EXPO_ACCESS_TOKEN) headers.authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`

  for (let i = 0; i < messages.length; i += CHUNK) {
    const chunk = messages.slice(i, i + CHUNK)
    const res = await fetch(PUSH_URL, { body: JSON.stringify(chunk), headers, method: 'POST' })
    const body = (await res.json().catch(() => null)) as { data?: PushTicket[] } | null
    if (!res.ok || !body?.data) {
      console.error(`Expo push failed: HTTP ${res.status}`)
      continue
    }
    body.data.forEach((ticket, j) => {
      if (ticket.status === 'error') {
        const msg = chunk[j]
        if (ticket.details?.error === 'DeviceNotRegistered' && msg) dead.add(msg.to)
        else console.error(`Expo push error: ${ticket.message ?? ticket.details?.error}`)
      }
    })
  }
  return [...dead]
}
