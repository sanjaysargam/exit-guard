import {
  SeekerConnect,
  SeekerConnectError,
  type StoredAuthorization,
  type WalletAvailability,
} from '@solana-mobile/seeker-connect-react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { APP_IDENTITY } from '@/features/core/data-access/app-identity'

const AUTHORIZATION_KEY = ['seeker-authorization'] as const

// Exit Guard reads real holdings and swaps through Jupiter, which only exist on mainnet.
const CHAIN = 'solana:mainnet'

let configured: Promise<void> | null = null

/** Configures the native client once, on first use (it needs a mounted activity, not module scope). */
function ensureConfigured(): Promise<void> {
  configured ??= SeekerConnect.configure({ chain: CHAIN, identity: { ...APP_IDENTITY } }).catch((error: unknown) => {
    configured = null
    throw error
  })
  return configured
}

/** A user closing the Seeker progress overlay: a normal outcome, never shown as an error. */
export function isSeekerCancel(error: unknown): boolean {
  return error instanceof SeekerConnectError && error.code === 'cancelled'
}

/**
 * Seeker Connect: opens the Seeker's own wallet directly instead of a wallet chooser. Only
 * offered on certified devices; elsewhere `available` is false and the app uses plain MWA.
 *
 * "Connected" means a cached authorization exists. The SDK draws its own progress and error
 * dialogs, so callers only need to handle state, not show errors.
 */
export function useSeekerConnect() {
  const queryClient = useQueryClient()

  const availability = useQuery<WalletAvailability>({
    queryFn: async () => {
      try {
        await ensureConfigured()
        return await SeekerConnect.walletAvailability()
      } catch {
        // Native module missing (an old dev build) or not configurable: fall back to MWA.
        return 'none'
      }
    },
    queryKey: ['seeker-availability'],
    staleTime: Infinity,
  })
  const available = availability.data === 'certified'

  const authorization = useQuery<StoredAuthorization | null>({
    enabled: available,
    queryFn: async () => {
      await ensureConfigured()
      return SeekerConnect.restore()
    },
    queryKey: AUTHORIZATION_KEY,
    staleTime: Infinity,
  })

  const connect = useMutation({
    mutationFn: async () => {
      await ensureConfigured()
      return SeekerConnect.connect()
    },
    onError: () => {
      // A declined authorization wipes the SDK's cache; re-read it so the UI matches.
      void queryClient.invalidateQueries({ queryKey: AUTHORIZATION_KEY })
    },
    onSuccess: (auth) => queryClient.setQueryData(AUTHORIZATION_KEY, auth),
  })

  const disconnect = useMutation({
    mutationFn: () => SeekerConnect.disconnect(),
    onSuccess: () => queryClient.setQueryData(AUTHORIZATION_KEY, null),
  })

  return {
    account: authorization.data?.accounts[0] ?? null,
    available,
    connect,
    disconnect,
  }
}

/** Signs one serialized transaction with the Seeker wallet; returns the signed bytes. */
export async function seekerSignTransaction(transaction: Uint8Array): Promise<Uint8Array> {
  await ensureConfigured()
  const [signed] = await SeekerConnect.signTransactions([transaction])
  if (!signed) throw new Error('The wallet returned no signed transaction.')
  return signed
}
