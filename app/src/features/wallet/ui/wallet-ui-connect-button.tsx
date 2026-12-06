import { Button, type ButtonRootProps } from 'heroui-native/button'
import { useToast } from 'heroui-native/toast'
import type { PropsWithChildren } from 'react'

import { formatError } from '@/features/wallet/util/format-error'

const WALLET_CONNECT_TOAST_ID = 'wallet-connect-error'

function getErrorCode(error: unknown) {
  if (error !== null && typeof error === 'object' && 'code' in error) {
    return String(error.code)
  }

  return ''
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  if (error !== null && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }

  return typeof error === 'string' ? error : ''
}

function isWalletConnectionCanceled(error: unknown) {
  const code = getErrorCode(error)
  const message = getErrorMessage(error)

  return (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'Session not established: Local association cancelled by user' ||
    message.includes('CancellationException') ||
    message.includes('Local association cancelled by user')
  )
}

function isWalletNotFound(error: unknown) {
  return (
    getErrorCode(error) === 'ERROR_WALLET_NOT_FOUND' || getErrorMessage(error).includes('Found no installed wallet')
  )
}

export function WalletUiConnectButton({
  children = 'Connect Wallet',
  connect,
  size,
  variant,
}: PropsWithChildren<{
  connect: () => Promise<unknown>
  size?: ButtonRootProps['size']
  variant?: ButtonRootProps['variant']
}>) {
  const { toast } = useToast()

  async function handleConnect() {
    try {
      toast.hide(WALLET_CONNECT_TOAST_ID)
      await connect()
    } catch (error) {
      const isCanceled = isWalletConnectionCanceled(error)
      const noWallet = !isCanceled && isWalletNotFound(error)

      toast.show({
        actionLabel: 'Try again',
        description: isCanceled
          ? 'The wallet connection request was dismissed before authorization completed.'
          : noWallet
            ? 'Install a Solana wallet app such as Phantom or Solflare, then try again.'
            : formatError(error),
        duration: 'persistent',
        id: WALLET_CONNECT_TOAST_ID,
        label: isCanceled
          ? 'Wallet connection canceled'
          : noWallet
            ? 'No Solana wallet found'
            : 'Could not connect wallet',
        onActionPress: ({ hide }) => {
          hide(WALLET_CONNECT_TOAST_ID)
          void handleConnect()
        },
        placement: 'bottom',
        variant: isCanceled || noWallet ? 'warning' : 'danger',
      })
    }
  }

  return (
    <Button size={size} variant={variant} onPress={() => void handleConnect()}>
      {children}
    </Button>
  )
}
