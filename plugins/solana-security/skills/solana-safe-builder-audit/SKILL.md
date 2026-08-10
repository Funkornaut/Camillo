---
name: solana-safe-builder-audit
description: >
  Audits Solana programs (Anchor, Native Rust, or Pinocchio) against the Safe Solana Builder
  security ruleset. Use when reviewing any new or existing Solana program for foundational
  security properties: account validation, PDA safety, CPI hygiene, arithmetic correctness,
  token handling, and account lifecycle management.
allowed-tools: Read, Grep, Glob, Bash, Write
---

# Solana Safe Builder Audit

Audit the Solana program at `$ARGUMENTS` using the Safe Solana Builder ruleset. Read `resources/checklist.md` for the full itemized checklist and `resources/patterns.md` for vulnerable vs. secure code patterns before beginning.

## Step 1 — Detect Framework and Risk Level

**Framework** — scan for:
- `anchor_lang` imports or `#[program]` macro → Anchor
- `solana_program` without Anchor macros → Native Rust
- `pinocchio` crate imports → Pinocchio

**Risk Level:**
- **Low** — no SOL/token custody, no CPI, single user
- **Medium** — token transfers, basic CPI, multi-user state
- **Critical** — vaults, multi-CPI chains, admin keys, high TVL

Critical programs require a "High-Risk Decisions" section covering every admin key, upgrade authority, and irreversible state transition.

## Step 2 — Shared Base Checks (All Frameworks)

Walk every instruction handler and account struct. Check each item in `resources/checklist.md` under "Shared Base":

- **Account Validation**: signer checks, owner checks, discriminator verification, reinitialization guards, `mut` flags only on written accounts
- **PDA Safety**: bumps stored at init, re-derived via `create_program_address`, seeds include user pubkey for user-specific PDAs, unique seed prefixes per type
- **Arithmetic**: all financial math uses `checked_*` operators; multiply before divide; slippage param on swap/pricing instructions
- **CPI Hygiene**: program ID verified before every invoke, no arbitrary CPI, post-CPI state reload, return values propagated with `?`, state mutated after CPIs succeed
- **Token Handling**: `transfer_checked` + `token_interface` used; `InterfaceAccount` for mint/token accounts
- **Account Close**: zero data → transfer lamports → assign to System Program; closing by lamport drain only is a revival vulnerability
- **Misc**: single time unit throughout, mint close authority is `None`, variable-length inputs have max lengths, `remaining_accounts` validated same as named accounts

## Step 3 — Framework-Specific Checks

Run the appropriate section from `resources/checklist.md`:

- **Anchor**: `Account<'info, T>` for all typed data, `/// CHECK:` on all `UncheckedAccount`, `has_one` for cross-account relationships, stored canonical bump in constraints, `init` over `init_if_needed`, `reload()` after every mutating CPI, `overflow-checks = true` in `Cargo.toml`
- **Native Rust**: key → owner → signer → writable → discriminator → data validation sequence, `try_from_slice` for all deserialization, no `unwrap()` in handlers, stored bump re-use, re-borrow after CPI
- **Pinocchio**: 8-byte struct alignment, discriminator before field access via `bytemuck`, `TryFrom<&[AccountInfo]>` pattern, `overflow-checks = true`; flag Critical-risk programs for extra manual review

## Step 4 — NFT / Metaplex CPI (if applicable)

If the program calls Metaplex: verify `token_metadata_program` key against `TOKEN_METADATA_PROGRAM_ID`, use `invoke_signed` with stored canonical bump, call `reload()` on mint config after all Metaplex CPIs.

## Step 5 — SOL Balance Checks (if applicable)

If SOL is transferred via CPI: record payer lamport balance before CPI, verify post-CPI drain does not exceed expected amount.

## Output Format

```markdown
# Safe Builder Audit Report — [Program Name]

## Metadata
- **Framework**: Anchor | Native Rust | Pinocchio
- **Risk Level**: Low | Medium | Critical
- **Files Reviewed**: [list]
- **Date**: [date]

## Summary
[2-3 sentence overview of security posture]

## Findings (ordered by severity)

### [S-01] [Finding Title]
- **Severity**: Critical | High | Medium | Low | Info
- **Location**: `file:line`
- **Description**: [What is wrong and why it matters]
- **Recommendation**: [Specific fix referencing patterns.md where applicable]

## High-Risk Decisions (Critical programs only)
| Component | Decision | Rationale | Risk |
|-----------|----------|-----------|------|

## Checklist Summary
[X/Y shared base checks passed]
[X/Y framework-specific checks passed]

## References
- Safe Solana Builder: https://github.com/Frankcastleauditor/safe-solana-builder
```

## Step 6 — Save Report

After presenting the report, ask:

> Save this report to a file? (yes / no)
> Default path: `audits/[program-name]-[YYYY-MM-DD].md`

If yes, create the `audits/` directory if needed and write the file.
