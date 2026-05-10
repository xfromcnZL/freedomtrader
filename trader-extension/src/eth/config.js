import { ETH_SENTINEL } from '../constants.js';

// ETH MAINNET
export const MAINNET_DEFAULT_RPC = 'https://eth.llamarpc.com';
export const MAINNET_RPCS = [
  'https://eth.llamarpc.com',
  'https://rpc.ankr.com/eth',
  'https://ethereum-rpc.publicnode.com',
  'https://eth-mainnet.public.blastapi.io',
  'https://cloudflare-eth.com',
  'https://rpc.flashbots.net',
];

// Uniswap V4 Universal Router (canonical, 2024-2025)
export const MAINNET_UNIVERSAL_ROUTER = '0x66a9893cC07D91D95644AEDD05D03f95e1dBA8Af';
// Permit2 (deterministic across chains)
export const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';

export const MAINNET_V3_QUOTER_V2 = '0x61fFE014bA17989E743c5F6cB21bF9697530B21e';
export const MAINNET_V3_FACTORY = '0x1F98431c8aD98523631AE4a59f267346ea31F984';
export const MAINNET_V2_FACTORY = '0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f';
export const MAINNET_V2_ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';

export const MAINNET_WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
export const MAINNET_USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
export const MAINNET_USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7';

export const MAINNET_QUOTE_TOKENS = [
  { symbol: 'ETH',  address: ETH_SENTINEL,   decimals: 18 },
  { symbol: 'USDC', address: MAINNET_USDC,   decimals: 6  },
  { symbol: 'USDT', address: MAINNET_USDT,   decimals: 6  },
];

// SEPOLIA TESTNET
export const SEPOLIA_DEFAULT_RPC = 'https://ethereum-sepolia-rpc.publicnode.com';
export const SEPOLIA_RPCS = [
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://sepolia.gateway.tenderly.co',
  'https://rpc.sepolia.org',
  'https://eth-sepolia.public.blastapi.io',
];

export const SEPOLIA_UNIVERSAL_ROUTER = '0x3A9D48AB9751398BbFa63ad67599Bb04e4BdF98b';
export const SEPOLIA_V3_QUOTER_V2 = '0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3';
export const SEPOLIA_V3_FACTORY = '0x0227628f3F023bb0B980b67D528571c95c6DaC1c';
export const SEPOLIA_V2_FACTORY = '0xF62c03E08ada871A0bEb309762E260a7a6a880E6';
export const SEPOLIA_V2_ROUTER = '0xeE567Fe1712Faf6149d80dA1E6934E354124CfE3';

export const SEPOLIA_WETH = '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14';
export const SEPOLIA_USDC = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';

export const SEPOLIA_QUOTE_TOKENS = [
  { symbol: 'ETH',  address: ETH_SENTINEL, decimals: 18 },
  { symbol: 'USDC', address: SEPOLIA_USDC, decimals: 6  },
];
