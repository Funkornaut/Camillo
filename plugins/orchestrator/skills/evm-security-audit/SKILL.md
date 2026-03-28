---
name: evm-security-audit
description: Performs a comprehensive EVM/Solidity security audit. Orchestrates scope, recon, deep review, vulnerability detection, domain reviewers, invariant testing, and PoC generation into a structured pipeline. Use when you need a full security review of Solidity contracts.
allowed-tools: Read, Grep, Glob, Bash, AskUserQuestion
---

# EVM Security Audit

Perform a comprehensive security audit on the Solidity contracts specified in $ARGUMENTS.

This is the **EVM orchestrator** that coordinates agents across multiple plugins. It depends on:
- `scope` — for /scope, templates, spec compliance
- `recon` — for sc-first-pass, function-analyzer
- `scout` — for entry-point analysis, tool dispatch
- `static-analysis` — for slither-analyst, aderyn-analyst
- `evm-security` — for deep-reviewer, vulnerability-scanner, 5 EVM detection skills, gas
- `domain-reviewers` — for staking, DeFi, access control reviewers + 4 domain detection skills
- `invariant-analysis` — for invariant identification and breaking
- `invariant-forge` — for Forge invariant test generation
- `poc-builder` — for PoC generation

## Pre-Flight: User Configuration

Before executing any phases, **ask the user** to confirm the audit plan. Present the available phases and let them choose what to run. Use `AskUserQuestion` to gather preferences:

1. **Present the default pipeline** based on the target contracts:
   - Phase 1: Reconnaissance (scope + first-pass)
   - Phase 2: Static Analysis (Slither + Aderyn)
   - Phase 3: Systematic Vulnerability Analysis (list which skills apply based on contract type)
   - Phase 4: Domain-Specific Review (if applicable)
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
1. Run `/scope` to set audit scope and create `audit-scope.md` (from `scope` plugin)
2. Launch the `sc-first-pass` agent (from `recon` plugin) to map architecture and brainstorm bugs
3. Produces: `project-overview.md`, `architecture-map.md`, `bug-ideas.md`

### Phase 2: Static Analysis
1. Run the `slither-analyst` agent (from `static-analysis` plugin) to get curated Slither findings (produces `slither-report.md`)
2. Run the `aderyn-analyst` agent (from `static-analysis` plugin) to get Aderyn findings and cross-reference with Slither (produces `aderyn-report.md`)
3. Cross-reference findings from both agents

### Phase 3: Systematic Vulnerability Analysis

Run detection skills based on contract type. Select skills using the dispatch matrix in `evm-security/references/evm-patterns-index.md`.

#### EVM Fundamental Skills (run for all audits — from `evm-security`)
- [ ] `evm-security:reentrancy-pattern-analysis` — All five reentrancy variants (classic, cross-function, cross-contract, read-only, callback)
- [ ] `evm-security:external-call-safety` — Unchecked returns, weird ERC20 tokens, push vs pull patterns
- [ ] `evm-security:input-arithmetic-safety` — Missing validations, precision loss, rounding, unsafe casts, ERC4626 inflation
- [ ] `evm-security:dos-griefing-analysis` — If contract has loops, batch operations, or relies on address(this).balance
- [ ] `evm-security:proxy-upgrade-safety` — If contract uses proxy/upgradeable patterns

#### Domain Detection Skills (conditional — from `domain-reviewers`)
- [ ] `domain-reviewers:semantic-guard-analysis` — Missing access controls, inconsistent guard patterns
- [ ] `domain-reviewers:signature-replay-analysis` — If contract uses ecrecover/ECDSA/EIP-712/permit
- [ ] `domain-reviewers:oracle-flashloan-analysis` — If contract reads external price data or interacts with flash loans
- [ ] `domain-reviewers:state-invariant-detection` — If contract has complex multi-variable accounting (vaults, pools, tokens)

#### Additional Checks
- [ ] Missing event emissions for state changes
- [ ] Centralization risks (single owner, upgradeable without timelock)
- [ ] Floating pragma
- [ ] Magic numbers without constants

### Phase 4: Domain-Specific Review (if applicable)
Launch domain reviewer agents from `domain-reviewers` plugin:
- `staking-mechanics-reviewer` — if contract involves staking, rewards, delegation
- `defi-logic-reviewer` — if contract involves DeFi mechanics (AMMs, lending, vaults)
- `access-control-reviewer` — if contract has complex role hierarchies or privilege management

### Phase 5: Deep Work (optional, user-confirmed)
- Invariant analysis via `invariant-analysis` plugin → Forge tests via `invariant-forge`
- PoC generation via `poc-builder` for confirmed findings
- Gas optimization via `evm-security:gas-optimization` (off by default)

## Output Format

Follow the **Report Writing Style** in `references/conventions/agent-protocol.md`. The final report should be concise — no methodology recap, no restating scope, no generic vulnerability explanations.

```markdown
# Security Audit Report

## Summary
- **Contracts Reviewed**: [list]
- **Solidity Version**: [version]
- **Findings**: X Critical, Y High, Z Medium, W Low
- [1-2 sentence architectural observation if relevant]

## Findings

### [C-01] Finding Title
- **Severity**: Critical
- **Location**: `ContractName.sol:L42`
- **Impact**: [what could go wrong, quantified if possible]
- **Proof of Concept**: [attack scenario or code]
- **Recommendation**: [specific fix for this code, not generic advice]

### [H-01] Finding Title
...
```
