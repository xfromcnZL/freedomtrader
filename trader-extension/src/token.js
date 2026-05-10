import { state } from './state.js';
import { detectBscToken } from './bsc/token.js';
import { detectEthToken } from './eth/token.js';
import { detectSolToken } from './sol/token.js';

export { detectSolToken } from './sol/token.js';
export { detectBscToken } from './bsc/token.js';
export { detectEthToken } from './eth/token.js';

export async function detectToken(addr) {
  if (state.currentChain === 'sol') return detectSolToken(addr);
  if (state.currentChain === 'eth' || state.currentChain === 'sepolia') return detectEthToken(addr, state.currentChain);
  return detectBscToken(addr);
}
