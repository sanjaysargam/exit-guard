import { getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { seekerSignTransaction, useSeekerConnect } from '@/features/seeker/data-access/use-seeker-connect'

export type GuardWalletSource = 'seeker' | 'mwa'

/**
 * The wallet Exit Guard acts for: a Seeker Connect authorization when there is one, else the
 * Mobile Wallet Adapter account. Both sign the same serialized transaction bytes.
 */
export function useGuardWallet() {
  const mwa = useMobileWallet()
  const seeker = useSeekerConnect()

  const source: GuardWalletSource | null = seeker.account ? 'seeker' : mwa.account ? 'mwa' : null
  const address = seeker.account?.address ?? mwa.account?.address ?? null

  async function signTransactionBytes(bytes: Uint8Array): Promise<Uint8Array> {
    if (source === 'seeker') return seekerSignTransaction(bytes)
    const signed = await mwa.signTransactions(getTransactionDecoder().decode(bytes))
    return new Uint8Array(getTransactionEncoder().encode(signed))
  }

  return { address, connectMwa: mwa.connect, seeker, signTransactionBytes, source }
}
