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
- `scope` — for /scope, templates, spec compliance
- `aztec-audit` — for aztec-first-pass, aztec-deep-reviewer

Shared references used:
- `plugins/aztec-audit/references/vulnerabilities/index.md` — Aztec vulnerability checklist
- `plugins/aztec-audit/references/source-index.md` — Protocol internals lookup
- `plugins/aztec-audit/references/gas-model.md` — Gas model (loaded conditionally for FPC reviews)
- `plugins/aztec-audit/references/case-studies/` — Loaded on demand when patterns match

## Pre-Flight: User Configuration

Before executing any phases, **ask the user** to confirm the audit plan. Use `AskUserQuestion` to gather preferences:

1. **Present the default Aztec pipeline**:
   - Phase 0: Reference Loading (source-index version check)
   - Phase 1: Reconnaissance (scope + aztec-first-pass)
   - Phase 2: Deep Review (aztec-deep-reviewer, walks the vuln checklist)
   - Phase 3: Case Study Cross-Reference
   - Phase 4: Report

2. **Ask the user**:
   - Which phases to include/skip
   - Whether the contract involves FPC / fee payment (enables FPC-specific checks)
   - Any specific areas of concern to prioritize
   - Desired report verbosity (full / findings-only / summary)

3. **Confirm scope** — verify the target Noir files/contracts before starting.

Only proceed with phases the user has approved. If the user says "run everything" or "full audit", run the complete pipeline.

## Audit Methodology

### Phase 0: Reference Loading
1. Read `plugins/aztec-audit/references/source-index.md` — verify the aztec-packages version matches the project's dependencies (check `Nargo.toml` for the aztec version)
2. If version mismatch, note it — file paths may need adjustment during analysis

### Phase 1: Reconnaissance
1. Run `/scope` to set audit scope and create `audit-scope.md` (from `scope` plugin)
2. Launch the `aztec-first-pass` agent to map architecture, identify private/public boundaries, and brainstorm Aztec-specific bugs
3. Produces: `project-overview.md`, `architecture-map.md`, `bug-ideas.md`

### Phase 2: Deep Review
1. Launch the `aztec-deep-reviewer` agent with the bug ideas from Phase 1
2. The deep reviewer traces execution paths, verifies exploitability, and produces findings with concrete scenarios
3. The deep reviewer uses the source index for protocol-level lookups (authwit mechanics, gas metering, phase behavior)
4. Produces: `deep-review-findings.md`, updated `bug-ideas.md`

### Phase 3: Case Study Cross-Reference

Read `plugins/aztec-audit/references/case-studies/index.md`. For each pattern that matches the contract type:
- Load the relevant case study file
- Check whether the pattern applies to this codebase
- If it does, verify whether the codebase has adequate protections

### Phase 4: Report

Follow the **Report Writing Style** in `references/conventions/agent-protocol.md`. Write for a senior auditor — cut boilerplate, skip Aztec 101.

Produce a structured audit report. Include:
- Executive summary: 3-5 sentences max — finding counts, highest severity, key architectural observation
- All findings with severity, location, impact, and recommendation (no generic descriptions)
- Privacy analysis section with the Function Fingerprint Table
- Phase transition analysis (if FPC)
- Note lifecycle summary (table format, not prose)

## Required Output: Privacy Leakage & Function Fingerprint Table

Every Aztec audit MUST produce a **function fingerprint table** as part of the report. This table maps every in-scope function and documents its privacy boundary crossings, note interactions, and leakage risk:

```markdown
## Function Fingerprint Table

| Function | Visibility | Reads Notes | Creates Notes | Destroys Notes | Emits Events | Calls Public | L1 Messages | Privacy Risk |
|----------|-----------|-------------|---------------|----------------|--------------|-------------|-------------|-------------|
| `deposit()` | private | — | TokenNote | — | encrypted | `_increase_supply()` | — | Low |
| `transfer()` | private | TokenNote | TokenNote | TokenNote | encrypted | — | — | Medium (fingerprint) |
| `withdraw()` | private | TokenNote | — | TokenNote | — | `_decrease_supply()` | L2→L1 | High (amount in L1 msg) |
```

This table is the foundation for privacy analysis — it makes PL-01 through PL-07 systematic rather than ad-hoc.
