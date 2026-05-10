function makeEvmSlice() {
  return {
    config: {},
    publicClient: null,
    v4PublicClient: null,
    walletClients: new Map(),
    walletBalances: new Map(),
    approvedTokens: new Set(),
    quoteToken: { symbol: 'BNB', address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', decimals: 18 },
    quoteBalances: new Map(),
  };
}

export const state = {
  tradeMode: 'buy',
  currentChain: 'bsc',
  embeddedMode: false,
  pendingEmbedTarget: null,
  amountDrafts: {
    bsc: { buy: '', sell: '' },
    sol: { buy: '', sell: '' },
  },

  // shared — current chain's token/LP info (written by token-bsc or token-sol)
  tokenInfo: { decimals: 18, symbol: '', balance: 0n },
  lpInfo: { hasLP: false, isInternal: false, routeSource: 0 },
  tokenBalances: new Map(),

  // EVM multi-chain state. This batch registers BSC only.
  evm: { bsc: makeEvmSlice() },
  evmWallets: [],
  evmActiveWalletIds: [],

  // SOL
  solConfig: { slippage: 25, buyAmount: 0.1, priorityFee: 100000, jitoTip: 100000, rpcUrl: '' },
  solWallets: [],
  solActiveWalletIds: [],
  solAddresses: new Map(),
  solWalletBalances: new Map(),
};

export function activeEvm() {
  const slice = state.evm[state.currentChain];
  if (!slice) {
    return null;
  }
  return slice;
}

export function isEvmChain() {
  return state.currentChain in state.evm;
}
