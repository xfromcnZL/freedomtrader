import { formatUnits, parseUnits } from 'viem';
import { ERC20_ABI, ROUTE } from '../constants.js';
import { EVM_CHAINS } from '../evm/chains.js';
import { state } from '../state.js';
import { $, isValidAddress } from '../utils.js';
import { showStatus, updateHeaderToken, updatePrice } from '../ui.js';
import { updateBalanceHint } from '../wallet.js';
import { findBestQuote } from './quote.js';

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

    const cfg = EVM_CHAINS[chain];
    try {
      const probeAmount = parseUnits('0.001', 18);
      const best = await findBestQuote(chain, cfg.wrapped, addr, probeAmount);
      state.lpInfo = {
        hasLP: best.amountOut > 0n,
        isInternal: false,
        routeSource: ROUTE.UNISWAP,
        uniKind: best.kind,
        uniFee: best.fee
      };
    } catch (e) {
      state.lpInfo = { hasLP: false, isInternal: false, routeSource: ROUTE.NONE };
      console.warn('[ETH] no liquidity for', addr, e.message);
    }

    $('tokenBalanceDisplay').textContent = parseFloat(formatUnits(totalBalance, decimals)).toFixed(4);

    const badge = $('tokenNameBadge');
    const symbolTag = $('tokenSymbolTag');
    const poolTag = $('tokenPoolTag');
    if (badge && symbolTag) {
      symbolTag.textContent = state.tokenInfo.symbol;
      if (poolTag) {
        const route = state.lpInfo.uniKind ? `Uniswap ${state.lpInfo.uniKind.toUpperCase()}${state.lpInfo.uniFee ? `/${state.lpInfo.uniFee}` : ''}` : '无池子';
        poolTag.textContent = route;
        poolTag.className = 'tag tag-external';
      }
      badge.classList.add('show');
    }
    updateHeaderToken(state.tokenInfo.symbol || '当前代币');

    const priceTag = $('tokenPriceTag'); if (priceTag) priceTag.style.display = 'none';
    const lpDiv = $('lpInfo'); if (lpDiv) lpDiv.style.display = 'none';
    showStatus(state.lpInfo.hasLP ? '已检测代币，可通过 Uniswap 交易' : '已检测代币，未找到 Uniswap 流动性', state.lpInfo.hasLP ? 'success' : 'error');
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
