import { state } from './state.js';
import { detectBscToken } from './bsc/token.js';
import { detectSolToken } from './sol/token.js';

export { detectSolToken } from './sol/token.js';
export { detectBscToken } from './bsc/token.js';

export async function detectToken(addr) {
  if (state.currentChain === 'sol') return detectSolToken(addr);
  return detectBscToken(addr);
}
