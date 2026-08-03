---
name: solana-bonding-curve-audit
description: >
  Audits Solana bonding curve launchpad programs (Pump.fun-style) for mathematical vulnerabilities,
  migration DoS vectors, and AMM invariant violations. Use when reviewing any Solana program that
  implements a CPAMM-based bonding curve, token launchpad, or DEX migration mechanism.
allowed-tools: Read, Grep, Glob, Bash, Write
---

# Solana Bonding Curve Audit

Analyze the Solana program at `$ARGUMENTS` for bonding curve vulnerabilities including division-by-zero conditions, DEX migration DoS attacks, virtual liquidity manipulation, and integer overflow in CPAMM arithmetic.

This skill targets programs implementing the constant product AMM (x·y=k) bonding curve pattern used by Pump.fun, Pump Science, Mini Pump, and similar launchpad protocols.

## Step 1 — Identify Bonding Curve Components

Search for the core data structures and instructions:

```bash
# Find bonding curve / global config accounts
grep -rn "virtual_sol_liquidity\|virtual_token_liquidity\|tokens_to_sell\|bonding_curve" $ARGUMENTS --include="*.rs" -l

# Find AMM math functions
grep -rn "calculate_tokens_out\|calculate_sol_out\|checked_mul\|checked_div" $ARGUMENTS --include="*.rs" -l

# Find migration instructions
grep -rn "migrate\|create_pool\|add_liquidity\|raydium\|orca\|meteora" $ARGUMENTS --include="*.rs" -l
```

Read the bonding curve account struct, global config struct, buy/sell instruction handlers, and migrate instruction handler in full.

## Step 2 — Virtual Liquidity Initialization

Review initialization of `virtual_sol_liquidity` and `virtual_token_liquidity`:

- [ ] Are `virtual_sol_liquidity` and `virtual_token_liquidity` set in a global config account?
- [ ] Is `virtual_token_liquidity` strictly greater than `tokens_to_sell`? (If equal, division by zero is possible when the last token is sold.)
- [ ] Can a non-admin caller invoke the config initialization or update instruction? Confirm signer constraints.
- [ ] Are virtual liquidity parameters immutable post-launch for a given bonding curve account? (Admin should not be able to reshape the curve after launch.)
- [ ] Do the initial ratio values (`virtual_sol / virtual_tokens`) produce the intended curve shape? Document for review.

## Step 3 — CPAMM Arithmetic Safety

Locate the buy and sell calculation functions and verify:

**Constant product invariant:**
```
k = virtual_sol_liquidity * virtual_token_liquidity
tokens_out = virtual_token_liquidity - (k / (virtual_sol_liquidity + sol_in))
sol_out    = virtual_sol_liquidity   - (k / (virtual_token_liquidity + tokens_in))
```

- [ ] Is the product `x * y` computed in `u128` to prevent overflow? (`u64 * u64` can overflow `u64` for large virtual liquidity values.)
- [ ] Is `checked_mul` used for all multiplications? Are `.unwrap()` calls replaced with `?` or `.ok_or(ErrorCode::...)`?
- [ ] Is `checked_div` used? Is the denominator verified non-zero before division?
- [ ] Is `checked_sub` used for the subtraction step? A `new_virtual_tokens > virtual_tokens` condition would underflow.
- [ ] After each trade, are both `virtual_sol_liquidity` and `virtual_token_liquidity` updated in the bonding curve account before any token transfer or SOL transfer CPI?

**State update ordering (checks-effects-interactions):**

- [ ] Confirm: state mutation (update bonding curve account) happens BEFORE external CPI calls (token transfer, SOL transfer).
- [ ] Is there any window between state write and token transfer where a reentrant CPI could observe stale state?

## Step 4 — DEX Migration DoS

Locate the migration instruction and scrutinize the pool creation path:

- [ ] Does migration unconditionally call `create_pool`? If so, an attacker can pre-create the Raydium/Orca/Meteora pool for this token pair before the bonding curve fills, causing `create_pool` to fail with an account-already-exists error — permanently bricking migration.
- [ ] Is there a fallback path: `if pool.data_is_empty() { create_pool } else { add_liquidity }`?
- [ ] If `add_liquidity` is the fallback, does it handle the case where the attacker's pool was seeded with a skewed price (dilution / slippage attack on migration)?
- [ ] Is the migration trigger (`tokens_sold >= tokens_to_sell`) checked atomically in the same instruction as the migration CPI, or is it a separate permissioned instruction? If separate, can it be called prematurely or repeatedly?
- [ ] Is the migration guarded against re-entrancy (e.g., a `is_migrated` flag set atomically before the CPI)?

## Step 5 — Division-by-Zero Edge Cases

Specifically test the boundary condition where `virtual_token_liquidity` approaches zero:

- [ ] At initialization: is `require!(virtual_token_liquidity > tokens_to_sell)`?
- [ ] During a buy: if `new_virtual_sol` somehow wraps or overflows to 0, is division guarded?
- [ ] During a sell: as `virtual_token_liquidity` increases, can it reach a value that causes `sol_out` to round to 0 (griefing sellers)?
- [ ] For exact-amount sells (sell all remaining tokens): does the calculation remain valid at the boundary?

## Step 6 — Access Control

- [ ] Global config (virtual liquidity params, fee params) — restricted to admin/owner only?
- [ ] Bonding curve account initialization — is there a uniqueness constraint (PDA seeded by mint) preventing duplicate initialization?
- [ ] Can any account update the bonding curve state outside of the buy/sell/migrate instructions?
- [ ] Fee recipient account — is it validated against a value stored in global config, or can a caller substitute an arbitrary account?

## Step 7 — Slippage Protection

- [ ] Buy instruction: is there a `minimum_tokens_out` parameter that causes the instruction to fail if slippage exceeds the user's tolerance?
- [ ] Sell instruction: is there a `minimum_sol_out` parameter?
- [ ] Are these checks applied AFTER the CPAMM calculation, not before?

## Output Format

```
# Solana Bonding Curve Audit Report
**Target:** $ARGUMENTS
**Date:** [date]
**Auditor:** [name]

## Summary
[1-3 sentence overview of the program and key findings]

## Findings

### [H-01] [Finding Title]
- **Severity**: Critical / High / Medium / Low / Info
- **Location**: `programs/[name]/src/instructions/[file].rs:[line]`
- **Description**: [Exact description of the vulnerability]
- **Proof of Concept**: [Minimal scenario demonstrating impact]
- **Recommendation**: [Specific fix]

[Repeat for each finding]

## Checklist Summary
[Reproduce the checklist from resources/checklist.md with pass/fail/N/A status for each item]

## Mathematical Verification
[Confirm or dispute the CPAMM invariant implementation; note any precision loss]
```

## Step 8 — Save Report

After presenting the report, ask:

> Save this report to a file? (yes / no)
> Default path: `audits/[program-name]-[YYYY-MM-DD].md`

If yes, create the `audits/` directory if needed and write the file.

## Resources

- `resources/checklist.md` — Full security checklist (standalone copy)
- `resources/patterns.md` — Vulnerable vs. secure code patterns
- `resources/references.md` — Reference implementations and further reading
