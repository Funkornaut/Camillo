---
name: solana-lamport-transfer-audit
description: >
  Audits Solana programs for dangerous lamport transfer patterns including transfers to
  executable accounts, sub-rent-exempt transfers, and write-demoted reserved accounts.
  Use when reviewing any Solana program that transfers SOL/lamports to caller-supplied
  or external accounts, implements refund/reimbursement logic, or uses a "king" or
  "beneficiary" account pattern.
allowed-tools: Read, Grep, Glob, Bash, Write
---

# Solana Lamport Transfer Audit

Analyze the Solana program at `$ARGUMENTS` for hidden lamport transfer vulnerabilities.
This skill targets three distinct bug classes — transfers to executable accounts, transfers
that leave a recipient below rent-exemption, and write-demotion of reserved/system accounts
— all of which can permanently break program logic or lock funds.

Grep for all lamport mutation sites, then trace each one back to its recipient account to
determine if all three safety conditions are validated before the transfer executes.

See `resources/checklist.md` for the full security checklist and `resources/patterns.md`
for vulnerable vs. secure code patterns.

## Analysis Areas

### 1. Executable Account Guard

The Solana runtime rejects lamport transfers to accounts marked executable (`AccountInfo::executable == true`),
returning an `ExecutableLamportChange` error. Any transfer to a caller-supplied account that lacks an
`!account.executable` check will fail at runtime and may brick program flows.

- Search for all `try_borrow_mut_lamports` and `set_lamports` call sites
- For each site, check whether the recipient account has a pre-transfer `executable` guard
- Flag any transfer where the recipient is accepted as a user-supplied `AccountInfo` without checking `executable`
- Note: this restriction is expected to be removed for loader-v4 accounts in SIMD-0162, but is currently enforced

### 2. Rent-Exemption Enforcement

Accounts that drop below the rent-exempt minimum are eligible for garbage collection by the runtime.
A transfer that leaves a recipient account sub-rent-exempt can silently destroy that account.

- For each transfer site, check if the post-transfer balance is validated with `Rent::is_exempt(new_balance, data_len)`
- Look for uses of `Rent::get()?` before transfers to caller-supplied accounts
- Flag transfers that use a hardcoded amount without validating the recipient's existing balance
- Pay attention to `checked_add` / overflow safety on balance arithmetic

### 3. Write-Demotion / Reserved Account Validation

During message sanitization, the runtime silently downgrades writable accounts to read-only if they
appear on the reserved account list (built-in programs, precompiles, sysvars) or if an upgradable
loader is missing. Programs that assume writability of externally-supplied accounts may be silently
broken after a feature gate activation.

- Check whether any "beneficiary", "king", or fee-recipient accounts are validated against known reserved pubkeys
- Look for patterns where the program permanently stores an external pubkey as a refund target
- Flag code paths where a previously-registered account is trusted to remain writable without re-validation
- Check for `is_reserved_account()` or equivalent allowlist enforcement before accepting a lamport recipient

### 4. PDA Vault Pattern Assessment

The safest mitigation is to never push lamports to arbitrary external accounts — instead, store refunds
in a PDA vault and let users pull their own funds.

- Determine whether the program uses a push or pull model for lamport disbursement
- If push model: confirm all three guards (non-executable, rent-exempt, non-reserved) are in place
- If pull model via PDA vault: verify PDA seeds include the user pubkey and that withdrawal authorization is enforced

### 5. High-Risk Code Path Discovery

- `grep -rn "try_borrow_mut_lamports\|set_lamports\|transfer.*lamport" $ARGUMENTS/src/`
- `grep -rn "AccountInfo" $ARGUMENTS/src/ | grep -v "constraint\|require\|assert"` — unguarded AccountInfo usage
- Look for any `Reimburse`, `Refund`, `Withdraw`, `Claim`, or `Payout` instruction handlers
- Review the account validation structs (`#[derive(Accounts)]`) for all such handlers

## Step 6 — Save Report

After presenting the report, ask:

> Save this report to a file? (yes / no)
> Default path: `audits/[program-name]-[YYYY-MM-DD].md`

If yes, create the `audits/` directory if needed and write the file.

## Output Format

```
# Solana Lamport Transfer Audit Report

**Target**: $ARGUMENTS
**Date**: [date]

## Summary

[1-3 sentence overview of findings: number of transfer sites found, which guards are present/missing,
overall risk posture]

## Findings (ordered by severity)

### [S-01] [Finding Title]
- **Severity**: Critical / High / Medium / Low / Info
- **Location**: `file.rs:line`
- **Description**: [What is wrong and why it is exploitable or dangerous]
- **Recommendation**: [Specific fix — add executable check, add rent-exempt check, switch to PDA vault, etc.]

[... repeat for each finding ...]

## Transfer Sites Inventory

| Location | Recipient Type | Executable Guard | Rent-Exempt Guard | Reserved Guard | Risk |
|----------|---------------|-----------------|-------------------|----------------|------|
| `file.rs:42` | User-supplied AccountInfo | No | No | No | Critical |
| `file.rs:88` | PDA (program-controlled) | N/A | N/A | N/A | Safe |

## Recommendations

1. [Highest priority action]
2. [Second priority]
3. [Additional hardening]
```
