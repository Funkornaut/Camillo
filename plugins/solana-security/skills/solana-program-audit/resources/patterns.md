# Solana Security Code Patterns

## 1. Owner Checks

### Vulnerable (Anchor)
```rust
// No owner validation — accepts any account with matching layout
pub vault: UncheckedAccount<'info>,
```

### Secure (Anchor)
```rust
// Automatic owner check via typed account
pub vault: Account<'info, VaultAccount>,

// Or explicit constraint when UncheckedAccount is needed
#[account(owner = crate::ID)]
pub vault: UncheckedAccount<'info>,
```

### Secure (Pinocchio)
```rust
impl<'a> TryFrom<&'a [AccountView]> for DepositAccounts<'a> {
    fn try_from(accounts: &'a [AccountView]) -> Result<Self, Self::Error> {
        let [vault, ..] = accounts else { return Err(ProgramError::NotEnoughAccountKeys); };
        if !vault.is_owned_by(&crate::ID) {
            return Err(ProgramError::InvalidAccountOwner);
        }
        Ok(Self { vault })
    }
}
```

---

## 2. Signer Checks

### Vulnerable (Pinocchio)
```rust
// authority account used without signer check
let authority = &accounts[0];
// ... authority.key() used to verify ownership
```

### Secure (Anchor)
```rust
pub authority: Signer<'info>,
// or
#[account(signer)]
pub authority: UncheckedAccount<'info>,
```

### Secure (Pinocchio)
```rust
if !authority.is_signer() {
    return Err(ProgramError::MissingRequiredSignature);
}
```

---

## 3. Arbitrary CPI

### Vulnerable
```rust
// Program ID taken from instruction input — attacker substitutes malicious program
pub token_program: AccountInfo<'info>,
// ...
let cpi_ctx = CpiContext::new(ctx.accounts.token_program.clone(), ...);
```

### Secure (Anchor)
```rust
// Typed program account enforces program ID
pub token_program: Program<'info, Token>,

// Or explicit check for dual Token / Token-2022 support
pub token_program: Interface<'info, TokenInterface>,
```

### Secure (Pinocchio)
```rust
if self.accounts.token_program.key() != &pinocchio_token::ID {
    return Err(ProgramError::IncorrectProgramId);
}
```

---

## 4. Reinitialization

### Vulnerable
```rust
// init_if_needed allows attacker to reinitialize and take ownership
#[account(init_if_needed, payer = payer, space = 8 + Data::LEN)]
pub account: Account<'info, Data>,
```

### Secure (Anchor)
```rust
// init fails if account already exists
#[account(init, payer = payer, space = 8 + Data::LEN)]
pub account: Account<'info, Data>,
```

### Secure (Pinocchio)
```rust
let data = account.try_borrow_data()?;
if data[0] == ACCOUNT_DISCRIMINATOR {
    return Err(ProgramError::AccountAlreadyInitialized);
}
```

---

## 5. PDA Seeds

### Vulnerable
```rust
// Shared across all users with same mint — "master key"
seeds = [b"vault", pool.mint.as_ref()]
```

### Secure
```rust
// User-specific — unique per user
seeds = [b"vault", owner.key().as_ref()]
// or
seeds = [b"vault", user_state.key().as_ref(), owner.key().as_ref()]
```

---

## 6. Type Cosplay / Discriminators

### Vulnerable (Pinocchio)
```rust
// No discriminator check — attacker passes wrong account type
let config = Config::from_bytes(&account.try_borrow_data()?)?;
// proceeds without verifying this is actually a Config account
```

### Secure (Pinocchio)
```rust
let data = account.try_borrow_data()?;
if data[0] != Config::DISCRIMINATOR {
    return Err(ProgramError::InvalidAccountData);
}
let config = Config::from_bytes(&data)?;
```

### Secure (Anchor)
```rust
// #[account] macro automatically adds 8-byte discriminator
#[account]
pub struct Config {
    pub authority: Pubkey,
    pub value: u64,
}
// Account<'info, Config> validates discriminator on deserialization
```

---

## 7. Duplicate Mutable Accounts

### Vulnerable
```rust
pub fn transfer(ctx: Context<Transfer>, amount: u64) -> Result<()> {
    // from and to could be the same account
    let from_balance = ctx.accounts.from.amount;
    let to_balance = ctx.accounts.to.amount;
    // ...
}
```

### Secure
```rust
pub fn transfer(ctx: Context<Transfer>, amount: u64) -> Result<()> {
    require!(
        ctx.accounts.from.key() != ctx.accounts.to.key(),
        ProgramError::InvalidArgument
    );
    // ...
}
```

---

## 8. Secure Account Closure

### Vulnerable
```rust
// Lamports drained but data remains — revival possible
**account.lamports.borrow_mut() = 0;
// Data not cleared
```

### Secure (Anchor)
```rust
#[account(mut, close = destination)]
pub account: Account<'info, Data>,
```

### Secure (Pinocchio)
```rust
pub fn close_account(account: &AccountView, destination: &AccountView) -> ProgramResult {
    destination.set_lamports(destination.lamports() + account.lamports())?;
    account.close()  // Zeros data, removes ownership
}
```

---

## 9. Data Matching

### Vulnerable
```rust
// Authority type matches but no field comparison
pub authority: Signer<'info>,
pub config: Account<'info, Config>,
// config.authority might not match authority.key()
```

### Secure (Anchor)
```rust
#[account(has_one = authority @ ProgramError::InvalidArgument)]
pub config: Account<'info, Config>,
pub authority: Signer<'info>,
```

### Secure (Pinocchio)
```rust
let config_data = Config::from_bytes(&config.try_borrow_data()?)?;
if config_data.authority != *authority.key() {
    return Err(ProgramError::InvalidAccountData);
}
```

---

## Arithmetic

### Vulnerable
```rust
let new_balance = balance + amount;  // overflows silently in release builds
```

### Secure
```rust
let new_balance = balance
    .checked_add(amount)
    .ok_or(ProgramError::ArithmeticOverflow)?;
```
