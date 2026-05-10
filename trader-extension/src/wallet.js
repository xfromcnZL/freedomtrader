import { activeEvm, state } from './state.js';
import { $, withTimeout } from './utils.js';
import { loadEvmBalances, renderEvmWalletSelector } from './evm/wallet.js';
import { loadSolBalances, renderSolWalletSelector } from './sol/wallet.js';

export { createEvmClient, initEvmWalletClients } from './evm/wallet.js';
export { initSolWalletKeypairs } from './sol/wallet.js';

let _loadBalancesPromise = null;
let _loadBalancesContextKey = '';
let _loadBalancesRequestId = 0;

function getBalanceContextKey() {
  if (state.currentChain === 'sol') {
    return `sol:${state.solConfig.rpcUrl || ''}:${state.solActiveWalletIds.join(',')}`;
  }
  const evm = activeEvm();
  if (!evm) return `${state.currentChain}::`;
  return `${state.currentChain}:${evm.config.rpcUrl || ''}:${state.evmActiveWalletIds.join(',')}`;
}

export function updateBalanceHint() {
  if (state.currentChain === 'sol') {
    $('balanceHint').textContent = `${state.solActiveWalletIds.filter(id => state.solAddresses.has(id)).length} 个钱包`;
  } else {
    const evm = activeEvm();
    if (!evm) return;
    $('balanceHint').textContent = `${state.evmActiveWalletIds.filter(id => evm.walletClients.has(id)).length} 个钱包`;
  }
}

export function updateSelectedCount() {
  if (state.currentChain === 'sol') {
    $('selectedCount').textContent = state.solActiveWalletIds.filter(id => state.solAddresses.has(id)).length;
  } else {
    const evm = activeEvm();
    if (!evm) return;
    $('selectedCount').textContent = state.evmActiveWalletIds.filter(id => evm.walletClients.has(id)).length;
  }
}

export async function loadBalances() {
  const contextKey = getBalanceContextKey();
  if (_loadBalancesPromise && _loadBalancesContextKey === contextKey) return _loadBalancesPromise;

  const requestId = ++_loadBalancesRequestId;
  const isCurrent = () => requestId === _loadBalancesRequestId && contextKey === getBalanceContextKey();

  const promise = withTimeout((async () => {
    const applied = state.currentChain === 'sol'
      ? await loadSolBalances(isCurrent)
      : await loadEvmBalances(state.currentChain, isCurrent);
    if (applied && isCurrent()) updateBalanceHint();
  })(), 15000).catch(e => console.warn('[BALANCE]', e.message));
  _loadBalancesPromise = promise;
  _loadBalancesContextKey = contextKey;

  try {
    return await promise;
  } finally {
    if (_loadBalancesPromise === promise) {
      _loadBalancesPromise = null;
      _loadBalancesContextKey = '';
    }
  }
}

export function renderWalletSelector() {
  const container = $('walletSelector');
  if (state.currentChain === 'sol') {
    renderSolWalletSelector(container, renderWalletSelector, loadBalances);
  } else {
    renderEvmWalletSelector(state.currentChain, container, renderWalletSelector, loadBalances);
  }

  // label 包裹 checkbox，点击 label 任意处即可切换，无需额外 onclick
  updateSelectedCount();
}
