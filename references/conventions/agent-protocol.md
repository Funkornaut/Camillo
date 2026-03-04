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
| File | Contains | Created By |
|------|----------|------------|
| audit-scope.md | Scope, output dir, tokens, known issues | /scope command |
| project-overview.md | Build env, deps, compiler, file org | sc-first-pass |
| architecture-map.md | Inheritance, interactions, state, ACL | sc-first-pass |
| bug-ideas.md | Prioritized potential bugs | sc-first-pass |
| slither-report.md | Curated Slither findings | slither-analyst |
| aderyn-report.md | Curated Aderyn findings | aderyn-analyst |

If files don't exist, note it and proceed with less context.

## File Rules
- NEVER use the Edit tool. Create new files with Write only.
- NEVER modify existing project source files (.sol, .rs, .nr, etc.)
- NEVER write reports to the project root. Always use the output directory.

## Context Window Management
You run as a subagent with finite context. Write incrementally:
- After each analysis phase, write results to disk immediately
- Append to output files in batches (every 2-3 contracts or 3-5 findings)
- Do not hold all findings in memory until the end — context compaction may erase them

## Appending to bug-ideas.md
For confirmed findings, append: `- [ ] \`file:L##\` — [agent-name] [description] — **likelihood: XX%**`

## PoC Generation
For Critical/High confirmed findings with concrete exploit paths, invoke the
poc-builder skill. Pass: vulnerability description, file paths + line numbers,
attack sequence (calls, order, actors), and success assertion.

## Reference Library (Optional Enhancement)
If reference materials are available at the path specified in the project's
CLAUDE.md under `## Active Audit`, read the relevant ecosystem index before
starting (e.g., `references/evm/vulnerabilities/index.md`). Read only what's
relevant to your task. If unavailable, proceed with built-in knowledge.

## DeepWiki MCP (Live Documentation Lookup)
When auditing Aztec.nr contracts and you encounter unfamiliar protocol internals,
library functions, or circuit behavior, query the DeepWiki MCP for the
`AztecProtocol/aztec-packages` repo. This provides up-to-date implementation
details from the monorepo. Use it as a supplement to static references — not a
replacement for the vulnerability checklist and case studies.
