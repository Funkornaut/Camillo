---
name: solana-flashloan-audit
description: >
  Audits Solana programs for flash loan vulnerabilities using instruction introspection patterns.
  Use when reviewing Solana programs that handle token transfers, oracle reads, governance voting,
  or any logic where token balance is used as a trust signal.
allowed-tools: Read, Grep, Glob, Bash, Write
---

# Solana Flash Loan Audit

Analyze the Solana program in $ARGUMENTS for flash loan vulnerabilities and instruction introspection defenses.

## Background

Solana flash loans exploit transaction atomicity — borrowing and repaying within separate instructions of the same transaction. Any composable lending protocol implicitly enables flash loans. Programs that rely on token balances, oracle prices, or liquidity state without checking transaction composition are vulnerable.

## Analysis Areas

### 1. Instructions Sysvar Usage

Check if the program uses the `Instructions` sysvar for sensitive operations:
- Search for imports from `solana_program::sysvar::instructions`
- Search for `Sysvar1nstructions1111111111111111111111111`
- Verify the sysvar account is **required** in account structs (not optional)
- Check that `load_instruction_at_checked` or `get_instruction_relative` is used

### 2. Balance-Dependent Logic (Critical)

Identify operations that use token balances as trust signals:
- Token account `.amount` reads used in pricing or collateral calculations
- LP token minting/burning based on reserve ratios
- Governance voting power derived from token holdings
- Liquidation thresholds based on current balances
- Oracle price reads without TWAP protection

These are the primary attack surfaces for flash loan exploitation.

### 3. Instruction Validation Completeness

If introspection is present, verify it's thorough:
- Are ALL instructions checked (not just adjacent ones)?
- Is the check iterating from index 0 through all instructions?
- Are known lending protocol program IDs on a denylist?
- Is instruction data validated (not just program_id)?
- Is CPI depth blindness accounted for? (introspection only sees top-level instructions)

### 4. Protection Symmetry

Check that protection is applied consistently:
- Both deposit AND withdrawal paths protected
- Both mint AND burn operations protected
- All oracle-reading functions protected, not just some
- Admin/governance functions included in protection scope

### 5. Alternative/Complementary Defenses

Look for additional protections that may reduce flash loan risk:
- TWAP (time-weighted average price) oracle patterns
- Multi-block settlement requirements
- Commit-reveal schemes
- Access control that limits who can interact

## Common Vulnerability Patterns

### Missing Introspection Entirely
```rust
// RED FLAG: Balance used for pricing with no transaction composition check
let price = reserve_a.amount / reserve_b.amount;
```

### Optional Sysvar Account
```rust
// RED FLAG: Instructions sysvar not enforced
pub instructions: Option<AccountInfo<'info>>,  // Can be omitted!
```

### Partial Instruction Check
```rust
// RED FLAG: Only checks adjacent instruction, misses others
let prev_ix = get_instruction_relative(-1, &ixs)?;
// Attacker places flash loan 2+ positions away
```

### Program ID Only Check
```rust
// RED FLAG: Doesn't check CPI wrappers
require!(ix.program_id != lending_program::ID, ...);
// Attacker routes through a wrapper program
```

## Step 6 — Save Report

After presenting the report, ask:

> Save this report to a file? (yes / no)
> Default path: `audits/[program-name]-[YYYY-MM-DD].md`

If yes, create the `audits/` directory if needed and write the file.

## Output Format

```markdown
# Flash Loan Audit Report

## Summary
[Overview: is the program protected against flash loans? What's the risk level?]

## Findings (ordered by severity)

### [FL-01] [Finding Title]
- **Severity**: Critical / High / Medium / Low / Info
- **Location**: `file:line`
- **Description**: [What's vulnerable and how it could be exploited]
- **Attack Scenario**: [Step-by-step exploitation path]
- **Recommendation**: [Specific fix with code example if applicable]

## Flash Loan Attack Surfaces
[List all balance-dependent logic identified]

## Existing Protections
[Document any introspection or alternative defenses already in place]

## Recommendations
[Prioritized list of fixes]
```
