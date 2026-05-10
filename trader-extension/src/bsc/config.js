import { ETH_SENTINEL } from '../constants.js';

export const DEFAULT_RPC = 'https://bsc-dataseed.bnbchain.org';

export const BSC_RPCS = [
  'https://bsc-dataseed.bnbchain.org',
  'https://bsc-dataseed1.bnbchain.org',
  'https://bsc-dataseed2.bnbchain.org',
  'https://bsc-dataseed3.bnbchain.org',
  'https://bsc-dataseed4.bnbchain.org',
  'https://bsc.publicnode.com',
  'https://bsc-dataseed1.defibit.io',
  'https://bsc-dataseed1.ninicoin.io',
];

export const FREEDOM_ROUTER = '0xCd4D70bb991289b5A8522adB93Cd3C4b93B4Dceb';
export const TOKEN_MANAGER_V2 = '0x5c952063c7fc8610FFDB798152D69F0B9550762b';
export const HELPER3 = '0xF251F83e40a78868FcfA3FA4599Dad6494E46034';
export const FLAP_PORTAL = '0xe2cE6ab80874Fa9Fa2aAE65D277Dd6B8e65C9De0';
export const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
export const USDC = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d';
export const USDT = '0x55d398326f99059fF775485246999027B3197955';
export const QUOTE_TOKENS = [
  { symbol: 'BNB', address: ETH_SENTINEL, decimals: 18 },
  { symbol: 'USDT', address: USDT, decimals: 18 },
  { symbol: 'USDC', address: USDC, decimals: 18 },
];
