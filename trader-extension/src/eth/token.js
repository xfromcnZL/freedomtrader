import { formatUnits } from 'viem';
import { ERC20_ABI, ROUTE } from '../constants.js';
import { state } from '../state.js';
import { $, isValidAddress } from '../utils.js';
import { showStatus, updateHeaderToken, updatePrice } from '../ui.js';
import { updateBalanceHint } from '../wallet.js';

export async function detectEthToken(addr, chain) {
  if (!addr || !isValidAddress(addr)) {
    clearEthTokenDisplay();
    return;
  }

  showStatus('检测中...', 'pending');

  try {
    const evm = state.evm[chain];
    const tokenEntries = state.evmActiveWalletIds.map(id => ({ id, wc: evm.walletClients.get(id) })).filter(e => e.wc);

    const [symbol, decimals, ...tokenBals] = await Promise.all([
      evm.publicClient.readContract({ address: addr, abi: ERC20_ABI, functionName: 'symbol' }).catch(() => '???'),
      evm.publicClient.readContract({ address: addr, abi: ERC20_ABI, functionName: 'decimals' }).catch(() => 18),
      ...tokenEntries.map(e =>
        evm.publicClient.readContract({ address: addr, abi: ERC20_ABI, functionName: 'balanceOf', args: [e.wc.address] }).catch(() => 0n)
      )
    ]);

    let totalBalance = 0n;
    state.tokenBalances.clear();
    tokenEntries.forEach((e, i) => {
      state.tokenBalances.set(e.id, tokenBals[i]);
      totalBalance += tokenBals[i];
    });

    state.tokenInfo = { decimals, symbol: symbol || '???', balance: totalBalance, address: addr };
    state.lpInfo = { hasLP: true, isInternal: false, routeSource: ROUTE.PANCAKE_ONLY };

    $('tokenBalanceDisplay').textContent = parseFloat(formatUnits(totalBalance, decimals)).toFixed(4);

    const badge = $('tokenNameBadge');
    const symbolTag = $('tokenSymbolTag');
    const poolTag = $('tokenPoolTag');
    if (badge && symbolTag) {
      symbolTag.textContent = state.tokenInfo.symbol;
      if (poolTag) {
        poolTag.textContent = 'Uniswap';
        poolTag.className = 'tag tag-external';
      }
      badge.classList.add('show');
    }
    updateHeaderToken(state.tokenInfo.symbol || '当前代币');

    const priceTag = $('tokenPriceTag'); if (priceTag) priceTag.style.display = 'none';
    const lpDiv = $('lpInfo'); if (lpDiv) lpDiv.style.display = 'none';
    showStatus('已检测代币，ETH/Sepolia 交易开发中', 'success');
    updateBalanceHint();
    updatePrice();
  } catch (e) {
    console.error(e);
    showStatus('检测失败', 'error');
  }
}

export function clearEthTokenDisplay() {
  state.tokenInfo = { decimals: 18, symbol: '', balance: 0n };
  state.lpInfo = { hasLP: false, isInternal: false, routeSource: ROUTE.NONE };
  updateHeaderToken('');
  $('tokenBalanceDisplay').textContent = '-';
  const badge = $('tokenNameBadge'); if (badge) badge.classList.remove('show');
  const priceTag = $('tokenPriceTag'); if (priceTag) priceTag.style.display = 'none';
  const lpDiv = $('lpInfo'); if (lpDiv) lpDiv.style.display = 'none';
  const priceDiv = $('priceInfo'); if (priceDiv) priceDiv.style.display = 'none';
}
