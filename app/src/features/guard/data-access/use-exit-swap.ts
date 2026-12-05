import { getBase64Decoder, getBase64Encoder, getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { executeExit, type ExitTarget, fetchExitOrder } from '@/features/guard/data-access/guard-api'

export interface ExitParams {
  inputMint: string
  /** Raw (smallest-unit) amount to sell. */
  amount: string
  taker: string
  target: ExitTarget
}

/** Raw amount for a percentage of the balance, using BigInt so large supplies stay exact. */
export function exitAmount(balanceRaw: string, percent: number): string {
  if (!/^[0-9]+$/.test(balanceRaw)) return '0'
  return ((BigInt(balanceRaw) * BigInt(percent)) / 100n).toString()
}

/** Preview quote. Refreshed every 20s; Jupiter's keyless limit is 0.5 requests per second. */
export function useExitQuote(params: ExitParams, enabled: boolean) {
  return useQuery({
    enabled: enabled && params.amount !== '0',
    queryFn: () => fetchExitOrder(params),
    queryKey: ['exit-quote', params],
    refetchInterval: 20_000,
    retry: false,
    staleTime: 15_000,
  })
}

/**
 * Fetches a fresh order (a preview quote may have expired), has the wallet sign it over
 * Mobile Wallet Adapter, then hands it to Jupiter through the backend to land on-chain.
 */
export function useExitSwap(walletAddress: string) {
  const { signTransactions } = useMobileWallet()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: ExitParams) => {
      const order = await fetchExitOrder(params)
      if (!order.transaction || !order.requestId) {
        throw new Error(order.errorMessage ?? 'Jupiter could not build this swap. Try again shortly.')
      }
      const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(order.transaction))
      const signed = await signTransactions(transaction)
      const signedBase64 = getBase64Decoder().decode(getTransactionEncoder().encode(signed))
      const result = await executeExit(signedBase64, order.requestId)
      if (result.status !== 'Success' || !result.signature) {
        throw new Error(result.error ?? `Swap failed${result.code === null ? '' : ` (code ${result.code})`}`)
      }
      return { ...result, signature: result.signature, target: params.target }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['wallet-triage', walletAddress] })
    },
  })
}
