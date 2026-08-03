# Safe Builder Code Patterns

Reference patterns for `solana-safe-builder-audit`. Each section shows the vulnerable pattern followed by the secure replacement.

---

## 1. PDA Bump — Canonical Storage and Reuse

### Anchor

**At init** — Anchor stores bump automatically via `bump` in constraints:
```rust
#[account(
    init,
    payer = authority,
    space = MintConfig::LEN,
    seeds = [b"mint_config"],
    bump,
)]
pub mint_config: Account<'info, MintConfig>,

// Persist it
config.bump = ctx.bumps.mint_config;
```

**On subsequent calls** — reuse stored bump, never re-derive:
```rust
#[account(
    mut,
    seeds = [b"mint_config"],
    bump = mint_config.bump,  // stored canonical bump
)]
pub mint_config: Account<'info, MintConfig>,
```

**Vulnerable** — user controls bump, can pass non-canonical value:
```rust
// VULNERABLE
pub fn withdraw(ctx: Context<Withdraw>, user_bump: u8) -> Result<()> {
    let seeds = &[b"vault", ctx.accounts.user.key().as_ref(), &[user_bump]];
    // attacker can derive colliding PDA
```

---

## 2. Post-CPI State Reload

**Vulnerable** — using stale in-memory value after CPI modifies the account:
```rust
// VULNERABLE
token::transfer(cpi_ctx, amount)?;
// config.balance still reflects pre-CPI state
require!(config.balance >= min_balance, ...); // stale check
```

**Secure** — reload before using updated values:
```rust
// Anchor
token::transfer(cpi_ctx, amount)?;
ctx.accounts.config.reload()?;  // fresh on-chain state
require!(ctx.accounts.config.balance >= min_balance, ...);

// Native Rust / Pinocchio — re-borrow and re-deserialize manually
let data = account.try_borrow_data()?;
let state = MyState::try_from_slice(&data)?;
```

---

## 3. Post-CPI State Mutation — After All CPIs Succeed

```rust
// Secure: all CPIs first, mutations last
token::transfer(cpi_ctx, amount)?;
ctx.accounts.mint_config.reload()?;

let config = &mut ctx.accounts.mint_config;
config.current_supply = config
    .current_supply
    .checked_add(1)
    .ok_or(MintError::ArithmeticOverflow)?;
```

---

## 4. SOL Balance Check Around CPI

```rust
let payer_balance_before = ctx.accounts.payer.lamports();

system_program::transfer(cpi_ctx, config.price)?;

let payer_balance_after = ctx.accounts.payer.lamports();
require!(
    payer_balance_before
        .checked_sub(payer_balance_after)
        .ok_or(MintError::ArithmeticOverflow)?
        <= config.price.checked_add(10_000).ok_or(MintError::ArithmeticOverflow)?,
    MintError::ExcessiveSolSpend
);
```

---

## 5. Double-Mint / Reinitialization Guard

```rust
// State flag checked at instruction entry
require!(!entry.has_minted, MintError::AlreadyMinted);
// ... after all logic succeeds:
entry.has_minted = true;
```

---

## 6. Metaplex CPI — Program ID Verification

```rust
require_keys_eq!(
    ctx.accounts.token_metadata_program.key(),
    TOKEN_METADATA_PROGRAM_ID,
    MintError::InvalidMetadataProgram
);

anchor_lang::solana_program::program::invoke_signed(
    &create_metadata_ix,
    &[...],
    &[config_seeds],  // signer seeds use stored canonical bump
)?;
```

---

## 7. Account Close

### Anchor — via constraint (preferred)
```rust
#[account(
    mut,
    close = authority,  // zeroes data, transfers lamports, assigns to System Program
    seeds = [b"whitelist", whitelist_entry.user.as_ref()],
    bump = whitelist_entry.bump,
)]
pub whitelist_entry: Account<'info, WhitelistEntry>,
```

### Native Rust — manual 3-step close
```rust
// Step 1: Transfer lamports
let dest_lamports = recipient.lamports();
**recipient.lamports.borrow_mut() = dest_lamports
    .checked_add(account_to_close.lamports())
    .ok_or(MyError::Overflow)?;
**account_to_close.lamports.borrow_mut() = 0;

// Step 2: Assign ownership to System Program
account_to_close.assign(&system_program::ID);

// Step 3: Realloc to 0 bytes
account_to_close.realloc(0, false)?;
```

**Vulnerable** — lamport-drain only, allows account revival:
```rust
// VULNERABLE: data and owner not cleared
**account_to_close.lamports.borrow_mut() = 0;
**recipient.lamports.borrow_mut() += closing_balance;
// Account can be revived at same address with recycled lamports
```

---

## 8. Native Rust — Mandatory Account Validation Sequence

Apply in this exact order for every data account:
```rust
// 1. Key check (for fixed/known accounts)
if clock_sysvar.key != &sysvar::clock::ID {
    return Err(ProgramError::InvalidArgument);
}
// 2. Owner check
if account.owner != program_id {
    return Err(ProgramError::IncorrectProgramId);
}
// 3. Signer check
if !authority.is_signer {
    return Err(ProgramError::MissingRequiredSignature);
}
// 4. Writable check
if !vault.is_writable {
    return Err(ProgramError::InvalidAccountData);
}
// 5. Discriminator
let data = account.try_borrow_data()?;
if data[0] != VAULT_DISCRIMINATOR {
    return Err(MyError::InvalidAccountType.into());
}
// 6. Data length + deserialization
if account.data_len() < Vault::LEN {
    return Err(ProgramError::InvalidAccountData);
}
let vault = Vault::try_from_slice(&account.data.borrow())?;
```

---

## 9. Pinocchio — Zero-Copy Account with Discriminator

```rust
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable)]
pub struct Vault {
    pub discriminator: u8,
    pub owner: [u8; 32],
    pub balance: u64,
    pub bump: u8,
    pub _padding: [u8; 6],  // align to 8 bytes
}

impl Vault {
    pub const LEN: usize = std::mem::size_of::<Self>();

    pub fn from_account(account: &AccountInfo) -> Result<&Self, ProgramError> {
        let data = account.try_borrow_data()?;
        if data.len() < Self::LEN { return Err(ProgramError::InvalidAccountData); }
        if data[0] != VAULT_DISCRIMINATOR { return Err(ProgramError::InvalidAccountData); }
        Ok(bytemuck::from_bytes(&data[..Self::LEN]))
    }
}
```

---

## 10. Token-2022 Compatibility

**Vulnerable** — legacy transfer fails silently with Token-2022 mints:
```rust
// VULNERABLE with Token-2022
token::transfer(cpi_ctx, amount)?;
```

**Secure**:
```rust
// Works with both SPL Token and Token-2022
token_interface::transfer_checked(cpi_ctx, amount, decimals)?;
```

Account types:
```rust
// Vulnerable (Token only)
pub mint: Account<'info, Mint>,

// Secure (Token + Token-2022)
pub mint: InterfaceAccount<'info, Mint>,
pub token_program: Interface<'info, TokenInterface>,
```
