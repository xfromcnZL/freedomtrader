import { parseUnits } from 'viem';
import { EVM_CHAINS } from '../evm/chains.js';
import { ERC20_ABI } from '../constants.js';
import { evmWriteContract } from '../crypto.js';
import { state } from '../state.js';
import { $, getTradeAmountDecimals, normalizeAmount } from '../utils.js';
import { findBestQuote } from './quote.js';
import {
  ADDRESS_THIS,
  CMD,
  MSG_SENDER,
  encodeCommands,
  encodeUnwrapWeth,
  encodeV2SwapExactIn,
  encodeV3SwapExactIn,
  encodeWrapEth
} from './encode.js';
import { PERMIT2_ABI, UNIVERSAL_ROUTER_ABI } from './abi.js';

const APPROVE_KEY = 'evmApprovedTokens';
const MAX_UINT160 = (1n << 160n) - 1n;
const MAX_UINT256 = (1n << 256n) - 1n;
const ERC20_APPROVED_THRESHOLD = 1n << 200n;
const approvalInFlight = new Map();

function makeApproveKey(chain, owner, token, spender) {
  return `${chain}:${owner}:${token}:${spender}`.toLowerCase();
}

function gasPriceWei(gasGwei) {
  return parseUnits(String(gasGwei || 5), 9);
}

function isAddress(value) {
  return /^0x[a-fA-F0-9]{40}$/.test(String(value || ''));
}

function getChain(opts = {}) {
  return opts.chain || state.currentChain;
}

function getSlippage(opts = {}, fallback = 15) {
  if (opts.slippagePct != null) return Number(opts.slippagePct);
  const raw = parseFloat($('slippage')?.value);
  return Number.isFinite(raw) ? raw : fallback;
}

function calcMinOut(amountOut, slippagePct) {
  const bps = Math.max(0, Math.min(10000, Math.floor(Number(slippagePct || 0) * 100)));
  return (amountOut * BigInt(10000 - bps)) / 10000n;
}

function persistApprovedTokens() {
  const all = [];
  for (const chain of Object.keys(state.evm)) {
    for (const key of state.evm[chain].approvedTokens) all.push(key);
  }
  chrome.storage.local.set({ [APPROVE_KEY]: all });
}

function markApproved(chain, key) {
  state.evm[chain].approvedTokens.add(key);
  persistApprovedTokens();
}

async function withApprovalLock(key, run) {
  const pending = approvalInFlight.get(key);
  if (pending) return pending;
  const promise = run();
  approvalInFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    approvalInFlight.delete(key);
  }
}

async function ensureErc20Approved(chain, walletId, owner, token, spender, gasGwei) {
  const evm = state.evm[chain];
  const key = makeApproveKey(chain, owner, token, spender);
  if (evm.approvedTokens.has(key)) return;

  await withApprovalLock(key, async () => {
    if (evm.approvedTokens.has(key)) return;

    const allowance = await evm.publicClient.readContract({
      address: token,
      abi: ERC20_ABI,
      functionName: 'allowance',
      args: [owner, spender]
    });
    if (allowance >= ERC20_APPROVED_THRESHOLD) {
      markApproved(chain, key);
      return;
    }

    const res = await evmWriteContract(chain, walletId, {
      address: token,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [spender, MAX_UINT256],
      gas: 80000n,
      gasPrice: gasPriceWei(gasGwei)
    });
    await evm.publicClient.waitForTransactionReceipt({ hash: res.txHash, timeout: 120000 });
    markApproved(chain, key);
  });
}

async function ensurePermit2Approved(chain, walletId, owner, token, spender, gasGwei, minAllowance) {
  const evm = state.evm[chain];
  const cfg = EVM_CHAINS[chain];
  const key = makeApproveKey(chain, owner, token, `permit2:${spender}`);
  if (evm.approvedTokens.has(key)) return;

  await withApprovalLock(key, async () => {
    if (evm.approvedTokens.has(key)) return;

    const [amount, expiration] = await evm.publicClient.readContract({
      address: cfg.permit2,
      abi: PERMIT2_ABI,
      functionName: 'allowance',
      args: [owner, token, spender]
    });
    const now = Math.floor(Date.now() / 1000);
    if (amount >= minAllowance && Number(expiration) > now + 60) {
      markApproved(chain, key);
      return;
    }

    const exp = BigInt(now + 365 * 24 * 3600);
    const res = await evmWriteContract(chain, walletId, {
      address: cfg.permit2,
      abi: PERMIT2_ABI,
      functionName: 'approve',
      args: [token, spender, MAX_UINT160, exp],
      gas: 80000n,
      gasPrice: gasPriceWei(gasGwei)
    });
    await evm.publicClient.waitForTransactionReceipt({ hash: res.txHash, timeout: 120000 });
    markApproved(chain, key);
  });
}

function buildSwapInput(best, recipient, amountIn, minOut, payerIsUser) {
  if (best.kind === 'v3') {
    return {
      cmd: CMD.V3_SWAP_EXACT_IN,
      input: encodeV3SwapExactIn(recipient, amountIn, minOut, best.path, payerIsUser)
    };
  }
  return {
    cmd: CMD.V2_SWAP_EXACT_IN,
    input: encodeV2SwapExactIn(recipient, amountIn, minOut, best.path, payerIsUser)
  };
}

export async function quoteBuy(chain, token, ethAmountStr, slippagePct = 1) {
  const cfg = EVM_CHAINS[chain];
  const amountIn = parseUnits(ethAmountStr, 18);
  const best = await findBestQuote(chain, cfg.wrapped, token, amountIn);
  return {
    kind: best.kind,
    fee: best.fee,
    amountIn,
    amountOut: best.amountOut,
    minOut: calcMinOut(best.amountOut, slippagePct)
  };
}

export async function quoteSell(chain, token, tokenAmount, slippagePct = 1) {
  const cfg = EVM_CHAINS[chain];
  const amountIn = BigInt(tokenAmount);
  const best = await findBestQuote(chain, token, cfg.wrapped, amountIn);
  return {
    kind: best.kind,
    fee: best.fee,
    amountIn,
    amountOut: best.amountOut,
    minOut: calcMinOut(best.amountOut, slippagePct)
  };
}

function parseBuyArgs(walletId, arg1, arg2, arg3, arg4, arg5) {
  if (isAddress(arg2)) {
    return {
      walletId,
      ownerAddress: arg1,
      token: arg2,
      amountStr: arg3,
      gasPrice: arg5?.gasPrice,
      opts: { ...(arg5 || {}), slippagePct: arg4 }
    };
  }
  return {
    walletId,
    token: arg1,
    amountStr: arg2,
    gasPrice: arg3,
    opts: arg4 || {}
  };
}

function parseSellArgs(walletId, arg1, arg2, arg3, arg4, arg5) {
  if (isAddress(arg2)) {
    return {
      walletId,
      ownerAddress: arg1,
      token: arg2,
      amount: arg3,
      gasPrice: arg5?.gasPrice,
      opts: { ...(arg5 || {}), slippagePct: arg4 },
      integerAmount: typeof arg3 === 'bigint' || /^\d+$/.test(String(arg3 || ''))
    };
  }
  return {
    walletId,
    token: arg1,
    amount: arg2,
    gasPrice: arg3,
    opts: arg4 || {},
    integerAmount: false
  };
}

export async function buy(walletId, arg1, arg2, arg3, arg4, arg5) {
  const parsed = parseBuyArgs(walletId, arg1, arg2, arg3, arg4, arg5);
  const { token, amountStr, gasPrice, opts } = parsed;
  const chain = getChain(opts);
  const cfg = EVM_CHAINS[chain];
  const evm = state.evm[chain];
  if (!cfg || !evm) throw new Error(`未配置链: ${chain}`);
  if (!evm.publicClient) throw new Error(`${chain} publicClient not initialized`);

  const amountIn = parseUnits(
    normalizeAmount(amountStr, getTradeAmountDecimals(chain, 'buy', state.tokenInfo.decimals)),
    18
  );
  if (amountIn <= 0n) throw new Error('数量太小');

  const slippagePct = getSlippage(opts);
  const best = await findBestQuote(chain, cfg.wrapped, token, amountIn);
  const minOut = calcMinOut(best.amountOut, slippagePct);
  const swap = buildSwapInput(best, MSG_SENDER, amountIn, minOut, false);
  const cmds = [CMD.WRAP_ETH, swap.cmd];
  const inputs = [encodeWrapEth(ADDRESS_THIS, amountIn), swap.input];
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);
  const gasGwei = gasPrice || evm.config.ethGasPrice || evm.config.gasPrice || 5;

  const t0 = performance.now();
  const res = await evmWriteContract(chain, walletId, {
    address: cfg.universalRouter,
    abi: UNIVERSAL_ROUTER_ABI,
    functionName: 'execute',
    args: [encodeCommands(cmds), inputs, deadline],
    value: amountIn,
    gas: 350000n,
    gasPrice: gasPriceWei(gasGwei)
  });
  const tSent = performance.now();
  const receipt = await evm.publicClient.waitForTransactionReceipt({ hash: res.txHash, timeout: 120000 });
  const tConfirm = performance.now();
  if (receipt.status !== 'success') throw new Error('交易失败: ' + res.txHash);

  return {
    txHash: res.txHash,
    kind: best.kind,
    fee: best.fee,
    amountOut: best.amountOut,
    sendMs: tSent - t0,
    confirmMs: tConfirm - tSent,
    totalMs: tConfirm - t0
  };
}

export async function sell(walletId, arg1, arg2, arg3, arg4, arg5) {
  const parsed = parseSellArgs(walletId, arg1, arg2, arg3, arg4, arg5);
  const { token, amount, gasPrice, opts } = parsed;
  const chain = getChain(opts);
  const cfg = EVM_CHAINS[chain];
  const evm = state.evm[chain];
  if (!cfg || !evm) throw new Error(`未配置链: ${chain}`);
  if (!evm.publicClient) throw new Error(`${chain} publicClient not initialized`);

  const wc = evm.walletClients.get(walletId);
  const ownerAddress = parsed.ownerAddress || wc?.address;
  if (!ownerAddress) throw new Error('钱包未初始化');

  const amountIn = parsed.integerAmount
    ? BigInt(amount)
    : parseUnits(
      normalizeAmount(amount, getTradeAmountDecimals(chain, 'sell', state.tokenInfo.decimals)),
      state.tokenInfo.decimals
    );
  if (amountIn <= 0n) throw new Error('数量太小');

  const balance = await evm.publicClient.readContract({
    address: token,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [ownerAddress]
  });
  if (balance < amountIn) throw new Error('代币余额不足');

  const slippagePct = getSlippage(opts);
  const best = await findBestQuote(chain, token, cfg.wrapped, amountIn);
  const minOut = calcMinOut(best.amountOut, slippagePct);
  const gasGwei = gasPrice || evm.config.ethGasPrice || evm.config.gasPrice || 5;

  await ensureErc20Approved(chain, walletId, ownerAddress, token, cfg.permit2, gasGwei);
  await ensurePermit2Approved(chain, walletId, ownerAddress, token, cfg.universalRouter, gasGwei, amountIn);

  const swap = buildSwapInput(best, ADDRESS_THIS, amountIn, minOut, true);
  const cmds = [swap.cmd, CMD.UNWRAP_WETH];
  const inputs = [swap.input, encodeUnwrapWeth(MSG_SENDER, minOut)];
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);

  const t0 = performance.now();
  const res = await evmWriteContract(chain, walletId, {
    address: cfg.universalRouter,
    abi: UNIVERSAL_ROUTER_ABI,
    functionName: 'execute',
    args: [encodeCommands(cmds), inputs, deadline],
    gas: 450000n,
    gasPrice: gasPriceWei(gasGwei)
  });
  const tSent = performance.now();
  const receipt = await evm.publicClient.waitForTransactionReceipt({ hash: res.txHash, timeout: 120000 });
  const tConfirm = performance.now();
  if (receipt.status !== 'success') throw new Error('交易失败: ' + res.txHash);

  return {
    txHash: res.txHash,
    kind: best.kind,
    fee: best.fee,
    amountOut: best.amountOut,
    sendMs: tSent - t0,
    confirmMs: tConfirm - tSent,
    totalMs: tConfirm - t0
  };
}

export async function loadEthApprovedTokens() {
  const data = await chrome.storage.local.get([APPROVE_KEY]);
  const saved = data[APPROVE_KEY];
  if (!Array.isArray(saved)) return;

  let count = 0;
  for (const key of saved) {
    const [chain] = key.split(':');
    if (state.evm[chain]) {
      state.evm[chain].approvedTokens.add(key);
      count += 1;
    }
  }
  console.log(`[ETH APPROVE] 已加载 ${count} 条授权缓存`);
}

export { persistApprovedTokens };
