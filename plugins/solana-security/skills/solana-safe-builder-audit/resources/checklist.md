# Safe Builder Security Checklist

Full itemized checklist for `solana-safe-builder-audit`. Work through the applicable sections for every audit.

---

## Shared Base — Framework-Agnostic Rules

### Account Validation
- [ ] Signer check (`is_signer`) on every account that must authorize an action
- [ ] Owner check (`account.owner == expected_program_id`) before reading account data
- [ ] Cross-account relationship validation (`has_one` in Anchor; manual pubkey compare in native)
- [ ] Discriminator check on every deserialized account (auto via `#[account]` in Anchor; manual u8 tag in native/Pinocchio)
- [ ] Reinitialization guard — `init` constraint (Anchor) or `initialized: bool` flag (native)
- [ ] Writable flag enforcement — `mut` only on accounts that need to be written

### PDA Safety
- [ ] Canonical bump stored at init (`find_program_address`), reused via `create_program_address`
- [ ] PDA seeds include user pubkey for user-specific accounts (no PDA sharing)
- [ ] Unique seed prefixes per PDA type (prevent seed collision)
- [ ] User-supplied bumps never accepted

### Arithmetic
- [ ] Checked arithmetic (`.checked_add/sub/mul/div()`) on all financial values — no raw operators
- [ ] Multiply before divide to preserve precision
- [ ] Slippage / `min_amount_out` parameter required in any pricing/swap instruction

### Account Identity
- [ ] Duplicate mutable account constraint (`key() != key()`) for any two accounts that must be distinct

### CPI Hygiene
- [ ] CPI program ID verified before invoke (typed `Program<T>` or `require_keys_eq!`)
- [ ] No arbitrary CPI — never invoke user-supplied program addresses without allowlist check
- [ ] Post-CPI state reload before using account data
- [ ] CPI return values propagated with `?` — never discarded
- [ ] `invoke_signed` used only when PDA must sign; never elevate non-signers
- [ ] State mutations happen AFTER all CPIs succeed

### Sysvars
- [ ] Sysvar accounts verified against canonical sysvar addresses

### Account Lifecycle
- [ ] Account close performs: zero data → transfer lamports → assign to System Program
- [ ] Lamport destination on close is a trusted address, never user-supplied arbitrary account
- [ ] New accounts funded with `rent.minimum_balance(size)`, never hardcoded lamport values

### Token Handling
- [ ] Token operations use `transfer_checked` + `token_interface` (Token-2022 compatible)
- [ ] `remaining_accounts` iterated with same ownership/signer/type checks as named accounts

### Logic Correctness
- [ ] All logically coupled fields reset atomically in close/completion paths
- [ ] Single canonical time unit throughout all time-dependent logic (slots vs. seconds — never mixed)

### Mint / Input Safety
- [ ] Mint close authority is `None` at initialization
- [ ] Variable-length inputs (URIs, messages) have enforced max lengths before encoding
- [ ] Events emit fixed-size structured data, not free-form strings (Solana truncates logs ~10 KB)

---

## Anchor-Specific

- [ ] `Account<'info, T>` used for all typed data (not raw `AccountInfo`)
- [ ] `UncheckedAccount` has `/// CHECK:` comment explaining safety
- [ ] `has_one` constraint for every cross-account relationship
- [ ] `seeds + bump` constraint uses stored canonical bump (not user-provided)
- [ ] `init` preferred over `init_if_needed`; if `init_if_needed` used, add reinitialization guard
- [ ] `close = <trusted_recipient>` constraint used for account closing
- [ ] `realloc` with `zero_init = true` when increasing account after prior shrink
- [ ] `ctx.accounts.<name>.reload()?` after any CPI that modifies that account
- [ ] `Interface<'info, TokenInterface>` and `InterfaceAccount` for Token-2022 compatibility
- [ ] `token_interface::transfer_checked` used (not legacy `token::transfer`)
- [ ] `#[error_code]` with descriptive messages for all custom errors
- [ ] `require!` / `require_keys_eq!` macros used (not raw `if/return Err`)
- [ ] `overflow-checks = true` in `[profile.release]`

---

## Native Rust-Specific

- [ ] Validation sequence on every account: key → owner → signer → writable → discriminator → data
- [ ] Manual discriminator per account type (first byte(s) as type tag)
- [ ] Data length pre-check before `try_from_slice` deserialization
- [ ] `try_from_slice` used for all deserialization (no raw byte casting/transmutes)
- [ ] No `unwrap()` / `expect()` in instruction handlers
- [ ] `create_program_address` used on subsequent calls (stored bump), not `find_program_address`
- [ ] `invoke` vs `invoke_signed` selected correctly
- [ ] Post-CPI: re-borrow and re-deserialize account data manually
- [ ] Custom error enum with `From<MyError> for ProgramError` conversion
- [ ] Initialization guard — verify data is all zeros before writing (prevent reinit at recycled address)

---

## Pinocchio-Specific

- [ ] Struct padded to 8-byte alignment (`_padding` field)
- [ ] Discriminator checked before any field access via `bytemuck`
- [ ] Account data length checked before `bytemuck::from_bytes`
- [ ] `TryFrom<&[AccountInfo]>` validation struct pattern used
- [ ] Post-CPI: re-borrow and re-cast (no `.reload()` equivalent — manual)
- [ ] `overflow-checks = true` in `[profile.release]`
- [ ] Pinocchio is unaudited — flag as requiring extra manual review for Critical programs

---

## NFT / Metaplex CPI (if applicable)

- [ ] `token_metadata_program` key verified via `require_keys_eq!` against hardcoded `TOKEN_METADATA_PROGRAM_ID` before any invoke
- [ ] `invoke_signed` uses stored canonical bump as signer seeds
- [ ] `reload()` called on mint config after all Metaplex CPIs before mutating supply counters

---

## SOL Balance Guard (if program transfers SOL via CPI)

- [ ] Payer lamport balance recorded before CPI
- [ ] Post-CPI assertion: `balance_before - balance_after <= expected_price + buffer`
- [ ] Buffer accounts for transaction fees only — not open-ended
