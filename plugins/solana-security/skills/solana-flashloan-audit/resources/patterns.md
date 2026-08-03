# Flash Loan Code Patterns

## Vulnerable Patterns

### 1. Balance as Trust Signal (No Protection)
```rust
pub fn calculate_price(ctx: Context<CalcPrice>) -> Result<()> {
    let reserve_a = ctx.accounts.reserve_a.amount;
    let reserve_b = ctx.accounts.reserve_b.amount;
    let price = reserve_a.checked_div(reserve_b).unwrap();
    // Price can be manipulated via flash loan
    Ok(())
}
```

### 2. Optional Instructions Sysvar
```rust
#[derive(Accounts)]
pub struct Deposit<'info> {
    // BAD: attacker can omit this account to bypass the check
    pub instructions: Option<AccountInfo<'info>>,
}
```

### 3. Adjacent-Only Check
```rust
// BAD: only checks the previous instruction
let prev = get_instruction_relative(-1, &ixs)?;
require!(prev.program_id != LENDING_ID, FlashLoanDetected);
// Attacker places lending instruction 2+ positions before
```

## Secure Patterns

### 1. Full Transaction Scan
```rust
pub fn protected_deposit(ctx: Context<ProtectedDeposit>, amount: u64) -> Result<()> {
    let ixs = ctx.accounts.instructions.to_account_info();

    let mut i = 0u16;
    while let Ok(ix) = load_instruction_at_checked(i as usize, &ixs) {
        require!(
            !DENIED_PROGRAMS.contains(&ix.program_id),
            ErrorCode::FlashLoanDetected
        );
        i += 1;
    }

    // Safe to use balance-dependent logic
    Ok(())
}
```

### 2. Single-Instruction Enforcement
```rust
// Strictest: require the transaction contains only this instruction
let current = load_current_index_checked(&ixs)?;
let mut count = 0;
while load_instruction_at_checked(count, &ixs).is_ok() {
    count += 1;
}
require!(count == 1, ErrorCode::FlashLoanDetected);
```

### 3. Required Sysvar Account
```rust
#[derive(Accounts)]
pub struct ProtectedAction<'info> {
    /// CHECK: Instructions sysvar — required, validated by address constraint
    #[account(address = solana_program::sysvar::instructions::ID)]
    pub instructions: AccountInfo<'info>,
}
```

## Detection Grep Patterns

```bash
# Find balance-dependent logic
rg "\.amount" --type rust -C 3

# Find existing introspection
rg "sysvar::instructions" --type rust
rg "Sysvar1nstructions" --type rust
rg "load_instruction_at" --type rust
rg "get_instruction_relative" --type rust

# Find oracle reads
rg "price|oracle|feed" --type rust -i

# Find governance/voting logic
rg "vote|governance|proposal" --type rust -i
```
