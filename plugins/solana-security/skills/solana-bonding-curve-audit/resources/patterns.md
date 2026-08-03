# Bonding Curve Code Patterns: Vulnerable vs. Secure

Reference for `solana-bonding-curve-audit`. Each pattern pair shows the vulnerable implementation and its secure counterpart.

---

## Pattern 1 — DEX Migration: Missing Pool Existence Check

### Vulnerable
```rust
// VULNERABLE: assumes pool does not exist yet
// An attacker can pre-create the Raydium pool for this mint before the
// bonding curve fills, causing create_pool to fail permanently (DoS on migration)
pub fn migrate_to_dex(ctx: Context<MigrateToDex>) -> Result<()> {
    raydium::create_pool(
        ctx.accounts.pool_program.to_account_info(),
        // ...
    )?;
    Ok(())
}
```

### Secure
```rust
// SECURE: check if pool exists, use add_liquidity if it does
pub fn migrate_to_dex(ctx: Context<MigrateToDex>) -> Result<()> {
    if ctx.accounts.pool.data_is_empty() {
        raydium::create_pool(/* ... */)?;
    } else {
        // Pool already exists (possibly pre-created by attacker or organic trading)
        // Add liquidity at current market price instead
        raydium::add_liquidity(/* ... */)?;
    }
    Ok(())
}
```

**Severity if missing:** High — permanent DoS on migration for affected token.

---

## Pattern 2 — Division by Zero: virtual_token_liquidity == tokens_to_sell

### Vulnerable
```rust
// VULNERABLE: if virtual_token_liquidity is initialized equal to tokens_to_sell,
// selling all tokens drives virtual_token_liquidity toward 0.
// On the final sell, new_virtual_token can reach 0, causing divide-by-zero panic.
let new_virtual_token = bonding_curve.virtual_token_liquidity
    .checked_add(tokens_in)
    .unwrap();
let sol_out = bonding_curve.virtual_sol_liquidity
    .checked_mul(tokens_in)
    .unwrap()
    .checked_div(new_virtual_token)  // panics if new_virtual_token == 0
    .unwrap();
```

### Secure
```rust
// SECURE: enforce virtual_token_liquidity > tokens_to_sell at initialization
// and use properly propagated checked arithmetic throughout
require!(
    global_config.virtual_token_liquidity > global_config.tokens_to_sell,
    ErrorCode::InvalidVirtualLiquidity
);

let new_virtual_token = bonding_curve.virtual_token_liquidity
    .checked_add(tokens_in)
    .ok_or(ErrorCode::MathOverflow)?;
require!(new_virtual_token > 0, ErrorCode::ZeroDenominator);
let sol_out = (bonding_curve.virtual_sol_liquidity as u128)
    .checked_mul(tokens_in as u128)
    .ok_or(ErrorCode::MathOverflow)?
    .checked_div(new_virtual_token as u128)
    .ok_or(ErrorCode::ZeroDenominator)? as u64;
```

**Severity if missing:** High — program panic (transaction failure) on edge-case sells; potential permanent lock of remaining SOL if the panic occurs at the migration boundary.

---

## Pattern 3 — Buy Calculation: Correct CPAMM Implementation

### Reference (Secure)
```rust
// tokens_out = virtual_token_liquidity
//            - (virtual_token_liquidity * virtual_sol_liquidity)
//              / (virtual_sol_liquidity + sol_in)
//
// Equivalently: tokens_out = virtual_tokens - (k / new_virtual_sol)
pub fn calculate_tokens_out(
    virtual_sol: u64,
    virtual_tokens: u64,
    sol_in: u64,
) -> Result<u64> {
    // Compute invariant k in u128 to avoid overflow
    let k = (virtual_sol as u128)
        .checked_mul(virtual_tokens as u128)
        .ok_or(ErrorCode::MathOverflow)?;
    let new_virtual_sol = (virtual_sol as u128)
        .checked_add(sol_in as u128)
        .ok_or(ErrorCode::MathOverflow)?;
    let new_virtual_tokens = k
        .checked_div(new_virtual_sol)
        .ok_or(ErrorCode::ZeroDenominator)?;
    // new_virtual_tokens should always be <= virtual_tokens (buying reduces token supply)
    let tokens_out = (virtual_tokens as u128)
        .checked_sub(new_virtual_tokens)
        .ok_or(ErrorCode::MathUnderflow)? as u64;
    Ok(tokens_out)
}
```

**What to check:** Confirm the codebase implementation matches this formula exactly. A common mistake is using `virtual_tokens * sol_in / (virtual_sol + sol_in)` which is an approximation and breaks the constant-product invariant.

---

## Pattern 4 — State Updates Before External Calls (CEI Pattern)

### Vulnerable
```rust
// VULNERABLE: state is updated AFTER the token transfer CPI
// A reentrant CPI from the token program (or a malicious token) could
// observe the old virtual_sol_liquidity before it is updated.
pub fn buy(ctx: Context<Buy>, sol_in: u64, min_tokens_out: u64) -> Result<()> {
    let tokens_out = calculate_tokens_out(...)?;
    // External call FIRST — violates CEI
    token::transfer(ctx.accounts.transfer_ctx(), tokens_out)?;
    // State update AFTER — vulnerable window
    bonding_curve.virtual_sol_liquidity += sol_in;
    bonding_curve.virtual_token_liquidity -= tokens_out;
    Ok(())
}
```

### Secure
```rust
// SECURE: state is updated before any external CPI
pub fn buy(ctx: Context<Buy>, sol_in: u64, min_tokens_out: u64) -> Result<()> {
    let tokens_out = calculate_tokens_out(...)?;
    require!(tokens_out >= min_tokens_out, ErrorCode::SlippageExceeded);
    // State update FIRST (effects before interactions)
    bonding_curve.virtual_sol_liquidity = bonding_curve.virtual_sol_liquidity
        .checked_add(sol_in).ok_or(ErrorCode::MathOverflow)?;
    bonding_curve.virtual_token_liquidity = bonding_curve.virtual_token_liquidity
        .checked_sub(tokens_out).ok_or(ErrorCode::MathUnderflow)?;
    // External calls AFTER state is committed
    token::transfer(ctx.accounts.transfer_ctx(), tokens_out)?;
    Ok(())
}
```

**Severity if missing:** Medium — Solana's single-threaded execution limits classic reentrancy, but malicious token programs or future protocol changes could exploit stale state reads.

---

## Pattern 5 — Virtual Liquidity Mutability Post-Launch

### Vulnerable
```rust
// VULNERABLE: admin can update virtual liquidity after launch,
// reshaping the bonding curve mid-lifecycle and manipulating price
pub fn update_global_config(
    ctx: Context<UpdateConfig>,
    new_virtual_sol: u64,
    new_virtual_tokens: u64,
) -> Result<()> {
    require!(ctx.accounts.admin.key() == ctx.accounts.config.admin, ErrorCode::Unauthorized);
    ctx.accounts.config.virtual_sol_liquidity = new_virtual_sol;   // can move price to any value
    ctx.accounts.config.virtual_token_liquidity = new_virtual_tokens;
    Ok(())
}
```

### Secure
```rust
// SECURE: virtual liquidity parameters are write-once (set at initialization only)
// Separate update function exists only for fee parameters, not curve shape
pub fn initialize_global_config(
    ctx: Context<InitializeConfig>,
    virtual_sol: u64,
    virtual_tokens: u64,
    // ...
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.virtual_sol_liquidity = virtual_sol;     // set once
    config.virtual_token_liquidity = virtual_tokens; // set once
    config.is_initialized = true;
    Ok(())
}
// No update_virtual_liquidity instruction exists
```

**Severity if missing:** High — admin rug vector; can set price to near-zero to extract all SOL from active bonding curves.
