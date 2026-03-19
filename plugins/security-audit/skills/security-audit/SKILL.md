---
name: security-audit
description: Performs a comprehensive security audit on Solidity smart contracts. Checks for common vulnerabilities (reentrancy, overflow, access control), reviews external interactions, and produces a structured audit report. Use when you need a full security review of a contract or set of contracts.
allowed-tools: Read, Grep, Glob, Bash, AskUserQuestion
---

# Smart Contract Security Audit

Perform a comprehensive security audit on the Solidity contracts specified in $ARGUMENTS.

This is the **orchestrator skill** that coordinates agents across multiple plugins. It depends on:
- `audit-core` — for /scope, templates, hooks
- `recon` — for sc-first-pass, function-analyzer
- `static-analysis` — for slither-analyst, aderyn-analyst
- `deep-review` — for deep-reviewer, vulnerability-scanner
- `vulnerability-analysis` — for 9 systematic vulnerability detection skills
- `invariant-testing` — for invariant-identifier, invariant-breaker
- `domain-reviewers` — for staking, DeFi, access control reviewers
- `poc-builder` — for PoC generation

## Pre-Flight: User Configuration

Before executing any phases, **ask the user** to confirm the audit plan. Present the available phases and let them choose what to run. Use `AskUserQuestion` to gather preferences:

1. **Present the default pipeline** based on the target contracts:
   - Phase 1: Reconnaissance (scope + first-pass)
   - Phase 2: Static Analysis (Slither + Aderyn)
   - Phase 3: Systematic Vulnerability Analysis (list which skills apply based on contract type)
   - Phase 4: DeFi-Specific Checks (if applicable)
   - Optional: Gas Optimization (off by default)

2. **Ask the user**:
   - Which phases to include/skip
   - Whether to run gas optimization
   - Any specific areas of concern to prioritize
   - Whether they want domain-specific reviewers (staking, DeFi logic, access control)
   - Desired report verbosity (full / findings-only / summary)

3. **Confirm scope** — verify the target files/contracts before starting.

Only proceed with phases the user has approved. If the user says "run everything" or "full audit", run the complete pipeline. If they give a partial selection, run only what was requested.

## Audit Methodology

### Phase 1: Reconnaissance
1. Run `/scope` to set audit scope and create `audit-scope.md` (from `audit-core` plugin)
2. Launch the `sc-first-pass` agent (from `recon` plugin) to map architecture and brainstorm bugs
3. Produces: `project-overview.md`, `architecture-map.md`, `bug-ideas.md`

### Phase 2: Static Analysis
1. Run the `slither-analyst` agent (from `static-analysis` plugin) to get curated Slither findings (produces `slither-report.md`)
2. Run the `aderyn-analyst` agent (from `static-analysis` plugin) to get Aderyn findings and cross-reference with Slither (produces `aderyn-report.md`)
3. Cross-reference findings from both agents

### Phase 3: Systematic Vulnerability Analysis

Run the `vulnerability-analysis` plugin skills based on contract type. Select skills using the dispatch matrix in `references/conventions/confidence-scoring.md`.

#### Core Skills (run for all audits)
- [ ] `vulnerability-analysis:reentrancy-pattern-analysis` — All five reentrancy variants (classic, cross-function, cross-contract, read-only, callback)
- [ ] `vulnerability-analysis:external-call-safety` — Unchecked returns, weird ERC20 tokens, push vs pull patterns
- [ ] `vulnerability-analysis:semantic-guard-analysis` — Missing access controls, inconsistent guard patterns
- [ ] `vulnerability-analysis:input-arithmetic-safety` — Missing validations, precision loss, rounding, unsafe casts, ERC4626 inflation

#### Conditional Skills (based on contract type)
- [ ] `vulnerability-analysis:signature-replay-analysis` — If contract uses ecrecover/ECDSA/EIP-712/permit
- [ ] `vulnerability-analysis:oracle-flashloan-analysis` — If contract reads external price data or interacts with flash loans
- [ ] `vulnerability-analysis:state-invariant-detection` — If contract has complex multi-variable accounting (vaults, pools, tokens)
- [ ] `vulnerability-analysis:dos-griefing-analysis` — If contract has loops, batch operations, or relies on address(this).balance
- [ ] `vulnerability-analysis:proxy-upgrade-safety` — If contract uses proxy/upgradeable patterns

#### Additional Checks
- [ ] Missing event emissions for state changes
- [ ] Centralization risks (single owner, upgradeable without timelock)
- [ ] Floating pragma
- [ ] Magic numbers without constants

### Phase 4: DeFi-Specific Checks (if applicable)
- [ ] Token approval race conditions
- [ ] Slippage protection
- [ ] Liquidity pool manipulation
- [ ] Reward distribution rounding errors
- [ ] Cross-chain bridge assumptions
- [ ] ERC-4626 inflation attack vectors

## Output Format

Produce a structured audit report:

```markdown
# Security Audit Report

## Summary
- **Contracts Reviewed**: [list]
- **Solidity Version**: [version]
- **Findings**: X Critical, Y High, Z Medium, W Low

## Findings

### [C-01] Finding Title
- **Severity**: Critical
- **Location**: `ContractName.sol:L42`
- **Description**: [what the issue is]
- **Impact**: [what could go wrong]
- **Proof of Concept**: [attack scenario or code]
- **Recommendation**: [how to fix, with code example]

### [H-01] Finding Title
...
```
