import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createMMKV, useMMKVString } from 'react-native-mmkv'

import {
  fetchAlerts,
  type GuardAlert,
  subscribeAlerts,
  unsubscribeAlerts,
} from '@/features/guard/data-access/guard-api'
import { type PushSetup, setUpNotifications, showLocalAlert } from '@/features/guard/data-access/notifications'

const storage = createMMKV({ id: 'exit-guard-alerts' })

interface SavedState {
  /** Push token used when subscribing, so unsubscribe removes the same entry. */
  pushToken: string | null
  status: PushSetup['status']
  /** Newest alert id already shown, so the local fallback never repeats one. */
  lastSeenId: string | null
}

const keyFor = (wallet: string) => `alerts:${wallet}`

function load(wallet: string): SavedState | null {
  const raw = storage.getString(keyFor(wallet))
  return raw ? (JSON.parse(raw) as SavedState) : null
}

function save(wallet: string, state: SavedState | null) {
  if (state) storage.set(keyFor(wallet), JSON.stringify(state))
  else storage.remove(keyFor(wallet))
}

/**
 * Alert subscription and feed for one wallet. Subscribing registers the device's Expo push
 * token with the backend watcher; with no token (no Firebase yet) the app falls back to
 * showing new feed alerts as local notifications while it is open.
 */
export function useAlerts(wallet: string) {
  const queryClient = useQueryClient()
  // Subscribed read: re-renders whenever this key is written, including from notifyNew.
  const [raw] = useMMKVString(keyFor(wallet), storage)
  const saved = raw ? (JSON.parse(raw) as SavedState) : null
  const update = (next: SavedState | null) => save(wallet, next)

  const feed = useQuery({
    queryFn: async () => {
      const result = await fetchAlerts(wallet)
      // The backend's store is not persistent on free hosting; re-register if it forgot us.
      const current = load(wallet)
      if (current && !result.watching) await subscribeAlerts(wallet, current.pushToken).catch(() => undefined)
      notifyNew(wallet, result.alerts)
      return result
    },
    queryKey: ['alerts', wallet],
    refetchInterval: saved ? 60_000 : false,
  })

  const enable = useMutation({
    mutationFn: async () => {
      const setup = await setUpNotifications()
      const pushToken = setup.status === 'push' ? setup.token : null
      await subscribeAlerts(wallet, pushToken)
      return { pushToken, setup }
    },
    onSuccess: ({ pushToken, setup }) => {
      update({ lastSeenId: feed.data?.alerts[0]?.id ?? null, pushToken, status: setup.status })
      void queryClient.invalidateQueries({ queryKey: ['alerts', wallet] })
    },
  })

  const disable = useMutation({
    mutationFn: () => unsubscribeAlerts(wallet, saved?.pushToken ?? null),
    onSuccess: () => {
      update(null)
      void queryClient.invalidateQueries({ queryKey: ['alerts', wallet] })
    },
  })

  return {
    alerts: feed.data?.alerts ?? [],
    disable,
    enable,
    enabled: saved !== null,
    feed,
    status: saved?.status ?? null,
  }
}

/**
 * Local fallback when the device has no push token: show feed alerts newer than the last
 * one seen. With push on, the backend already delivered them, so only the marker moves.
 */
function notifyNew(wallet: string, alerts: GuardAlert[]) {
  const saved = load(wallet)
  const newestId = alerts[0]?.id ?? null
  if (!saved || newestId === null || newestId === saved.lastSeenId) return
  if (saved.status === 'local') {
    const seenAt = saved.lastSeenId === null ? -1 : alerts.findIndex((a) => a.id === saved.lastSeenId)
    const fresh = seenAt === -1 ? alerts.slice(0, 3) : alerts.slice(0, seenAt)
    for (const a of [...fresh].reverse()) void showLocalAlert(a)
  }
  save(wallet, { ...saved, lastSeenId: newestId })
}
