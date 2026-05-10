import { bsc, mainnet, sepolia } from 'viem/chains';
import * as bscCfg from '../bsc/config.js';
import * as ethCfg from '../eth/config.js';

export const EVM_CHAINS = {
  bsc: {
    key: 'bsc',
    label: 'BSC',
    viemChain: bsc,
    rpcs: bscCfg.BSC_RPCS,
    defaultRpc: bscCfg.DEFAULT_RPC,
    nativeSymbol: 'BNB',
    wrapped: bscCfg.WBNB,
    quoteTokens: bscCfg.QUOTE_TOKENS,
    routerKind: 'freedom',
    rpcStorageKey: 'rpcUrl',
    isTestnet: false,
  },
  eth: {
    key: 'eth',
    label: 'ETH',
    viemChain: mainnet,
    rpcs: ethCfg.MAINNET_RPCS,
    defaultRpc: ethCfg.MAINNET_DEFAULT_RPC,
    nativeSymbol: 'ETH',
    wrapped: ethCfg.MAINNET_WETH,
    quoteTokens: ethCfg.MAINNET_QUOTE_TOKENS,
    routerKind: 'universal',
    universalRouter: ethCfg.MAINNET_UNIVERSAL_ROUTER,
    permit2: ethCfg.PERMIT2,
    v3QuoterV2: ethCfg.MAINNET_V3_QUOTER_V2,
    v3Factory: ethCfg.MAINNET_V3_FACTORY,
    v2Factory: ethCfg.MAINNET_V2_FACTORY,
    v2Router: ethCfg.MAINNET_V2_ROUTER,
    rpcStorageKey: 'ethRpcUrl',
    isTestnet: false,
  },
  sepolia: {
    key: 'sepolia',
    label: 'Sepolia',
    viemChain: sepolia,
    rpcs: ethCfg.SEPOLIA_RPCS,
    defaultRpc: ethCfg.SEPOLIA_DEFAULT_RPC,
    nativeSymbol: 'sepETH',
    wrapped: ethCfg.SEPOLIA_WETH,
    quoteTokens: ethCfg.SEPOLIA_QUOTE_TOKENS,
    routerKind: 'universal',
    universalRouter: ethCfg.SEPOLIA_UNIVERSAL_ROUTER,
    permit2: ethCfg.PERMIT2,
    v3QuoterV2: ethCfg.SEPOLIA_V3_QUOTER_V2,
    v3Factory: ethCfg.SEPOLIA_V3_FACTORY,
    v2Factory: ethCfg.SEPOLIA_V2_FACTORY,
    v2Router: ethCfg.SEPOLIA_V2_ROUTER,
    rpcStorageKey: 'sepoliaRpcUrl',
    isTestnet: true,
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
