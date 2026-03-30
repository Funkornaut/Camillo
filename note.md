# Dev Notes & TODOs

## Backlog
<!-- Tags: [simple] [complex] [idea] [explore] [done] [blocked] [in-review] -->
<!-- Format: - [ ] [tag] description (target-plugin) -->

### Plugin Improvements
- [x] [done] reduce report verbosity — reports contain too much info, trim the fluff (evm-security, aztec-audit) — branch: build/reduce-report-verbosity
- [x] [done] remove Systematic Vulnerability Checklist from end of aztec report (aztec-audit) — branch: build/remove-aztec-vuln-checklist
- [x] [done] add ether force-send detection — contracts that can't receive ether (evm-security/dos-skill) — branch: build/force-send-ether-detection
- [x] [done] note that `transfer` & `send` will be deprecated in Solidity 0.9.0 (evm-security) — branch: build/transfer-send-deprecation
- [x] [done] add: aztec fee juice is non-transferable, bridged Aztec tokens from L1 (aztec-audit) — branch: build/aztec-fee-juice-info
- [x] [done] add: authwit nonces can be reused for public authwit but not private (aztec-audit) — branch: build/authwit-nonce-reuse
- [x] [done] poc builder should lean on existing tests to scaffold, not start from scratch (poc-builder) — committed directly to dev
- [ ] [simple] spec compliance output too long (>1000 lines on OP:L2CM) — needs condensing (scope)
- [ ] [simple] scope by file extension (.sol, .nr, etc) for targeted reviews (recon)
- [ ] [complex] confidence/scoring system needs improvement (references/conventions)
- [ ] [complex] make all plugins/skills user-invokeable so you can run them individually (all)
- [ ] [complex] aztec reviewer that creates function "fingerprint" table — ref: https://www.notion.so/defi-wonderland/Aztec-Token-Vault-2a79a4c092c780b4b461fd3c17f4cf50 (aztec-audit)
- [ ] [complex] agent that sets up codebase and runs coverage check, maybe part of scout (scout)
- [ ] [complex] aztec first-pass may be steering deep review too much — evaluate independence (aztec-audit)
- [ ] [complex] first pass should ask for/confirm scope if not explicitly clear (recon, aztec-audit)
- [ ] [complex] raw markdown reports are hard to read — explore prettier output format (evm-security)
- [ ] [complex] shared context files not being written in some flows — only final report produced (aztec-audit)
- [ ] [complex] `/resume` command — takes audit output dir path, loads all shared context, summarizes status (X findings, Y unreviewed, Z annotated), asks what to do next (review, feedback, run more analysis). Enables multi-day audit workflow continuity (evm-security)
- [ ] [complex] build general invariant breaker agent for invariant-analysis — adversarial code path analysis, not test generation (invariant-analysis)
- [ ] [complex] build scout static analysis dispatcher and tool recommendation engine (scout)
- [ ] [complex] build scope hypothesis generator — invariant ideas, bug areas, recommended tools from docs (scope)
- [ ] [complex] make orchestrators more interactive — user validates/selects findings between phases before diving deeper, not just pre-flight config (orchestrator)

### Skill Quality
- [x] [done] variant-analysis rewritten with Solidity examples and EVM-specific variant hunting scenarios (evm-security)
- [x] [done] gas-optimization expanded from 64 to 600+ lines with concrete gas costs, Forge profiling reference (evm-security)
- [ ] [idea] audit-context-building could benefit from a concrete Solidity example walkthrough (recon)
- [ ] [idea] create noir/zk/rust reference catalogs when those domains are supported — deleted placeholder files

### New Domains
- [ ] [idea] bit shift skill — dives into actual binary/0s and 1s
- [ ] [idea] abstract "knowledge" bits for quick review context loading
- [ ] [idea] zk audit support — expand coverage
- [ ] [idea] jolt understanding and audit support
- [ ] [idea] rust smart contract audit support
- [ ] [idea] aztec balance set logic — needs investigation
- [ ] [complex] Optimism-specific review agent — monorepo navigation tips, storage layout JSONs for context, chain infra repos for deep dives, OP-specific deploy/upgrade patterns across L1 & L2 (domain-reviewers), can pair this with a OP cortical column

### External Resources
- [ ] [explore] https://github.com/quillai-network/qs_skills — must have for base auditor
- [ ] [explore] https://github.com/PlamenTSV/plamen — search and cherry pick
- [ ] [explore] https://github.com/BengalCatBalu/EIP-Security-Handbook — convert to skills
- [ ] [explore] https://github.com/protocol-security/fuzztools — potential unlock for bug hunting
- [ ] [explore] https://sherlock.xyz/post/rust-security-auditing-guide-2026 — rust audit guide
- [ ] [explore] https://github.com/trailofbits/skills/tree/main/plugins/dimensional-analysis - dimensional analysis tool

### Completed
- [x] [done] make git repo locally — on dev branch
- [x] [done] camillo-builder plugin — self-improving builder with /build command — merged to dev
- [x] [done] feedback mechanism for audit reports — audit-feedback plugin with feedback-reviewer agent and /review-feedback command — merged to dev
- [x] [done] YAML frontmatter summaries on all audit output files — merged to dev
- [x] [done] interactive pre-flight on all orchestrators — merged to dev
- [x] [done] make gas optimizer user-confirmed, not auto-triggered — merged to dev
- [x] [done] architecture restructure v2 — General/Chain/Domain/Tool layering. Deleted: audit-core, deep-review, vulnerability-analysis, security-audit, invariant-testing, code-review skill. Created: scope, scout, evm-security, invariant-analysis, invariant-forge. Redistributed vuln skills (5 EVM → evm-security, 4 domain → domain-reviewers).

## Usage Notes
<!-- Observations from real audit usage — these inform backlog items above -->
in bridge fpc review, had to ask claude to run the aztec plugins, looked like it did the "full flow" but there were no "shared context" files written, only the final report.

3/4 - finally got the aztec review plugin to run, it did not ask for a scope but found the other note, reports, etc in the audit folder.

Wondering if should read the first pass or deep review first before moving on to validate the findings and offer suggestions.

3/18 - OP:L2CM - spec compliance way too much, more than 1000 lines of output. Not loving reading raw markdown — can we make it prettier? poc builder might be a bit over the top.

## Resources
<!-- Reference repos — not actionable, just bookmarks -->
https://github.com/kadenzipfel/scv-scan/blob/main/references/CHEATSHEET.md
https://github.com/kadenzipfel/smart-contract-vulnerabilities
https://github.com/kadenzipfel/protocol-vulnerabilities-index
