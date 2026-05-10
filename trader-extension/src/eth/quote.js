import { encodePacked } from 'viem';
import { EVM_CHAINS } from '../evm/chains.js';
import { state } from '../state.js';
import { ZERO_ADDR } from '../constants.js';
import { QUOTER_V2_ABI, V2_ROUTER_ABI, V3_FACTORY_ABI } from './abi.js';

const FEE_TIERS = [100, 500, 3000, 10000];

async function v3Quote(client, cfg, tokenIn, tokenOut, amountIn, fee) {
  const pool = await client.readContract({
    address: cfg.v3Factory,
    abi: V3_FACTORY_ABI,
    functionName: 'getPool',
    args: [tokenIn, tokenOut, fee]
  }).catch(() => ZERO_ADDR);
  if (!pool || pool === ZERO_ADDR) return null;

  return client.simulateContract({
    address: cfg.v3QuoterV2,
    abi: QUOTER_V2_ABI,
    functionName: 'quoteExactInputSingle',
    args: [{ tokenIn, tokenOut, amountIn, fee, sqrtPriceLimitX96: 0n }]
  }).then(r => ({ kind: 'v3', fee, amountOut: r.result[0] }))
    .catch(() => null);
}

// Returns { kind: 'v3'|'v2', amountOut, fee?, path }
// path for v3 is bytes (encodePacked: tokenIn|fee|tokenOut)
// path for v2 is address[] [tokenIn, tokenOut]
export async function findBestQuote(chain, tokenIn, tokenOut, amountIn) {
  const cfg = EVM_CHAINS[chain];
  const client = state.evm[chain]?.publicClient;
  if (!cfg) throw new Error(`未配置链: ${chain}`);
  if (!client) throw new Error(`${chain} publicClient not initialized`);
  if (!cfg.v3QuoterV2 || !cfg.v3Factory || !cfg.v2Router) {
    throw new Error(`${chain} Uniswap config not initialized`);
  }

  const candidates = [];

  const v3Quotes = await Promise.all(
    FEE_TIERS.map(fee => v3Quote(client, cfg, tokenIn, tokenOut, amountIn, fee))
  );
  for (const q of v3Quotes) {
    if (q && q.amountOut > 0n) candidates.push(q);
  }

  try {
    const amounts = await client.readContract({
      address: cfg.v2Router,
      abi: V2_ROUTER_ABI,
      functionName: 'getAmountsOut',
      args: [amountIn, [tokenIn, tokenOut]]
    });
    if (amounts && amounts[1] > 0n) {
      candidates.push({ kind: 'v2', amountOut: amounts[1] });
    }
  } catch (_) {}

  if (candidates.length === 0) {
    throw new Error('未找到流动性池（V3/V2 均无）');
  }

  candidates.sort((a, b) => (a.amountOut > b.amountOut ? -1 : 1));
  const best = candidates[0];
  if (best.kind === 'v3') {
    best.path = encodePacked(['address', 'uint24', 'address'], [tokenIn, best.fee, tokenOut]);
  } else {
    best.path = [tokenIn, tokenOut];
  }
  return best;
}
