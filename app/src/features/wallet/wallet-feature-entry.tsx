import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { ShellUiEmptyState } from '@/features/shell/ui/shell-ui-brand'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage centered={!account}>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <ShellUiEmptyState
          body="See your SOL balance, your .skr name, Seeker verification and recent activity."
          icon="wallet-outline"
          title="Your wallet"
        >
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        </ShellUiEmptyState>
      )}
    </ShellUiPage>
  )
}
