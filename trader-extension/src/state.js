import { EVM_CHAINS } from './evm/chains.js';

function makeEvmSlice(chainCfg) {
  const firstQuote = chainCfg ? chainCfg.quoteTokens[0] : { symbol: 'BNB', address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', decimals: 18 };
  return {
    config: {},
    publicClient: null,
    v4PublicClient: null,
    walletClients: new Map(),
    walletBalances: new Map(),
    approvedTokens: new Set(),
    quoteToken: { ...firstQuote },
    quoteBalances: new Map(),
  };
}

const evmSlices = {};
const drafts = { sol: { buy: '', sell: '' } };
for (const k of Object.keys(EVM_CHAINS)) {
  evmSlices[k] = makeEvmSlice(EVM_CHAINS[k]);
  drafts[k] = { buy: '', sell: '' };
}

export const state = {
  tradeMode: 'buy',
  currentChain: 'bsc',
  embeddedMode: false,
  pendingEmbedTarget: null,
  amountDrafts: drafts,

  // shared — current chain's token/LP info (written by token-bsc or token-sol)
  tokenInfo: { decimals: 18, symbol: '', balance: 0n },
  lpInfo: { hasLP: false, isInternal: false, routeSource: 0 },
  tokenBalances: new Map(),

  // EVM multi-chain state.
  evm: evmSlices,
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
