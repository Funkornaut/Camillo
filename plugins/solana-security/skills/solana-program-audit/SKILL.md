---
name: solana-program-audit
description: >
  Comprehensive security audit of Solana programs covering all 9 official vulnerability categories:
  missing owner/signer checks, arbitrary CPI, reinitialization, PDA sharing, type cosplay, duplicate
  mutable accounts, revival attacks, and data matching. Covers both Anchor and Pinocchio frameworks.
  Use when reviewing any Solana on-chain program for security vulnerabilities.
allowed-tools: Read, Grep, Glob, Bash, Write
---

# Solana Program Security Audit

Audit the Solana program at `$ARGUMENTS` against the 9 official vulnerability categories. See [resources/checklist.md](resources/checklist.md) for grep patterns and [resources/patterns.md](resources/patterns.md) for code examples.

## Step 1 — Map the Program

Identify framework (Anchor / Pinocchio / Native), instruction handlers, and account structs before checking vulnerabilities.

## Step 2 — Check All 9 Categories

Work through each category using the detection patterns in `resources/checklist.md`:

1. **Missing Owner Checks** — accounts used without ownership validation
2. **Missing Signer Checks** — authority accounts not verified as signers
3. **Arbitrary CPI** — program IDs passed as parameters without validation
4. **Reinitialization** — `init_if_needed`, missing discriminator check on init
5. **PDA Sharing** — seeds lacking user-specific identifiers
6. **Type Cosplay** — accounts without discriminator validation
7. **Duplicate Mutable Accounts** — same address passed twice as mutable
8. **Revival Attacks** — closed accounts not having data zeroed
9. **Data Matching** — authority field not compared against signer

## Step 3 — Check Arithmetic

Flag any direct `+`, `-`, `*`, `/` on token amounts or lamports not wrapped in `checked_*` or `saturating_*`.

## Step 4 — Generate Report

Write the full report using this structure:

```markdown
# Solana Program Security Audit — [Program Name]

## Summary
Framework: [Anchor / Pinocchio / Mixed]
Scope: [files reviewed]
Critical: X | High: X | Medium: X | Low: X | Info: X

## Findings

### [C-01] [Title]
- **Severity**: Critical / High / Medium / Low / Info
- **Location**: `file.rs:L42`
- **Description**: [what's wrong]
- **Recommendation**: [how to fix]

## Clean Checks
- ✅ [category] — [brief note]

## Recommendations (Priority Order)
1. [critical fixes]
2. [high fixes]
```

## Step 5 — Save Report

After presenting the report, ask:

> Save this report to a file? (yes / no)
> Default path: `audits/[program-name]-[YYYY-MM-DD].md`

If yes, create the `audits/` directory if needed and write the file.
