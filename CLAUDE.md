# Smart Contract Security Marketplace

## Protected Files

**NEVER delete `note.md`.** This file contains personal dev notes, TODOs, and resources. It must be preserved across all refactors, moves, and cleanup operations.

This repository contains a modular marketplace of Claude Code plugins for smart contract security analysis.

## Structure

```
cc-plugins/
├── .claude-plugin/marketplace.json    # Plugin registry
├── references/                        # Shared knowledge base (all plugins)
│   └── conventions/
│       ├── agent-protocol.md          # Shared agent boilerplate
│       └── confidence-scoring.md      # Confidence scoring + dispatch matrix
├── plugins/                           # Independently installable plugins
│   ├── audit-core/                    # Foundation — scope, templates, hooks, gas, code-review
│   ├── recon/                         # First-pass reconnaissance + context building
│   ├── static-analysis/               # Slither + Aderyn
│   ├── deep-review/                   # Deep reviewer + vulnerability scanner
│   ├── vulnerability-analysis/        # 9 systematic vulnerability detection skills
│   ├── invariant-testing/             # Invariant identifier + breaker
│   ├── domain-reviewers/              # Staking, DeFi logic, access control
│   ├── poc-builder/                   # PoC generation (standalone)
│   ├── solodit-mcp/                   # Solodit MCP server
│   ├── security-audit/               # Orchestrator — full pipeline
│   └── aztec-audit/                 # Aztec/Noir audit — recon, deep review, orchestrator
└── skills/                            # Trail of Bits community plugins (submodule)
```

## Quick Start

Install individual plugins or the full suite:

- **Minimal:** `audit-core` + `recon` — scope + first-pass review
- **Static analysis:** add `static-analysis` for Slither + Aderyn
- **Full audit:** install all plugins, then run `/security-audit`
- **Aztec audit:** `audit-core` + `aztec-audit` — Aztec.nr contract security review

## Plugin Dependencies

| Plugin | Depends On | What It Adds |
|--------|-----------|--------------|
| audit-core | — | /scope, templates, hooks, gas optimization |
| recon | audit-core | sc-first-pass, function-analyzer, /audit-context |
| static-analysis | audit-core | slither-analyst, aderyn-analyst |
| deep-review | audit-core, vulnerability-analysis | deep-reviewer (with Smart Dispatch), vulnerability-scanner |
| vulnerability-analysis | — | 9 detection skills: reentrancy, external-call, signature-replay, semantic-guard, input-arithmetic, oracle-flashloan, state-invariant, dos-griefing, proxy-upgrade |
| invariant-testing | audit-core | invariant-identifier, invariant-breaker |
| domain-reviewers | audit-core | staking, DeFi, access control reviewers |
| poc-builder | — | /poc command, poc-builder skill |
| solodit-mcp | — | Solodit vulnerability DB search |
| aztec-audit | audit-core | aztec-first-pass, aztec-deep-reviewer, /aztec-security-audit |
| security-audit | all above | /security-audit orchestrator |

## Shared References

The `references/` directory contains shared knowledge:
- `conventions/agent-protocol.md` — shared agent boilerplate (output dirs, context files, file rules)
- `conventions/confidence-scoring.md` — confidence scoring formula + contract-type dispatch matrix
- `evm/` — EVM vulnerability pattern library (index pointing to vulnerability-analysis skills)
- `zk/`, `noir/`, `rust/` — ecosystem-specific vulnerability catalogs (Phase 2)

## Contributing

Follow the structure of existing plugins. Each plugin needs:
1. `.claude-plugin/plugin.json` with name, version, description
2. Agents, skills, commands as needed
3. Reference `conventions/agent-protocol.md` for shared boilerplate

See `skills/CLAUDE.md` for the Trail of Bits contribution guide (quality standards, PR checklist).
