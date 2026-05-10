import { createPublicClient, http, fallback, formatUnits } from 'viem';
import { initWallets } from '../crypto.js';
import { ETH_SENTINEL, ERC20_ABI } from '../constants.js';
import { activeEvm, state } from '../state.js';
import { $, escapeHtml } from '../utils.js';
import { evmChainKeys, getEvmChain } from './chains.js';

export function createEvmClient(chain = 'bsc', rpcUrl) {
  const cfg = getEvmChain(chain);
  if (!cfg) return;
  const slice = state.evm[chain] || activeEvm();
  const url = (rpcUrl || '').trim() || cfg.defaultRpc;
  slice.publicClient = createPublicClient({ chain: cfg.viemChain, transport: http(url) });
}

export function createV4Client(rpcUrl) {
  const cfg = getEvmChain('bsc');
  const slice = state.evm.bsc;
  const custom = (rpcUrl || '').trim();
  const urls = custom ? [custom, ...cfg.rpcs] : cfg.rpcs;
  slice.v4PublicClient = createPublicClient({
    chain: cfg.viemChain,
    transport: fallback(urls.map(u => http(u))),
  });
}

// Background holds WalletClients; frontend only keeps { address } per wallet.
export async function initEvmWalletClients() {
  const rpcUrls = {};
  for (const chain of evmChainKeys()) {
    const slice = state.evm[chain];
    if (!slice) continue;
    slice.walletClients.clear();
    rpcUrls[chain] = (slice.config.rpcUrl || '').trim() || getEvmChain(chain).defaultRpc;
  }
  const result = await initWallets({ rpcUrls });
  if (result.error) { console.error('initWallets failed:', result.error); return; }

  const evm = result.evm || { bsc: result.bsc || {} };
  for (const chain of evmChainKeys()) {
    const slice = state.evm[chain];
    if (!slice) continue;
    for (const [id, addr] of Object.entries(evm[chain] || {})) {
      slice.walletClients.set(id, { address: addr });
    }
  }
  // SOL addresses are handled by wallet-sol.js via the same initWallets call.
  state._initWalletsResult = result;
}

export async function loadEvmBalances(chain = state.currentChain, isCurrent = () => true) {
  try {
    const cfg = getEvmChain(chain);
    const evm = state.evm[chain];
    if (!cfg || !evm?.publicClient) return false;

    let totalNative = 0n;
    const balances = [];
    evm.walletBalances.clear();
    const activeEntries = state.evmActiveWalletIds.map(id => ({ id, wc: evm.walletClients.get(id) })).filter(e => e.wc);
    const bals = await Promise.all(activeEntries.map(e => evm.publicClient.getBalance({ address: e.wc.address }).catch(() => 0n)));
    if (!isCurrent()) return false;
    activeEntries.forEach((e, i) => {
      evm.walletBalances.set(e.id, bals[i]);
      totalNative += bals[i];
      balances.push({ id: e.id, name: state.evmWallets.find(w => w.id === e.id)?.name || e.id, balance: bals[i] });
    });
    $('bnbBalance').textContent = parseFloat(formatUnits(totalNative, 18)).toFixed(4);
    $('walletCount').textContent = `${state.evmActiveWalletIds.length}/${state.evmWallets.length}`;

    const isNativeQ = evm.quoteToken.address === ETH_SENTINEL;
    evm.quoteBalances.clear();
    if (!isNativeQ && activeEntries.length > 0) {
      const qBals = await Promise.all(activeEntries.map(e =>
        evm.publicClient.readContract({
          address: evm.quoteToken.address, abi: ERC20_ABI,
          functionName: 'balanceOf', args: [e.wc.address]
        }).catch(() => 0n)
      ));
      if (!isCurrent()) return false;
      activeEntries.forEach((e, i) => evm.quoteBalances.set(e.id, qBals[i]));
    }

    const qs = evm.quoteToken.symbol;
    const qDec = evm.quoteToken.decimals;
    if (balances.length > 0) {
      $('balanceDetails').innerHTML = balances.map(b => {
        let row = `<div class="bal-row"><span>${escapeHtml(b.name)}</span><span>${parseFloat(formatUnits(b.balance, 18)).toFixed(4)} ${cfg.nativeSymbol}</span></div>`;
        if (!isNativeQ) {
          const qBal = evm.quoteBalances.get(b.id) ?? 0n;
          row += `<div class="bal-row"><span></span><span style="color:var(--accent);">${parseFloat(formatUnits(qBal, qDec)).toFixed(2)} ${qs}</span></div>`;
        }
        return row;
      }).join('');
    } else {
      $('balanceDetails').innerHTML = '';
    }
    return true;
  } catch (e) { console.error(e); }
  return false;
}

export function renderEvmWalletSelector(chain = state.currentChain, container, onRefresh, onLoadBalances) {
  const evm = state.evm[chain];
  container.innerHTML = state.evmWallets.map(w => {
    const isActive = state.evmActiveWalletIds.includes(w.id);
    const hasClient = evm?.walletClients.has(w.id);
    return `<label class="wallet-chip ${isActive ? 'active' : ''} ${!hasClient ? 'error' : ''}" data-id="${w.id}">
      <input type="checkbox" class="wallet-check" data-id="${w.id}" ${isActive ? 'checked' : ''} ${!hasClient ? 'disabled' : ''}>
      <span>${escapeHtml(w.name)}</span></label>`;
  }).join('');

  container.querySelectorAll('.wallet-check').forEach(cb => {
    cb.onchange = () => {
      const id = cb.dataset.id;
      if (cb.checked) { if (!state.evmActiveWalletIds.includes(id)) state.evmActiveWalletIds.push(id); }
      else { state.evmActiveWalletIds = state.evmActiveWalletIds.filter(aid => aid !== id); }
      chrome.storage.local.set({ evmActiveWalletIds: state.evmActiveWalletIds });
      onRefresh();
      onLoadBalances();
    };
  });
}
