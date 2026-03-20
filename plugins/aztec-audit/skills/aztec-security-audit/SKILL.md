---
name: aztec-security-audit
description: Performs a comprehensive security audit on Aztec.nr smart contracts. Checks for Aztec-specific vulnerabilities (privacy leakage, note lifecycle, phase transitions, FPC safety), reviews cross-boundary interactions, and produces a structured audit report. Use when you need a full security review of Aztec/Noir contracts.
user-invokable: true
allowed-tools: Read, Grep, Glob, Bash, AskUserQuestion
argument-hint: "[file or folder]"
---

# Aztec Smart Contract Security Audit

Perform a comprehensive security audit on the Aztec.nr contracts specified in $ARGUMENTS.

This is the **Aztec orchestrator skill** that coordinates Aztec-specific agents. It depends on:
- `audit-core` — for /scope, templates, hooks
- `aztec-audit` — for aztec-first-pass, aztec-deep-reviewer

Shared references used:
- `references/aztec/vulnerabilities/index.md` — Aztec vulnerability checklist
- `references/aztec/source-index.md` — Protocol internals lookup
- `references/aztec/gas-model.md` — Gas model (loaded conditionally for FPC reviews)
- `references/aztec/case-studies/` — Loaded on demand when patterns match

## Pre-Flight: User Configuration

Before executing any phases, **ask the user** to confirm the audit plan. Use `AskUserQuestion` to gather preferences:

1. **Present the default Aztec pipeline**:
   - Phase 0: Reference Loading (source-index version check)
   - Phase 1: Reconnaissance (scope + aztec-first-pass)
   - Phase 2: Deep Review (aztec-deep-reviewer)
   - Phase 3: Systematic Vulnerability Analysis (walk the Aztec vuln checklist)
   - Phase 4: Case Study Cross-Reference
   - Phase 5: Report

2. **Ask the user**:
   - Which phases to include/skip
   - Whether the contract involves FPC / fee payment (enables FPC-specific checks)
   - Any specific areas of concern to prioritize
   - Whether they want the full vulnerability checklist walkthrough or targeted analysis
   - Desired report verbosity (full / findings-only / summary)

3. **Confirm scope** — verify the target Noir files/contracts before starting.

Only proceed with phases the user has approved. If the user says "run everything" or "full audit", run the complete pipeline.

## Audit Methodology

### Phase 0: Reference Loading
1. Read `references/aztec/source-index.md` — verify the aztec-packages version matches the project's dependencies (check `Nargo.toml` for the aztec version)
2. If version mismatch, note it — file paths may need adjustment during analysis

### Phase 1: Reconnaissance
1. Run `/scope` to set audit scope and create `audit-scope.md` (from `audit-core` plugin)
2. Launch the `aztec-first-pass` agent to map architecture, identify private/public boundaries, and brainstorm Aztec-specific bugs
3. Produces: `project-overview.md`, `architecture-map.md`, `bug-ideas.md`

### Phase 2: Deep Review
1. Launch the `aztec-deep-reviewer` agent with the bug ideas from Phase 1
2. The deep reviewer traces execution paths, verifies exploitability, and produces findings with concrete scenarios
3. The deep reviewer uses the source index for protocol-level lookups (authwit mechanics, gas metering, phase behavior)
4. Produces: `deep-review-findings.md`, updated `bug-ideas.md`

### Phase 3: Systematic Vulnerability Analysis

Walk through the full Aztec vulnerability checklist (`references/aztec/vulnerabilities/index.md`). For each category, verify coverage:

#### Privacy Leakage (PL-01 through PL-07)
- [ ] Private→public argument exposure
- [ ] Unencrypted event emission from private context
- [ ] L2→L1 message content exposure
- [ ] Internal public function call leaks contract identity
- [ ] Unique transaction fingerprint
- [ ] Timing correlation
- [ ] Message consumption pattern leakage

#### State & Execution Safety (SE-01 through SE-05)
- [ ] msg_sender sentinel value (-1)
- [ ] Circuit limit overflow (silent failure)
- [ ] Deeply nested call stack exhaustion
- [ ] Private data exfiltration via malicious bytecode
- [ ] Hash collision / domain separation issues

#### Note Lifecycle Safety (NL-01 through NL-03)
- [ ] Note destruction without recreation (stranded funds)
- [ ] Note poisoning / dust note DoS
- [ ] One-time setup misconfiguration

#### Private→Public Execution Safety (PE-01 through PE-03)
- [ ] Nonce reuse leaking private fields
- [ ] CEI violations in public functions
- [ ] Proof staleness / branch race conditions

#### FPC Safety (FPC-01 through FPC-03) — if contract is FPC or interacts with fee payment
- [ ] Phase transition order of operations
- [ ] Gas limit mismatch between FPC and protocol metering
- [ ] Teardown callback safety

#### Noir/Circuit Safety (NC-01)
- [ ] Under-constrained unconstrained arithmetic

### Phase 4: Case Study Cross-Reference

Read `references/aztec/case-studies/index.md`. For each pattern that matches the contract type:
- Load the relevant case study file
- Check whether the pattern applies to this codebase
- If it does, verify whether the codebase has adequate protections

### Phase 5: Report

Produce a structured audit report following the standard format from audit-core. Include:
- Executive summary with Aztec-specific context (private/public architecture, note model)
- All findings with severity, location, description, impact, and recommendation
- Privacy analysis section (unique to Aztec audits)
- Phase transition analysis (if FPC)
- Note lifecycle summary

## What This Skill Does NOT Do

- **No static analysis tools** — Slither/Aderyn don't work on Noir. Analysis is manual + reference-guided.
- **No invariant testing** — Noir testing is via `aztec test`, not Forge. The skill does not generate test cases.
- **No PoC generation** — Aztec PoCs require the sandbox. The skill documents exploit scenarios but doesn't generate runnable PoCs.

These are areas for future expansion.

## Token Efficiency

This skill is designed to minimize context usage:
- Load vulnerability checklist once (~2k tokens)
- Load source index once (~500 tokens)
- Load gas model only for FPC reviews (~500 tokens)
- Load case studies only when patterns match (~500 tokens each)
- Use targeted file reads from source index instead of broad grep searches
