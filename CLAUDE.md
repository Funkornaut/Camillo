# Smart Contract Security Marketplace

## Protected Files

**NEVER delete `note.md`.** This file contains personal dev notes, TODOs, and resources. It must be preserved across all
refactors, moves, and cleanup operations.

This repository contains a modular marketplace of Claude Code plugins for smart contract security analysis. **v1 is
EVM/Solidity only** and process-first — skills encode a way of reviewing, not a checklist of bug patterns. Non-EVM
ecosystems and code-generation/testing tools are held back for a future tier, preserved on the `archive/pre-v1` branch.

## Structure

```
Camillo/
├── .claude-plugin/marketplace.json    # Plugin registry
├── references/                        # Shared conventions only
│   └── conventions/
│       ├── agent-protocol.md          # Shared agent boilerplate
│       └── confidence-scoring.md      # Confidence scoring + contract-type dispatch
├── plugins/
│   ├── scope/                         # Pre-code intelligence — scope, docs, spec compliance
│   ├── recon/                         # First-pass review — architecture, bug-idea generation
│   ├── threat-modeling/               # Assets, actors/privilege, trust boundaries, attack surface
│   ├── orchestrator/                  # Full EVM audit pipeline
│   ├── evm-security/                  # Deep review, symmetry, variants + EVM vuln reference library
│   ├── static-analysis/               # Slither + Aderyn
│   ├── domain-reviewers/              # Generalized protocol-mechanics reviewer + semantic-guard
│   ├── invariant-analysis/            # Invariant ID + inference + CTF challenge
│   └── solodit-mcp/                   # Solodit DB search
└── note.md                            # Dev notes/TODOs (gitignored, never delete)
```

## Quick Start

- **Minimal:** `scope` + `recon` — pre-code context + first-pass review
- **Threat-first:** add `threat-modeling` — map assets/actors/boundaries before hunting
- **With tooling:** add `static-analysis` for Slither/Aderyn
- **Full EVM audit:** install all plugins, then run `/evm-security-audit`

## Plugin Dependencies

| Plugin             | Depends On                                  | What It Adds                                                                              |
| ------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------- |
| scope              | —                                           | /scope, /spec-compliance, Notion context, templates                                       |
| recon              | scope                                       | sc-first-pass, function-analyzer, /audit-context                                          |
| threat-modeling    | —                                           | /threat-model, threat-modeling skill (outcomes/assets/actors/boundaries/config/non-goals) |
| orchestrator       | scope, recon, threat-modeling, evm-security | /evm-security-audit                                                                       |
| evm-security       | —                                           | deep-reviewer, symmetry-analysis, variant-analysis, /variants, EVM vuln reference library |
| static-analysis    | —                                           | slither-analyst, aderyn-analyst                                                           |
| domain-reviewers   | —                                           | domain-mechanics-reviewer, semantic-guard-analysis                                        |
| invariant-analysis | —                                           | invariant-identifier, invariant inference, /ctf challenge                                 |
| solodit-mcp        | —                                           | Solodit vulnerability DB search, solodit-search skill (prior-art lookup)                  |

## Shared References

The `references/` directory contains shared conventions:

- `conventions/agent-protocol.md` — shared agent boilerplate (output dirs, context files, file rules)
- `conventions/confidence-scoring.md` — confidence scoring formula + contract-type dispatch matrix
- EVM pattern index + vulnerability library live in `plugins/evm-security/references/`
- Protocol-mechanics references live in `plugins/domain-reviewers/references/protocol-mechanics/`
- Invariant inference + types live in `plugins/invariant-analysis/references/`

## Contributing

Follow the structure of existing plugins. Each plugin needs:

1. `.claude-plugin/plugin.json` with name, version, description
2. Agents, skills, commands as needed
3. Reference `conventions/agent-protocol.md` for shared boilerplate

Archived non-EVM and next-tier plugins live on the `archive/pre-v1` branch.
