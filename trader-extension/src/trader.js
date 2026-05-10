// Freedom Trader (FT) - BSC/SOL 聚合交易终端 | 完全免费，小费自愿
import { isEncrypted } from './crypto.js';
import { activeEvm, state } from './state.js';
import { $ } from './utils.js';
import { LAMPORTS_PER_SOL } from './sol/constants.js';
import { checkAndShowLock, setupLockEvents } from './lock.js';
import { createEvmClient, initEvmWalletClients, initSolWalletKeypairs, renderWalletSelector, loadBalances } from './wallet.js';
import { setupEvents, updateSlippageBtn, renderAllQuickButtons, showToast, applyChainUI, switchQuoteToken } from './ui.js';
import { detectToken } from './token.js';
import { setConnection, stopBlockhashPrefetch } from './sol/connection.js';
import { loadApprovedTokens } from './bsc/trading.js';

function applyWindowMode() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const isFloatMode = mode === 'float';
  const isEmbeddedMode = mode === 'embedded';
  state.embeddedMode = isEmbeddedMode;
  document.body.classList.toggle('float-mode', isFloatMode);
  document.body.classList.toggle('embedded-mode', isEmbeddedMode);

  const openFloatBtn = $('openFloatBtn');
  if (openFloatBtn) openFloatBtn.style.display = (isFloatMode || isEmbeddedMode) ? 'none' : '';

  const advancedToggleBtn = $('advancedToggleBtn');
  if (advancedToggleBtn && isEmbeddedMode) {
    document.body.classList.remove('advanced-open');
    advancedToggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('advanced-open');
    });
  }
}

function readEmbedTargetFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const address = (params.get('address') || '').trim();
  const chain = params.get('chain') === 'sol' ? 'sol' : 'bsc';
  return address ? { address, chain } : null;
}

async function applyEmbedTarget(target) {
  if (!target?.address) return;

  if (target.chain && target.chain !== state.currentChain) {
    await switchChain(target.chain);
  }

  const input = $('tokenAddress');
  if (!input) return;
  if (input.value === target.address && state.tokenInfo.address) return;

  input.value = target.address;
  state.pendingEmbedTarget = target;
  await detectToken(target.address);
}

async function applyPendingEmbedTarget() {
  if (!state.pendingEmbedTarget?.address) return;
  const target = state.pendingEmbedTarget;
  state.pendingEmbedTarget = null;
  await applyEmbedTarget(target);
}

// ── Storage keys per chain ──────────────────────────────────────────────────
const BSC_CONFIG_KEYS = [
  'evmWallets', 'evmActiveWalletIds', 'wallets', 'activeWalletIds', 'rpcUrl', 'slippage', 'tipRate',
  'gasPrice', 'buyAmount', 'customQuickBuy', 'customSlipValues',
  'customBuyAmounts', 'customSellPcts', 'quoteToken'
];

const BSC_STATE_CONFIG_KEYS = [
  'rpcUrl', 'slippage', 'tipRate', 'gasPrice', 'buyAmount',
  'customQuickBuy', 'customSlipValues', 'customBuyAmounts', 'customSellPcts',
  'quoteToken',
];

const SOL_CONFIG_KEYS = [
  'solWallets', 'solActiveWalletIds', 'solRpcUrl', 'solWssUrl', 'solSlippage',
  'solPriorityFee', 'solJitoTip', 'solBuyAmount', 'solCustomQuickBuy', 'solCustomSlipValues',
  'solCustomBuyAmounts', 'solCustomSellPcts'
];

const ALL_CONFIG_KEYS = [...BSC_CONFIG_KEYS, ...SOL_CONFIG_KEYS, 'currentChain'];

function pickBscConfig(config) {
  const picked = {};
  for (const key of BSC_STATE_CONFIG_KEYS) {
    if (key in config) picked[key] = config[key];
  }
  return picked;
}

// ── BSC init ────────────────────────────────────────────────────────────────
function initBsc(config) {
  createEvmClient('bsc', config.rpcUrl);
  return initEvmWalletClients();
}

// ── SOL init ────────────────────────────────────────────────────────────────
function initSol(config) {
  const rpc = config.solRpcUrl || '';
  const wss = config.solWssUrl || '';
  setConnection(rpc || 'https://solana-rpc.publicnode.com', wss || undefined);
  state.solConfig.rpcUrl = rpc;
  return initSolWalletKeypairs();
}

async function initSolWalletsOnly(config) {
  state.solConfig.rpcUrl = config.solRpcUrl || '';
  stopBlockhashPrefetch();
  return initSolWalletKeypairs();
}

// ── Chain config save/restore ───────────────────────────────────────────────
function solToLamports(solValue) {
  const n = parseFloat(solValue);
  return isNaN(n) ? 0 : Math.round(n * LAMPORTS_PER_SOL);
}

function lamportsToSol(lamports) {
  const n = Number(lamports);
  return isNaN(n) ? '0' : (n / LAMPORTS_PER_SOL).toString();
}

function saveChainConfig() {
  if (state.currentChain === 'bsc') {
    const evm = activeEvm();
    if (!evm) return;
    chrome.storage.local.set({
      slippage: $('slippage')?.value,
      gasPrice: $('gasPriceInput')?.value,
      buyAmount: state.amountDrafts.bsc.buy || '',
      quoteToken: evm.quoteToken.symbol,
    });
  } else {
    const priorityFeeLamports = solToLamports($('gasPriceInput')?.value);
    const jitoTipLamports = solToLamports($('jitoTipInput')?.value);
    state.solConfig.priorityFee = priorityFeeLamports;
    state.solConfig.jitoTip = jitoTipLamports;
    chrome.storage.local.set({
      solSlippage: $('slippage')?.value,
      solPriorityFee: priorityFeeLamports,
      solJitoTip: jitoTipLamports,
      solBuyAmount: state.amountDrafts.sol.buy || '',
    });
  }
}

function restoreChainConfig(config) {
  if (state.currentChain === 'bsc') {
    const evm = activeEvm();
    if (!evm) return;
    const evmConfig = evm.config;
    if (config.slippage) { $('slippage').value = config.slippage; updateSlippageBtn(config.slippage); }
    if (config.gasPrice) { $('gasPriceInput').value = config.gasPrice; }
    evmConfig.buyAmount = config.buyAmount || '';
    if (!state.amountDrafts.bsc.buy) state.amountDrafts.bsc.buy = evmConfig.buyAmount;
    evmConfig.customQuickBuy = config.customQuickBuy;
    evmConfig.customSlipValues = config.customSlipValues;
    evmConfig.customBuyAmounts = config.customBuyAmounts;
    evmConfig.customSellPcts = config.customSellPcts;
    // Restore quote token selection
    if (config.quoteToken) {
      switchQuoteToken(config.quoteToken);
      const qs = $('quoteSelect');
      if (qs) qs.value = config.quoteToken;
    }
  } else {
    const solConfig = state.solConfig;
    const slip = config.solSlippage || '15';
    const feeLamports = config.solPriorityFee ?? 100000;
    const jitoLamports = config.solJitoTip ?? 100000;
    const amt = config.solBuyAmount || '';

    $('slippage').value = slip; updateSlippageBtn(slip);
    $('gasPriceInput').value = lamportsToSol(feeLamports);
    const jitoInput = $('jitoTipInput');
    if (jitoInput) jitoInput.value = lamportsToSol(jitoLamports);

    solConfig.priorityFee = Number(feeLamports);
    solConfig.jitoTip = Number(jitoLamports);
    solConfig.solBuyAmount = amt;
    if (!state.amountDrafts.sol.buy) state.amountDrafts.sol.buy = amt;
    solConfig.solCustomQuickBuy = config.solCustomQuickBuy;
    solConfig.solCustomSlipValues = config.solCustomSlipValues;
    solConfig.solCustomBuyAmounts = config.solCustomBuyAmounts;
    solConfig.solCustomSellPcts = config.solCustomSellPcts;
  }
}

// ── Chain switching ─────────────────────────────────────────────────────────
async function switchChain(chain) {
  if (chain === state.currentChain) return;
  saveChainConfig();

  state.currentChain = chain;
  chrome.storage.local.set({ currentChain: chain });

  state.tokenInfo = { decimals: chain === 'sol' ? 6 : 18, symbol: '', balance: 0n };
  state.lpInfo = { hasLP: false, isInternal: false, routeSource: 0 };
  state.tokenBalances.clear();
  $('tokenAddress').value = '';
  $('tokenBalanceDisplay').textContent = '-';
  const badge = $('tokenNameBadge'); if (badge) badge.classList.remove('show');
  const lpDiv = $('lpInfo'); if (lpDiv) lpDiv.style.display = 'none';

  const config = await chrome.storage.local.get([...BSC_CONFIG_KEYS, ...SOL_CONFIG_KEYS]);
  restoreChainConfig(config);

  if (chain === 'sol') {
    await initSol(config);
  } else {
    stopBlockhashPrefetch();
  }

  applyChainUI();
  renderAllQuickButtons();
  renderWalletSelector();
  await loadBalances();
}

// ── Bootstrap ───────────────────────────────────────────────────────────────
async function migrateEvmStorage(config) {
  const updates = {};
  if (!config.evmWallets && config.wallets) {
    config.evmWallets = config.wallets;
    updates.evmWallets = config.wallets;
  }
  if (!config.evmActiveWalletIds && config.activeWalletIds) {
    config.evmActiveWalletIds = config.activeWalletIds;
    updates.evmActiveWalletIds = config.activeWalletIds;
  }
  if (Object.keys(updates).length > 0) await chrome.storage.local.set(updates);
}

async function initAfterUnlock() {
  const config = await chrome.storage.local.get(ALL_CONFIG_KEYS);
  await migrateEvmStorage(config);
  state.evm.bsc.config = pickBscConfig(config);

  // Legacy single-key migration: write into wallets array first, then normal init handles decryption
  if (config.privateKey && !config.evmWallets && !config.wallets && isEncrypted(config.privateKey)) {
    const legacyWallet = { id: 'legacy', name: '旧钱包', address: '', encryptedKey: config.privateKey };
    config.evmWallets = [legacyWallet];
    config.evmActiveWalletIds = ['legacy'];
    config.wallets = config.evmWallets;
    config.activeWalletIds = config.evmActiveWalletIds;
    await chrome.storage.local.set({
      evmWallets: config.evmWallets,
      evmActiveWalletIds: config.evmActiveWalletIds,
      wallets: config.wallets,
      activeWalletIds: config.activeWalletIds,
    });
  }

  state.evmWallets = config.evmWallets || config.wallets || [];
  state.evmActiveWalletIds = config.evmActiveWalletIds || config.activeWalletIds || [];
  state.solWallets = config.solWallets || [];
  state.solActiveWalletIds = config.solActiveWalletIds || [];
  state.currentChain = config.currentChain || 'bsc';

  if (state.evmWallets.length === 0 && state.solWallets.length === 0) {
    $('noConfig').style.display = 'block';
    $('tradeUI').style.display = 'none';
    return;
  }

  $('noConfig').style.display = 'none';
  $('tradeUI').style.display = 'block';

  // initBsc must complete first: it calls initWallets() which populates both BSC and SOL
  // address maps; initSol then reads the cached result for SOL addresses
  await Promise.all([initBsc(config), loadApprovedTokens()]);
  if (state.currentChain === 'sol') await initSol(config);
  else await initSolWalletsOnly(config);

  restoreChainConfig(config);
  applyChainUI();
  renderAllQuickButtons();
  renderWalletSelector();
  await loadBalances();
  await applyPendingEmbedTarget();

}

async function init() {
  setupEvents();
  setupLockEvents(initAfterUnlock);

  const chainBsc = $('chainBsc');
  const chainSol = $('chainSol');
  if (chainBsc) chainBsc.addEventListener('click', () => switchChain('bsc'));
  if (chainSol) chainSol.addEventListener('click', () => switchChain('sol'));

  const canProceed = await checkAndShowLock();
  if (!canProceed) return;

  await initAfterUnlock();
}

// ── Entry point ─────────────────────────────────────────────────────────────
function onReady() {
  applyWindowMode();
  const embedTarget = readEmbedTargetFromUrl();
  if (embedTarget) state.pendingEmbedTarget = embedTarget;
  init();
  setInterval(loadBalances, 30000);
  window.addEventListener('message', (event) => {
    const data = event?.data;
    if (!data || data.type !== 'FT_EMBED_TARGET' || !data.address) return;
    applyEmbedTarget({ address: data.address, chain: data.chain === 'sol' ? 'sol' : 'bsc' });
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'SOL_RPC_UPDATED') {
      state.solConfig.rpcUrl = message.rpcUrl || '';
      if (state.currentChain === 'sol') {
        setConnection(
          message.rpcUrl || 'https://solana-rpc.publicnode.com',
          message.wssUrl || undefined,
        );
      } else {
        stopBlockhashPrefetch();
      }
      showToast('SOL RPC 已切换', 'success');
      if (state.currentChain === 'sol') loadBalances();
      return;
    }

    if (message.type === 'CONTRACT_DETECTED' && message.address) {
      if (message.chain && message.chain !== state.currentChain) {
        switchChain(message.chain);
      }
      const input = $('tokenAddress');
      if (input && (!input.value || input.value !== message.address)) {
        input.value = message.address;
        detectToken(message.address);
        showToast('已自动识别合约地址', 'success');
      }
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
else onReady();
