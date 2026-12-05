import { useQuery } from '@tanstack/react-query'

import { fetchTriage } from '@/features/guard/data-access/guard-api'

export function useWalletTriage(address: string) {
  return useQuery({
    queryFn: () => fetchTriage(address),
    queryKey: ['wallet-triage', address],
    staleTime: 60 * 1000,
  })
}
