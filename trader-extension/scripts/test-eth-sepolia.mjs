// Real-network regression for ETH/Sepolia trading wiring.
// Hits Sepolia RPC: V3 QuoterV2, V2 router.getAmountsOut, Permit2.allowance.
// Also verifies Universal Router calldata encoding round-trips.
//
// Run: node scripts/test-eth-sepolia.mjs
// Skips RPC tests if SEPOLIA_RPC env unset (default uses public RPC).

import assert from 'node:assert/strict';
import {
  createPublicClient, http, encodePacked, encodeAbiParameters,
  decodeAbiParameters, parseUnits, decodeFunctionData
} from 'viem';
import { sepolia } from 'viem/chains';

const RPC = process.env.SEPOLIA_RPC || 'https://ethereum-sepolia-rpc.publicnode.com';

const SEPOLIA = {
  universalRouter: '0x3A9D48AB9751398BbFa63ad67599Bb04e4BdF98b',
  v3QuoterV2:      '0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3',
  v3Factory:       '0x0227628f3F023bb0B980b67D528571c95c6DaC1c',
  v2Router:        '0xeE567Fe1712Faf6149d80dA1E6934E354124CfE3',
  weth:            '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14',
  usdc:            '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
  permit2:         '0x000000000022D473030F116dDEE9F6B43aC78BA3',
};

const QUOTER_V2_ABI = [{
  name: 'quoteExactInputSingle', type: 'function', stateMutability: 'nonpayable',
  inputs: [{ type: 'tuple', components: [
    { name: 'tokenIn', type: 'address' },
    { name: 'tokenOut', type: 'address' },
    { name: 'amountIn', type: 'uint256' },
    { name: 'fee', type: 'uint24' },
    { name: 'sqrtPriceLimitX96', type: 'uint160' },
  ]}],
  outputs: [
    { name: 'amountOut', type: 'uint256' },
    { name: 'sqrtPriceX96After', type: 'uint160' },
    { name: 'initializedTicksCrossed', type: 'uint32' },
    { name: 'gasEstimate', type: 'uint256' },
  ]
}];

const V2_ROUTER_ABI = [{
  name: 'getAmountsOut', type: 'function', stateMutability: 'view',
  inputs: [
    { name: 'amountIn', type: 'uint256' },
    { name: 'path', type: 'address[]' },
  ],
  outputs: [{ name: 'amounts', type: 'uint256[]' }]
}];

const V3_FACTORY_ABI = [{
  name: 'getPool', type: 'function', stateMutability: 'view',
  inputs: [
    { name: 'tokenA', type: 'address' },
    { name: 'tokenB', type: 'address' },
    { name: 'fee', type: 'uint24' },
  ],
  outputs: [{ name: 'pool', type: 'address' }]
}];

const PERMIT2_ABI = [{
  name: 'allowance', type: 'function', stateMutability: 'view',
  inputs: [
    { name: 'owner', type: 'address' },
    { name: 'token', type: 'address' },
    { name: 'spender', type: 'address' },
  ],
  outputs: [
    { name: 'amount', type: 'uint160' },
    { name: 'expiration', type: 'uint48' },
    { name: 'nonce', type: 'uint48' },
  ]
}];

const UR_ABI = [{
  name: 'execute', type: 'function', stateMutability: 'payable',
  inputs: [
    { name: 'commands', type: 'bytes' },
    { name: 'inputs', type: 'bytes[]' },
    { name: 'deadline', type: 'uint256' },
  ],
  outputs: []
}];

let pass = 0, fail = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    pass++;
  } catch (e) {
    console.log(`  ✗ ${name}\n    ${e.message}`);
    fail++;
  }
}

const client = createPublicClient({ chain: sepolia, transport: http(RPC) });

console.log(`Sepolia RPC: ${RPC}\n`);

console.log('Encoding round-trips:');

await test('V3 path encodePacked: WETH/3000/USDC round-trip', () => {
  const path = encodePacked(
    ['address', 'uint24', 'address'],
    [SEPOLIA.weth, 3000, SEPOLIA.usdc]
  );
  // V3 path = 20 + 3 + 20 = 43 bytes = 86 hex chars + '0x'
  assert.equal(path.length, 2 + 86);
  assert.ok(path.toLowerCase().startsWith(SEPOLIA.weth.toLowerCase()));
});

await test('V3 SWAP_EXACT_IN input ABI round-trip', () => {
  const path = encodePacked(['address', 'uint24', 'address'], [SEPOLIA.weth, 500, SEPOLIA.usdc]);
  const recipient = '0x0000000000000000000000000000000000000001';
  const amountIn = 10n ** 17n;
  const minOut = 1n;
  const encoded = encodeAbiParameters(
    [
      { type: 'address' }, { type: 'uint256' }, { type: 'uint256' },
      { type: 'bytes' }, { type: 'bool' }
    ],
    [recipient, amountIn, minOut, path, false]
  );
  const [r, ai, mo, p, payerIsUser] = decodeAbiParameters(
    [
      { type: 'address' }, { type: 'uint256' }, { type: 'uint256' },
      { type: 'bytes' }, { type: 'bool' }
    ],
    encoded
  );
  assert.equal(r.toLowerCase(), recipient);
  assert.equal(ai, amountIn);
  assert.equal(mo, minOut);
  assert.equal(p.toLowerCase(), path.toLowerCase());
  assert.equal(payerIsUser, false);
});

await test('UR execute calldata decodes back to original commands+inputs', () => {
  // Buy ETH→USDC: cmds = [V3_SWAP_EXACT_IN]
  const cmds = '0x00';
  const path = encodePacked(['address', 'uint24', 'address'], [SEPOLIA.weth, 3000, SEPOLIA.usdc]);
  const input = encodeAbiParameters(
    [
      { type: 'address' }, { type: 'uint256' }, { type: 'uint256' },
      { type: 'bytes' }, { type: 'bool' }
    ],
    ['0x0000000000000000000000000000000000000001', parseUnits('0.01', 18), 0n, path, false]
  );
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);
  // Encode + decode via ABI
  const calldata = encodeAbiParameters(UR_ABI[0].inputs, [cmds, [input], deadline]);
  const [decCmds, decInputs, decDeadline] = decodeAbiParameters(UR_ABI[0].inputs, calldata);
  assert.equal(decCmds, cmds);
  assert.equal(decInputs.length, 1);
  assert.equal(decInputs[0], input);
  assert.equal(decDeadline, deadline);
});

console.log('\nSepolia RPC reads:');

await test('block number', async () => {
  const n = await client.getBlockNumber();
  assert.ok(n > 0n, `block ${n} not advancing`);
});

await test('V3 factory: at least one WETH/USDC pool exists across fee tiers', async () => {
  const tiers = [100, 500, 3000, 10000];
  const pools = await Promise.all(tiers.map(fee =>
    client.readContract({
      address: SEPOLIA.v3Factory, abi: V3_FACTORY_ABI,
      functionName: 'getPool',
      args: [SEPOLIA.weth, SEPOLIA.usdc, fee]
    }).catch(() => '0x0000000000000000000000000000000000000000')
  ));
  const found = pools.filter(p => p !== '0x0000000000000000000000000000000000000000');
  assert.ok(found.length > 0, `no V3 WETH/USDC pool on Sepolia: ${pools.join(',')}`);
});

await test('V3 QuoterV2: quoteExactInputSingle WETH→USDC returns array result', async () => {
  // Try fee tiers; at least one should succeed.
  const tiers = [500, 3000, 100, 10000];
  let lastErr;
  for (const fee of tiers) {
    try {
      const r = await client.simulateContract({
        address: SEPOLIA.v3QuoterV2, abi: QUOTER_V2_ABI,
        functionName: 'quoteExactInputSingle',
        args: [{
          tokenIn: SEPOLIA.weth, tokenOut: SEPOLIA.usdc,
          amountIn: 10n ** 16n, fee, sqrtPriceLimitX96: 0n
        }]
      });
      // The bug we worried about: r.result must be array-indexable.
      assert.ok(Array.isArray(r.result), `r.result not array: ${typeof r.result}`);
      assert.ok(r.result[0] > 0n, `amountOut=${r.result[0]} for fee=${fee}`);
      console.log(`    fee=${fee} amountOut=${r.result[0]} (10^16 wei WETH → USDC)`);
      return;
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(`No fee tier worked: ${lastErr?.message}`);
});

await test('Permit2 allowance: returns array (amount, expiration, nonce)', async () => {
  // Read against a random address — should return zeros, not throw.
  const r = await client.readContract({
    address: SEPOLIA.permit2, abi: PERMIT2_ABI,
    functionName: 'allowance',
    args: ['0x0000000000000000000000000000000000000001', SEPOLIA.usdc, SEPOLIA.universalRouter]
  });
  assert.ok(Array.isArray(r), `permit2 allowance not array: ${typeof r}`);
  assert.equal(r.length, 3);
  // For an empty owner everything should be zero.
  assert.equal(r[0], 0n);
});

await test('V2 router.getAmountsOut WETH→USDC (allowed to fail if no V2 pool)', async () => {
  try {
    const r = await client.readContract({
      address: SEPOLIA.v2Router, abi: V2_ROUTER_ABI,
      functionName: 'getAmountsOut',
      args: [10n ** 16n, [SEPOLIA.weth, SEPOLIA.usdc]]
    });
    assert.ok(Array.isArray(r) && r.length === 2);
    console.log(`    V2 amountOut=${r[1]}`);
  } catch (e) {
    console.log(`    (no V2 pool — ${e.shortMessage || e.message})`);
  }
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
