import { bsc } from 'viem/chains';
import * as bscCfg from '../bsc/config.js';

export const EVM_CHAINS = {
  bsc: {
    key: 'bsc',
    viemChain: bsc,
    rpcs: bscCfg.BSC_RPCS,
    defaultRpc: bscCfg.DEFAULT_RPC,
    nativeSymbol: 'BNB',
    wrapped: bscCfg.WBNB,
    quoteTokens: bscCfg.QUOTE_TOKENS,
    routerKind: 'freedom',
  },
};

export function getEvmChain(key) {
  return EVM_CHAINS[key];
}

export function isEvm(key) {
  return key in EVM_CHAINS;
}

export function evmChainKeys() {
  return Object.keys(EVM_CHAINS);
}
