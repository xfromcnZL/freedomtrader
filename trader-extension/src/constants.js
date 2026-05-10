export const DEFAULT_TIP_RATE = 0;
export const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

// RouteSource 枚举（与合约 v6.3 对齐）
export const ROUTE = {
  NONE: 0,
  FOUR_INTERNAL_BNB: 1,
  FOUR_INTERNAL_ERC20: 2,
  FOUR_EXTERNAL: 3,
  FLAP_BONDING: 4,
  FLAP_BONDING_SELL: 5,  // ERC20 quote + nativeSwap disabled: sell via Portal, buy via PancakeSwap
  FLAP_DEX: 6,
  PANCAKE_ONLY: 7,
  UNISWAP: 8,
};

export const HELPER3_ABI = [
  {
    name: 'tryBuy', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'token', type: 'address' }, { name: 'amount', type: 'uint256' }, { name: 'funds', type: 'uint256' }],
    outputs: [
      { name: 'tokenManager', type: 'address' }, { name: 'quote', type: 'address' },
      { name: 'estimatedAmount', type: 'uint256' }, { name: 'estimatedCost', type: 'uint256' },
      { name: 'estimatedFee', type: 'uint256' }, { name: 'amountMsgValue', type: 'uint256' },
      { name: 'amountApproval', type: 'uint256' }, { name: 'amountFunds', type: 'uint256' }
    ]
  },
  {
    name: 'trySell', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'token', type: 'address' }, { name: 'amount', type: 'uint256' }],
    outputs: [
      { name: 'tokenManager', type: 'address' }, { name: 'quote', type: 'address' },
      { name: 'funds', type: 'uint256' }, { name: 'fee', type: 'uint256' }
    ]
  },
];

export const ERC20_ABI = [
  { name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { name: 'decimals', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { name: 'symbol', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { name: 'approve', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { name: 'allowance', type: 'function', stateMutability: 'view', inputs: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }], outputs: [{ type: 'uint256' }] },
];

export const ETH_SENTINEL = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

export const ROUTER_ABI = [
  {
    name: 'trade', type: 'function', stateMutability: 'payable',
    inputs: [
      { name: 'tokenIn', type: 'address' }, { name: 'tokenOut', type: 'address' },
      { name: 'amountIn', type: 'uint256' }, { name: 'amountOutMin', type: 'uint256' },
      { name: 'tipRate', type: 'uint256' }, { name: 'deadline', type: 'uint256' }
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }]
  },
  {
    name: 'quote', type: 'function', stateMutability: 'nonpayable',
    inputs: [
      { name: 'tokenIn', type: 'address' }, { name: 'amountIn', type: 'uint256' },
      { name: 'tokenOut', type: 'address' }
    ],
    outputs: [{ type: 'uint256' }]
  },
  {
    name: 'getTokenInfo', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'token', type: 'address' }],
    outputs: [{
      name: 'info', type: 'tuple',
      components: [
        { name: 'routeSource', type: 'uint8' }, { name: 'approveTarget', type: 'address' },
        { name: 'isInternal', type: 'bool' }, { name: 'tmFunds', type: 'uint256' },
        { name: 'tmMaxFunds', type: 'uint256' }, { name: 'tmOffers', type: 'uint256' },
        { name: 'flapStatus', type: 'uint8' }
      ]
    }]
  },
];
