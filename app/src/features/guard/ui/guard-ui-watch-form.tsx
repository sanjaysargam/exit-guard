import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { fetchSampleWallet } from '@/features/guard/data-access/guard-api'
import { SOLANA_ADDRESS } from '@/features/guard/data-access/use-watched-wallet'
import { formatError } from '@/features/wallet/util/format-error'

export function GuardUiWatchForm({ onWatch }: { onWatch: (address: string) => void }) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)
  const address = draft.trim()

  const submit = () => {
    if (!SOLANA_ADDRESS.test(address)) {
      setError('That does not look like a Solana address')
      return
    }
    setError(null)
    onWatch(address)
  }

  const trySample = async () => {
    setLoadingSample(true)
    setError(null)
    try {
      onWatch(await fetchSampleWallet())
    } catch (e) {
      setError(formatError(e))
    } finally {
      setLoadingSample(false)
    }
  }

  return (
    <View className="gap-3">
      <Text className="text-base font-semibold text-neutral-900 dark:text-white">Watch any wallet</Text>
      <Text className="text-sm text-neutral-500">
        Paste a Solana address to check its holdings. Read-only, no signing.
      </Text>
      <Input
        autoCapitalize="none"
        autoCorrect={false}
        isInvalid={error !== null}
        onChangeText={(value) => {
          setDraft(value)
          setError(null)
        }}
        onSubmitEditing={submit}
        placeholder="Wallet address"
        returnKeyType="go"
        value={draft}
      />
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      <View className="flex-row gap-3">
        <Button className="flex-1" isDisabled={address.length === 0} onPress={submit} variant="secondary">
          <Button.Label>Watch</Button.Label>
        </Button>
        <Button className="flex-1" isDisabled={loadingSample} onPress={() => void trySample()} variant="outline">
          <Button.Label>{loadingSample ? 'Finding…' : 'Try a live wallet'}</Button.Label>
        </Button>
      </View>
    </View>
  )
}
