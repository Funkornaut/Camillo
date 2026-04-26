# Smart Contract Security Marketplace

## Protected Files

**NEVER delete `note.md`.** This file contains personal dev notes, TODOs, and resources. It must be preserved across all refactors, moves, and cleanup operations.

This repository contains a modular marketplace of Claude Code plugins for smart contract security analysis. Plugins are organized into four layers: General, Chain-specific, Domain, and Tools.

## Structure

```
Camillo/
├── .claude-plugin/marketplace.json    # Plugin registry
├── references/                        # Shared conventions only
│   └── conventions/
│       ├── agent-protocol.md          # Shared agent boilerplate
│       └── confidence-scoring.md      # Confidence scoring + dispatch matrix
├── plugins/
│   ├── scope/                         # [General] Pre-code intelligence — scope, docs, spec compliance
│   ├── scout/                         # [General] Automated tool sweep — entry-points, tool dispatch
│   ├── recon/                         # [General] First-pass code review — architecture, bug ideas
│   ├── orchestrator/                  # [Pipeline] Full audit orchestrators — EVM + Aztec pipelines
│   ├── evm-security/                  # [EVM Chain] Deep review + 5 vuln skills + gas + variants
│   ├── static-analysis/               # [EVM Tool] Slither + Aderyn
│   ├── domain-reviewers/              # [Domain] Staking, DeFi, access control + 4 domain vuln skills
│   ├── invariant-analysis/            # [General] Invariant ID + adversarial path-finding
│   ├── invariant-forge/               # [EVM Tool] Forge invariant test generation
│   ├── poc-builder/                   # [EVM Tool] Forge PoC generation
│   ├── solodit-mcp/                   # [Tool] Solodit DB search
│   ├── aztec-audit/                   # [Aztec Chain] Aztec recon + deep-review
│   ├── circom-security/               # [Circom Chain] Circom/zk circuit security skills
│   └── audit-feedback/                # [General] Adversarial peer review of reports
└── skills/                            # Trail of Bits community plugins (submodule)
```

## Quick Start

- **Minimal:** `scope` + `recon` — pre-code context + first-pass review
- **With tooling:** add `scout` + `static-analysis` for entry-points + Slither/Aderyn
- **Full EVM audit:** install all plugins, then run `/evm-security-audit`
- **Aztec audit:** `scope` + `aztec-audit` — Aztec.nr contract security review

## Plugin Dependencies

| Plugin | Layer | Depends On | What It Adds |
|--------|-------|-----------|--------------|
| scope | General | — | /scope, /spec-compliance, Notion context, templates |
| scout | General | — | /entry-points, tool dispatch |
| recon | General | scope | sc-first-pass, function-analyzer, /audit-context |
| orchestrator | Pipeline | scope, recon, scout, evm-security or aztec-audit | /evm-security-audit, /aztec-security-audit |
| evm-security | EVM Chain | — | deep-reviewer, vuln-scanner, gas, 5 EVM vuln skills, /variants |
| static-analysis | EVM Tool | — | slither-analyst, aderyn-analyst |
| domain-reviewers | Domain | — | staking, DeFi, access control reviewers + oracle/flashloan, state-invariant, signature-replay, semantic-guard skills |
| invariant-analysis | General | — | invariant-identifier agent |
| invariant-forge | EVM Tool | invariant-analysis | invariant-breaker agent (Forge tests) |
| poc-builder | EVM Tool | — | /poc command, poc-builder skill |
| solodit-mcp | Tool | — | Solodit vulnerability DB search |
| aztec-audit | Aztec Chain | scope | aztec-first-pass, aztec-deep-reviewer |
| circom-security | Circom Chain | — | unbound-public-signals + circomspect skills |
| audit-feedback | General | — | feedback-reviewer agent, /review-feedback command |

## Shared References

The `references/` directory contains shared conventions:
- `conventions/agent-protocol.md` — shared agent boilerplate (output dirs, context files, file rules)
- `conventions/confidence-scoring.md` — confidence scoring formula + contract-type dispatch matrix
- EVM-specific patterns live in `plugins/evm-security/references/`
- Aztec-specific references live in `plugins/aztec-audit/references/`

## Contributing

Follow the structure of existing plugins. Each plugin needs:
1. `.claude-plugin/plugin.json` with name, version, description
2. Agents, skills, commands as needed
3. Reference `conventions/agent-protocol.md` for shared boilerplate

See `skills/CLAUDE.md` for the Trail of Bits contribution guide (quality standards, PR checklist).
