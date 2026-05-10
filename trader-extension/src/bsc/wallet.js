import { loadEvmBalances, renderEvmWalletSelector } from '../evm/wallet.js';

export { createEvmClient, createV4Client, initEvmWalletClients } from '../evm/wallet.js';

export async function loadBscBalances(isCurrent = () => true) {
  return loadEvmBalances('bsc', isCurrent);
}

export function renderBscWalletSelector(container, onRefresh, onLoadBalances) {
  return renderEvmWalletSelector('bsc', container, onRefresh, onLoadBalances);
}
