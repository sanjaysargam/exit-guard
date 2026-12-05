import { useCallback, useState } from 'react'
import { createMMKV } from 'react-native-mmkv'

// A wallet the user watches without connecting it (read-only triage).
// Persisted so it survives app restarts.
const storage = createMMKV({ id: 'exit-guard' })
const KEY = 'watched-wallet'

// Base58, 32–44 chars. The backend validates again.
export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function useWatchedWallet() {
  const [watched, setWatchedState] = useState<string | null>(() => storage.getString(KEY) ?? null)

  const setWatched = useCallback((address: string | null) => {
    if (address) storage.set(KEY, address)
    else storage.remove(KEY)
    setWatchedState(address)
  }, [])

  return { setWatched, watched }
}
