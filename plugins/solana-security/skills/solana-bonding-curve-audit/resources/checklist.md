# Solana Bonding Curve Security Checklist

Derived from `knowledge/solana/bonding-curve-mathematics.md`.
Use this as a standalone review checklist for any Pump.fun-style launchpad program.

---

## Virtual Liquidity Initialization

- [ ] `virtual_token_liquidity` is strictly greater than `tokens_to_sell` at initialization (prevents division-by-zero at curve exhaustion)
- [ ] `virtual_sol_liquidity` and `virtual_token_liquidity` are stored in a global config PDA, not per-instruction parameters
- [ ] Only the admin/owner signer can call the config initialization instruction
- [ ] Only the admin/owner signer can call any config update instruction
- [ ] Bonding curve account virtual liquidity values are immutable after launch (cannot be reshaped by admin post-launch)
- [ ] The initial price ratio (`virtual_sol / virtual_tokens`) matches documented intended curve shape

---

## CPAMM Arithmetic

- [ ] All `x * y` products use `u128` arithmetic to prevent 64-bit overflow
- [ ] All multiplications use `checked_mul` with proper error propagation (no raw `.unwrap()`)
- [ ] All divisions use `checked_div` with proper error propagation
- [ ] Denominator is verified non-zero before any division operation
- [ ] All subtractions use `checked_sub` to prevent underflow
- [ ] The constant `k` is recomputed or verified invariant after each trade
- [ ] `new_virtual_sol` and `new_virtual_tokens` are both written to account state before any external call
- [ ] Result values are safely cast from `u128` back to `u64` with overflow checks

---

## State Update Ordering (Checks-Effects-Interactions)

- [ ] Bonding curve account state is updated (both `virtual_sol_liquidity` and `virtual_token_liquidity`) before any token transfer CPI
- [ ] Bonding curve account state is updated before any SOL transfer
- [ ] No external CPI call occurs between partial state updates (no window where only one of the two values is written)

---

## DEX Migration

- [ ] Migration does not unconditionally call `create_pool` (vulnerable to pre-creation DoS)
- [ ] Migration checks `if pool.data_is_empty()` before calling `create_pool`
- [ ] If pool already exists, migration falls through to `add_liquidity`
- [ ] Migration sets a `is_migrated` or equivalent flag atomically before the DEX CPI to prevent re-execution
- [ ] Migration trigger condition (`tokens_sold >= tokens_to_sell`) is enforced correctly and cannot be bypassed
- [ ] Migration cannot be triggered prematurely (e.g., by rounding errors in token accounting)
- [ ] Migration instruction is either permissionless (anyone can call once threshold is met) or has explicit access control — document which and confirm intent

---

## Slippage Protection

- [ ] Buy instruction includes a `minimum_tokens_out` parameter
- [ ] Buy instruction reverts if `tokens_out < minimum_tokens_out`
- [ ] Sell instruction includes a `minimum_sol_out` parameter
- [ ] Sell instruction reverts if `sol_out < minimum_sol_out`
- [ ] Slippage check is applied after the CPAMM calculation, not before

---

## Access Control

- [ ] Global config PDA has a unique seed that prevents duplicate initialization
- [ ] Bonding curve PDA is seeded by token mint, preventing duplicate curve creation for the same mint
- [ ] Fee recipient account is validated against a value in global config (not a caller-supplied account)
- [ ] No instruction allows modification of bonding curve state outside of buy/sell/migrate

---

## Edge Cases

- [ ] Selling exactly 0 tokens is handled (or rejected) gracefully
- [ ] Buying with exactly 0 SOL is handled (or rejected) gracefully
- [ ] Behavior at exact migration threshold (last buy that fills the curve) is tested
- [ ] Precision loss from integer division is bounded and acceptable (document acceptable dust)
