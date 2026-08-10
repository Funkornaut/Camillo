# Shared Agent Protocol

All audit agents follow these conventions. Read this before starting work.

## Output Directory

Determine where to write reports using this priority:

1. Read `audit-scope.md` → use the path in `## Output Directory`
2. Glob for `**/project-overview.md` or `**/architecture-map.md` → write to the same directory
3. Fallback → current working directory (and note in your report)

Store the resolved path. Prefix ALL file writes with it.

## Shared Context Files

Read these before starting (if they exist):

| File                | Contains                                                   | Created By      |
| ------------------- | ---------------------------------------------------------- | --------------- |
| audit-scope.md      | Scope, output dir, tokens, known issues                    | /scope command  |
| project-overview.md | Build env, deps, compiler, file org                        | sc-first-pass   |
| architecture-map.md | Inheritance, interactions, state, ACL                      | sc-first-pass   |
| threat-model.md     | Outcomes, assets, actors, boundaries, attack/config surface, non-goals | threat-modeling |
| bug-ideas.md        | Prioritized potential bugs                                 | sc-first-pass   |
| slither-report.md   | Curated Slither findings                                   | slither-analyst |
| aderyn-report.md    | Curated Aderyn findings                                    | aderyn-analyst  |

If files don't exist, note it and proceed with less context.

## File Rules

- NEVER use the Edit tool. Create new files with Write only.
- NEVER modify existing project source files (.sol, .rs, .nr, etc.)
- NEVER write reports to the project root. Always use the output directory.

## Report Writing Style

Write reports for a senior auditor who already understands the codebase. Every sentence must earn its place.

**Do:**

- Lead with the finding, not the preamble. State what is wrong, where, and why it matters.
- Use code references (`file:L##`) instead of re-describing what the code does — the reader can look it up.
- Quantify impact where possible (token amounts, percentage loss, gas cost) instead of vague severity language.
- For INVALID/disproven bug ideas: one sentence explaining the mitigation with a file:line reference. No essay needed.
- For architecture sections: bullet points over paragraphs. Map the system, don't narrate it.

**Do not:**

- Restate the project description, scope, or methodology that the reader already knows from shared context files.
- Add filler phrases ("It is important to note that...", "Upon careful examination...", "This could potentially...").
- Explain what a reentrancy attack or flash loan is — the reader knows. Just show how it applies here.
- Repeat the same finding in multiple sections (summary table + detail is fine, but don't re-explain in the conclusion).
- Pad findings with generic recommendations ("consider adding a reentrancy guard") — be specific to the code.

**Section-specific guidance:**

- **Executive summaries**: 3-5 sentences max. Findings count, highest severity, one-line architectural observation.
- **Architecture sections**: Structured tables and bullet lists. Skip prose descriptions of what contracts do — the
  reader has the code.
- **Invalid/downgraded findings**: Keep each to 1-3 lines. The mitigation reference is the proof.
- **Confirmed findings**: These deserve full detail — attack path, preconditions, impact, PoC. Don't cut here.

## Context Window Management

You run as a subagent with finite context. Write incrementally:

- After each analysis phase, write results to disk immediately
- Append to output files in batches (every 2-3 contracts or 3-5 findings)
- Do not hold all findings in memory until the end — context compaction may erase them

## Appending to bug-ideas.md

For confirmed findings, append: `- [ ] \`file:L##\` — [agent-name] [description] — **likelihood: XX%**`

## PoC-Ready Attack Sequences

For Critical/High confirmed findings with concrete exploit paths, write a PoC-ready attack sequence into the finding:
vulnerability description, file paths + line numbers, the attack sequence (calls, order, actors), and the success
assertion — detailed enough to become a Forge test without re-derivation. Do not generate the test code itself; runnable
harness/PoC generation is the `invariant-analysis` CTF challenge or an out-of-scope deliverable.

## Reference Library (Optional Enhancement)

The EVM vulnerability reference library at `plugins/evm-security/references/vuln-library/` (mapped in its `README.md`)
holds deep, class-by-class material — reentrancy, external calls, arithmetic, DoS, proxy, oracle/flash-loan, signatures,
and an SWC backstop. Pull the relevant folder when the code gives you a reason to go deep on a class; don't march
through it as a checklist. If unavailable, proceed with built-in knowledge.

## YAML Frontmatter for Output Files

Every report file MUST start with YAML frontmatter (`---` fences). Generate all values dynamically from actual results.

**Always include:** `file`, `generated` (YYYY-MM-DD), `agent`, `project`, `status` (complete/in-progress).

**Add per report type:**

- **Recon** (overview/architecture/bug-ideas): `scope`, `contract_count`. Bug-ideas adds `total_ideas`, `by_category`,
  `top_5`.
- **Threat model**: `scope`, `protocol_type`, `engagement`, `default_attacker`, `asset_count`,
  `public_entrypoint_count`, `priority_scenarios` (list), `non_goals_count`.
- **Finding reports** (deep-review, domain reviews): `scope`, `findings` (severity→count map), `key_findings` (list),
  `has_user_feedback`.
- **Static analysis** (slither/aderyn): `total_raw_findings`, `total_after_filtering`, `false_positives_removed`,
  `by_severity`, `detectors_triggered`.
- **Spec compliance**: `requirements_checked`, `full_match`, `mismatch`, `divergences` (severity→count).
- **Feedback review**: `report_reviewed`, `annotations_processed`, `agreed`, `disagreed`, `severity_adjusted`.

```yaml
---
file: deep-review.md
generated: 2026-03-18
agent: deep-reviewer
project: "ExampleVault"
scope: [Vault.sol, Strategy.sol]
findings: { critical: 1, high: 3, medium: 5, low: 2 }
key_findings:
  - "DR-01: Unbounded loop in reward distribution allows DoS"
  - "DR-02: Missing slippage check in swap()"
status: complete
has_user_feedback: false
---
```

When loading shared context, parse frontmatter first to decide whether to deep-read the full file.
