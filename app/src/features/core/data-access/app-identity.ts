/**
 * How Exit Guard names itself in a wallet's consent sheet, for both Mobile Wallet Adapter and
 * Seeker Connect. The uri must be HTTPS: wallets show its host, and the Seeker wallet ends the
 * session for a custom scheme.
 */
export const APP_IDENTITY = {
  name: 'Exit Guard',
  uri: 'https://github.com/sanjaysargam/exit-guard',
} as const
