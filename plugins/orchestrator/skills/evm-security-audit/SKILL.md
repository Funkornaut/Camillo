---
name: evm-security-audit
description:
  Performs a comprehensive EVM/Solidity security audit. Orchestrates scope, first-pass recon, threat modeling, static
  analysis, deep adversarial review, domain-mechanics review, and invariant analysis into a structured, checkpointed
  pipeline. Use when you need a full security review of Solidity contracts.
allowed-tools: Read, Grep, Glob, Bash, AskUserQuestion
---

# EVM Security Audit

Perform a comprehensive security audit on the Solidity contracts specified in $ARGUMENTS.

This is the **EVM orchestrator**. It coordinates agents and skills across plugins:

- `scope` — `/scope`, templates, spec compliance
- `recon` — sc-first-pass, function-analyzer
- `threat-modeling` — assets, actors/privilege, trust boundaries, attack surface
- `static-analysis` — slither-analyst, aderyn-analyst
- `evm-security` — deep-reviewer, symmetry-analysis, variant-analysis, and the EVM vulnerability reference library
- `domain-reviewers` — domain-mechanics-reviewer, semantic-guard-analysis
- `invariant-analysis` — invariant-identifier and the CTF challenge

## Pre-Flight: User Configuration

Before executing any phases, **ask the user** to confirm the audit plan with `AskUserQuestion`. Present the default
pipeline and let them choose:

1. **Default pipeline** (in order):
   - Phase 1: Scope & Reconnaissance
   - Phase 2: Threat Model
   - Phase 3: Static Analysis
   - Phase 4: Deep Adversarial Review
   - Phase 5: Domain & Invariant Analysis
2. **Ask**: which phases to include/skip; specific areas of concern; report verbosity (full / findings-only / summary);
   whether to run the CTF challenge on the top invariants (can be expensive — off by default).
3. **Confirm scope** — verify target files/contracts before starting.

Run only approved phases. "Full audit" / "run everything" → the whole pipeline. Use checkpoints between phases: after
each, briefly surface what was produced and let the user redirect before the next phase.

## Audit Methodology

### Phase 1: Scope & Reconnaissance

1. Run `/scope` to set scope and create `audit-scope.md`.
2. Launch `sc-first-pass` (recon) to map architecture and brainstorm bugs → `project-overview.md`,
   `architecture-map.md`, `bug-ideas.md`.

### Phase 2: Threat Model

Invoke the `threat-modeling` skill → `threat-model.md` (engagement outcomes, assets, actors & privilege tiers, trust
boundaries, attack surface, deployment/config surface, non-goals). Its **Priority Attack Scenarios** feed `bug-ideas.md`
and aim every later phase; **Non-Goals** keep hunters and goal writers off dead/by-design paths. Run this before the deep
dive so the hunt is targeted rather than pattern-driven.

### Phase 3: Static Analysis

1. `slither-analyst` → `slither-report.md`.
2. `aderyn-analyst` → `aderyn-report.md`, cross-referenced with Slither.

### Phase 4: Deep Adversarial Review

Launch `deep-reviewer` (evm-security). It validates/invalidates `bug-ideas.md` against the code, pulling the EVM
vulnerability reference library (`plugins/evm-security/references/vuln-library/`) for class depth as needed, runs the
SWC known-pattern sweep as a backstop, and writes PoC-ready attack sequences for confirmed findings → `deep-review.md`.

Also run, as the code warrants:

- `evm-security:symmetry-analysis` — if the contract exposes paired/inverse or batch-vs-single operations.
- `domain-reviewers:semantic-guard-analysis` — for guard-consistency logic bugs.
- `evm-security:variant-analysis` — after any confirmed finding, to hunt siblings.

### Phase 5: Domain & Invariant Analysis

- `domain-reviewers:domain-mechanics-reviewer` — if the protocol is staking / AMM / lending / vault / yield; it
  dispatches by type and runs one value-flow attack process → `domain-review.md`.
- `invariant-analysis:invariant-identifier` — produce `invariants.md`.
- Optional (user-confirmed): the `invariant-analysis` **CTF challenge** on the top-priority invariants — formalize a
  concrete win condition and try to capture the flag, reporting BROKEN (with a passing Foundry solver) or HOLDS.

## Consolidated Report

Follow the **Report Writing Style** in `references/conventions/agent-protocol.md` — concise, no methodology recap, no
generic vulnerability explanations. Merge the per-phase outputs, deduplicate findings that multiple phases surfaced
(note corroboration), and score with `references/conventions/confidence-scoring.md`.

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
- **Attack Sequence**: [PoC-ready steps: calls, order, actor, success condition]
- **Recommendation**: [specific fix for this code, not generic advice]

### [H-01] Finding Title

...
```
