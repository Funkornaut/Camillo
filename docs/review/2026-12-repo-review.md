# Camillo repository review — December 2026

Reviewed tree `1916ea2`. All 13 sources exist, all manifests parse and Solodit builds. The highest priorities are verifying source protection, repairing shared reference paths and reconciling the pipeline instructions with the advertised workflows.

## Registry and inventory

[marketplace.json](../../.claude-plugin/marketplace.json) defines `camillo`, owner `funkornaut`, metadata version `2.0.0`. Each unique entry gives a name, description, version `1.0.0` and source `./plugins/<name>`. Each source contains `.claude-plugin/plugin.json` with matching name, its own description, author `funkornaut`, MIT license and version `1.0.0` except **audit-feedback**, which declares `0.1.0`. No missing or unlisted plugin directories. Neither layer enumerates components or declares dependencies. Coordination lives in Markdown.

These are file stems in `agents/` and `commands/` and directory names under `skills/` containing `SKILL.md`. Totals are **17 agents, 9 commands and 19 skills**, including the README's nine detection skills. A dash means none. The last column covers local references, resources, hooks and servers.

| Plugin | Agents | Commands | Skills | Supporting files |
|---|---|---|---|---|
| scope | notion-context, spec-compliance-checker | scope, spec-compliance | spec-to-code-compliance | Internal, competition and bounty templates, IR examples, output requirements, completeness checklist, audit hooks |
| scout | — | entry-points | entry-point-analyzer | — |
| recon | sc-first-pass, function-analyzer | audit-context | audit-context-building | Function micro-analysis example, output requirements, completeness checklist |
| orchestrator | — | evm-security-audit, aztec-security-audit | evm-security-audit, aztec-security-audit | Uses sibling plugins and root conventions |
| evm-security | deep-reviewer, vulnerability-scanner, gas-optimizoor | variants | reentrancy-pattern-analysis, external-call-safety, input-arithmetic-safety, dos-griefing-analysis, proxy-upgrade-safety, gas-optimization, variant-analysis | EVM patterns index, gas heuristics, shared conventions, two references per detection and gas skill, variant methodology and report template |
| domain-reviewers | staking-mechanics-reviewer, defi-logic-reviewer, access-control-reviewer | — | oracle-flashloan-analysis, state-invariant-detection, signature-replay-analysis, semantic-guard-analysis | Shared conventions and eight skill references on vectors, types, taxonomy, checklists, detection and cases |
| aztec-audit | aztec-first-pass, aztec-deep-reviewer | — | — | Library, source and vulnerability indexes, gas and privacy models, limitations, case index and escrow and token-vault studies |
| static-analysis | slither-analyst, aderyn-analyst | — | slither, aderyn | — |
| invariant-analysis | invariant-identifier | — | — | — |
| invariant-forge | invariant-breaker | — | — | — |
| poc-builder | — | poc | poc-builder | — |
| audit-feedback | feedback-reviewer | feedback | — | — |
| solodit-mcp | — | — | — | Solodit stdio server, TypeScript source and npm build configuration |

Only [scope's hook file](../../plugins/scope/hooks/audit-hooks.json) describes hooks. PreToolUse targets Solidity Edit (command exits 1) and Write (prompt requests approval). SubagentStop requests evidence and coverage review. There is no shell matcher. Scope's Notion agent expects external Notion search and fetch tools. [Root MCP configuration](../../.mcp.json) defines only DeepWiki over HTTP under `mcpServers`. The [Solodit configuration](../../plugins/solodit-mcp/mcp-servers/solodit.mcp.json) uses `servers.solodit`, launches Node with `${CLAUDE_PLUGIN_ROOT}/dist/index.js` and forwards `SOLODIT_API_KEY`.

## Findings from the tree

- **Pipeline coverage.** Both orchestrator commands forward arguments to same-named skills. README and CLAUDE.md omit orchestrator from the Aztec quick start. Its skill lists scope and aztec-audit. The [EVM skill](../../plugins/orchestrator/skills/evm-security-audit/SKILL.md) lists scope, recon, scout, static-analysis, evm-security, domain-reviewers, invariant-analysis, invariant-forge and poc-builder. Its numbered phases omit explicit entry-point dispatch and deep-reviewer validation despite the README flow. Phase 3 points to the EVM patterns index for a matrix that lives in [confidence-scoring.md](../../references/conventions/confidence-scoring.md). Both chain manifests still advertise orchestration. Scout's description promises dispatch that the README roadmap treats as future work. The invariant breaker lives in invariant-forge.
- **Missing files.** CLAUDE.md describes a `skills/` submodule and `skills/CLAUDE.md`. Neither that directory nor `.gitmodules` exists. [Agent protocol line 72](../../references/conventions/agent-protocol.md#L72) uses a nonexistent `references/evm/vulnerabilities/index.md` example. The actual catalog is `plugins/evm-security/references/evm-patterns-index.md`. MIT is declared but there is no root license file.
- **Repeated path error.** All nine detection skills use `{baseDir}/../references/shared-conventions.md` at line 10. Taking the skill directory as the base, consistent with adjacent reference links, yields missing `skills/references/shared-conventions.md`. The existing copy is two levels up under each plugin's `references/`. Conversely, function-analyzer and spec-compliance-checker use `{baseDir}/skills/...`, assuming a plugin root. Those resources exist. Root-relative `plugins/aztec-audit/...` and plugins-relative `evm-security/references/...` also mix starting points.
- **Naming drift.** `commands/feedback.md` and README use feedback, while frontmatter and CLAUDE.md use review-feedback. Recon's `commands/audit-context.md` declares `trailofbits:audit-context`. The feedback command suggests `aztec-deep-review.md` while the Aztec reviewer writes `deep-review-findings.md`. Generated files such as `audit-scope.md` and `bug-ideas.md` are expected runtime inputs.
- **Copied conventions.** Both detection plugins have byte-identical `references/shared-conventions.md` files for severity and finding format. Both point back to root scoring. The [root index](../../references/index.md) also links the protocol for output location, shared context, source protection, evidence and report frontmatter. Agents repeat parts of these rules. The protocol's current-directory fallback conflicts with its ban on project-root reports when launched there. Scope and recon mirror the example/checklist/output requirements layout. Both pipelines repeat pre-flight selection and report instructions.

## Solodit verification

A clean temporary copy of `plugins/solodit-mcp` built with Node 22.24.0 and npm 10.9.9 using `npm install --ignore-scripts --no-audit --no-fund`, `npm run build` and `node --check dist/index.js`. TypeScript 5.9.3, MCP SDK 1.32.3 and Zod 3.25.76 resolved. No lockfile pins this result. The ignored `dist/` is absent from checkout and no build step appears in the README. Package main, bin, start and server config all target the emitted file.

An SDK client initialized the built server over stdio and listed `search_findings`, `get_finding`, `find_similar_vulnerabilities` and `check_rate_limit`. The server warned about the absent API key. No live requests made. Server version `0.2.0`, npm package `0.1.0` and plugin `1.0.0` are distinct with no documented version policy.

## Runtime questions — check against current docs

All items here are unverified. JSON and YAML parsing establish syntax only.

- **check against current docs** — Component discovery from metadata-only manifests, version precedence, directory installation and reload instructions, command namespaces, frontmatter names and same-name command and skill resolution.
- **check against current docs** — Whether `hooks/audit-hooks.json` loads, whether `filePattern`, exit 1 and prompt responses enforce intended decisions, and how approved test writes work.
- **check against current docs** — Discovery and schema of `mcp-servers/solodit.mcp.json`, environment substitution, build lifecycle and availability of project MCP settings.
- **check against current docs** — Path expansion, access to root and sibling resources after installation, cross-plugin dispatch, `user-invokable` spelling and tool permissions. Pipeline wrappers list Agent, Skill and Write while their skills omit those tools.

## Coverage and ranked fixes

All 19 JSON files and 45 component YAML headers parsed. Local Markdown link targets checked with skill-relative expansion existed. Prose paths required separate inspection. No tracked CI, test suite, lint command or runnable example project was found. Solodit's scripts cover build, watch and start. Inline examples, scope templates, recon resources and Aztec cases provide guidance. Neither pipeline has a sample project with expected reports. There are no regression fixtures for detection decisions, tool output filtering, generated Forge tests, feedback annotations, hooks or MCP errors.

1. **Verify source protection first.** In a disposable project test blocked edits, unapproved and approved writes, shell changes and ordinary report creation. Resolve the output fallback conflict.
2. **Restore reliable reference access.** Fix the nine shared paths together, settle a resource base, correct the matrix and stale guide links, and test from outside the checkout.
3. **Align pipelines and public names.** Decide which review steps must run, reconcile quick starts and dependency lists, and test both command routes with small fixtures.
4. **Make Solodit setup reproducible.** Document build and key setup, pin dependencies, and automate stdio discovery and mocked error tests.
5. **Prevent drift.** Reconcile audit-feedback versions, explain independent server releases, verify license text, and add CI for registry parity, syntax, names, references and duplicate conventions. Add expected outputs for individual phases.
