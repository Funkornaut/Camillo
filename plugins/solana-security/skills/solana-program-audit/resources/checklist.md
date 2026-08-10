# Solana Program Security Checklist

Source: Solana Foundation official security playbook + Camillo v2 synthesis

## Pre-Audit

- [ ] Identify framework: Anchor, Pinocchio, or native
- [ ] Map all instruction handlers
- [ ] Map all account structs and their validation
- [ ] Identify CPI callsites
- [ ] Identify token program variant(s) used (SPL Token, Token-2022, or both)

## 1. Owner Checks

- [ ] All accounts holding program data validated as owned by program
- [ ] No `UncheckedAccount` / `AccountInfo` used where typed accounts apply
- [ ] All Pinocchio `TryFrom` implementations call `.is_owned_by(&crate::ID)` on program-owned accounts
- [ ] System program accounts validated against `system_program::ID`
- [ ] Token program accounts validated against `spl_token::ID` or `spl_token_2022::ID`

## 2. Signer Checks

- [ ] Every authority account validated as signer
- [ ] Anchor: `Signer<'info>` type or `#[account(signer)]` constraint
- [ ] Pinocchio: `.is_signer()` called in `TryFrom` before use
- [ ] Admin/upgrade authority verified on admin-only instructions

## 3. CPI Safety

- [ ] No arbitrary CPI — all program targets are validated
- [ ] Anchor: CPI targets use `Program<'info, T>` (not raw `AccountInfo`)
- [ ] Pinocchio: `.key() == &known_program::ID` check before invoke
- [ ] No excess writable/signer privileges passed to CPI callees
- [ ] State re-read and re-validated after any CPI that could modify accounts

## 4. Reinitialization Prevention

- [ ] Initialization functions check discriminator or initialized flag first
- [ ] `init_if_needed` not used (allows reinitialization attacks)
- [ ] Anchor `init` constraint used (creates account — fails if exists)
- [ ] Pinocchio: discriminator byte checked before writing

## 5. PDA Seed Uniqueness

- [ ] Every PDA's seeds include user-specific identifier(s)
- [ ] No PDAs seeded only by global state (mint, program config)
- [ ] Seeds: user wallet pubkey, user vault pubkey, or unique ID included
- [ ] Canonical bump stored and re-validated on each use

## 6. Discriminators (Type Cosplay Prevention)

- [ ] Anchor: `#[account]` macro on all data structs (automatic discriminator)
- [ ] Pinocchio: discriminator byte validated in `TryFrom` before processing
- [ ] Discriminators unique across all account types in the program
- [ ] `[0]` discriminator not used (conflicts with uninitialized accounts)

## 7. Duplicate Mutable Accounts

- [ ] Any instruction accepting two mutable accounts of same type checks `key_a != key_b`
- [ ] Source/destination token account pairs validated for inequality
- [ ] Vault/treasury pairs validated for inequality

## 8. Secure Account Closure

- [ ] Lamports transferred to destination
- [ ] Account data zeroed / discriminator cleared
- [ ] Anchor: `#[account(close = destination)]` constraint used
- [ ] Pinocchio: `account.close()` called (zeros data and removes ownership)
- [ ] No manual lamport-zeroing without data clearing

## 9. Data Matching

- [ ] Stored authority field compared against signer's key
- [ ] Anchor: `has_one` constraint on all authority relationships
- [ ] Pinocchio: explicit `stored.authority != *signer.key()` comparison
- [ ] Token account mint validated against expected mint

## Arithmetic

- [ ] All token/lamport arithmetic uses `checked_add`, `checked_sub`, `checked_mul`, `checked_div`
- [ ] No unchecked casts between integer types
- [ ] No direct `+`, `-`, `*`, `/` on amounts outside `checked_*` calls

## Client-Side

- [ ] Transaction simulated before signing (where UX allows)
- [ ] Confirmation tracked by chain state, not client-side callback
- [ ] Blockhash expiry handled with retry logic
- [ ] No hardcoded mainnet RPC in dev/test code
- [ ] Token program variant detected at runtime (not assumed)
