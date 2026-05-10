import { encodeAbiParameters } from 'viem';

export const CMD = {
  V3_SWAP_EXACT_IN: 0x00,
  V3_SWAP_EXACT_OUT: 0x01,
  V2_SWAP_EXACT_IN: 0x08,
  V2_SWAP_EXACT_OUT: 0x09,
  WRAP_ETH: 0x0b,
  UNWRAP_WETH: 0x0c,
  PERMIT2_PERMIT: 0x0a,
  SWEEP: 0x04,
};

export const MSG_SENDER = '0x0000000000000000000000000000000000000001';
export const ADDRESS_THIS = '0x0000000000000000000000000000000000000002';

export function encodeCommands(cmds) {
  return '0x' + cmds.map(c => c.toString(16).padStart(2, '0')).join('');
}

export function encodeV3SwapExactIn(recipient, amountIn, amountOutMin, path, payerIsUser) {
  return encodeAbiParameters(
    [
      { type: 'address' },
      { type: 'uint256' },
      { type: 'uint256' },
      { type: 'bytes' },
      { type: 'bool' }
    ],
    [recipient, amountIn, amountOutMin, path, payerIsUser]
  );
}

export function encodeV2SwapExactIn(recipient, amountIn, amountOutMin, path, payerIsUser) {
  return encodeAbiParameters(
    [
      { type: 'address' },
      { type: 'uint256' },
      { type: 'uint256' },
      { type: 'address[]' },
      { type: 'bool' }
    ],
    [recipient, amountIn, amountOutMin, path, payerIsUser]
  );
}

export function encodeWrapEth(recipient, amount) {
  return encodeAbiParameters(
    [{ type: 'address' }, { type: 'uint256' }],
    [recipient, amount]
  );
}

export function encodeUnwrapWeth(recipient, minAmount) {
  return encodeAbiParameters(
    [{ type: 'address' }, { type: 'uint256' }],
    [recipient, minAmount]
  );
}

export function encodeSweep(token, recipient, minAmount) {
  return encodeAbiParameters(
    [{ type: 'address' }, { type: 'address' }, { type: 'uint256' }],
    [token, recipient, minAmount]
  );
}
