# Dev Notes & TODOs

## Backlog
<!-- Tags: [simple] [complex] [idea] [explore] [done] [blocked] [in-review] -->
<!-- Format: - [ ] [tag] description (target-plugin) -->

### Plugin Improvements
- [ ] [simple] reduce report verbosity — reports contain too much info, trim the fluff (security-audit, aztec-audit)
- [ ] [simple] make gas optimizer optional — should not run every time (audit-core)
- [ ] [simple] remove Systematic Vulnerability Checklist from end of aztec report (aztec-audit)
- [ ] [simple] add ether force-send detection — contracts that can't receive ether (vulnerability-analysis/dos-skill)
- [ ] [simple] note that `transfer` & `send` will be deprecated in Solidity 0.9.0 (vulnerability-analysis/vul-scanner)
- [ ] [simple] add: aztec fee juice is non-transferable, bridged Aztec tokens from L1 (aztec-audit)
- [ ] [simple] add: authwit nonces can be reused for public authwit but not private (aztec-audit)
- [ ] [simple] poc builder should lean on existing tests to scaffold, not start from scratch (poc-builder)
- [ ] [simple] spec compliance output too long (>1000 lines on OP:L2CM) — needs condensing (security-audit)
- [ ] [simple] scope by file extension (.sol, .nr, etc) for targeted reviews (recon)
- [ ] [complex] confidence/scoring system needs improvement (audit-core)
- [ ] [complex] feedback mechanism for audit reports and shared context files (security-audit)
- [ ] [complex] make all plugins/skills user-invokeable so you can run them individually (all)
- [ ] [complex] aztec reviewer that creates function "fingerprint" table — ref: https://www.notion.so/defi-wonderland/Aztec-Token-Vault-2a79a4c092c780b4b461fd3c17f4cf50 (aztec-audit)
- [ ] [complex] agent that sets up codebase and runs coverage check, maybe part of recon (recon)
- [ ] [complex] aztec first-pass may be steering deep review too much — evaluate independence (aztec-audit)
- [ ] [complex] first pass should ask for/confirm scope if not explicitly clear (recon, aztec-audit)
- [ ] [complex] raw markdown reports are hard to read — explore prettier output format (security-audit)
- [ ] [complex] shared context files not being written in some flows — only final report produced (aztec-audit)

### New Domains
- [ ] [idea] bit shift skill — dives into actual binary/0s and 1s
- [ ] [idea] abstract "knowledge" bits for quick review context loading
- [ ] [idea] zk audit support — expand coverage
- [ ] [idea] jolt understanding and audit support
- [ ] [idea] rust smart contract audit support
- [ ] [idea] aztec balance set logic — needs investigation

### External Resources
- [ ] [explore] https://github.com/quillai-network/qs_skills — must have for base auditor
- [ ] [explore] https://github.com/PlamenTSV/plamen — search and cherry pick
- [ ] [explore] https://github.com/BengalCatBalu/EIP-Security-Handbook — convert to skills
- [ ] [explore] https://github.com/protocol-security/fuzztools — potential unlock for bug hunting
- [ ] [explore] https://sherlock.xyz/post/rust-security-auditing-guide-2026 — rust audit guide

### Completed
- [x] [done] make git repo locally — on dev branch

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
