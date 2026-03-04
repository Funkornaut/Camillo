# Camillo

A modular marketplace of [Claude Code](https://docs.anthropic.com/en/docs/claude-code) plugins for smart contract security auditing. Install what you need — from a lightweight first-pass reviewer to a full orchestrated audit pipeline.

## Quick Start

Install individual plugins or the full suite:

```
Minimal:      audit-core + recon
Static:       + static-analysis
Full audit:   all plugins → run /security-audit
```

## Plugins

| Plugin | What It Does |
|--------|-------------|
| **audit-core** | Foundation — `/scope` command, templates, hooks, gas optimization, code review |
| **recon** | First-pass reconnaissance: architecture mapping, entry points, bug brainstorming |
| **static-analysis** | Slither + Aderyn agents with false-positive filtering and cross-tool dedup |
| **deep-review** | Adversarial deep reviewer that validates bug ideas with proof + vulnerability scanner |
| **vulnerability-analysis** | 9 systematic detection skills (see below) |
| **invariant-testing** | Identify protocol invariants and break them with CTF-style Forge tests |
| **domain-reviewers** | Protocol-specific reviewers for staking, DeFi logic, and access control |
| **poc-builder** | Standalone Forge PoC test generation for suspected vulnerabilities |
| **solodit-mcp** | MCP server for searching Solodit's audit finding database |
| **security-audit** | Full orchestrator — runs the complete pipeline end-to-end |

## Vulnerability Analysis Skills

The `vulnerability-analysis` plugin provides 9 focused detection frameworks, each with detection algorithms, code examples, and reference files:

| Skill | Covers |
|-------|--------|
| `reentrancy-pattern-analysis` | Classic, cross-function, cross-contract, read-only, ERC-777/1155 callback reentrancy |
| `external-call-safety` | Unchecked returns, weird ERC20s (fee-on-transfer, rebasing, USDT), push vs pull |
| `signature-replay-analysis` | 5 replay types, EIP-712 verification, ecrecover edge cases, permit safety |
| `semantic-guard-analysis` | Guard-state consistency — finds functions that break the contract's own patterns |
| `input-arithmetic-safety` | Missing validations, precision loss, rounding exploitation, ERC4626 inflation, unsafe casts |
| `oracle-flashloan-analysis` | Oracle trust hierarchy, Chainlink validation, TWAP analysis, flash loan attack surfaces |
| `state-invariant-detection` | Infers state variable relationships, finds functions that break accounting invariants |
| `dos-griefing-analysis` | Unbounded loops, external call DoS, gas griefing, storage bloat, force-feeding |
| `proxy-upgrade-safety` | Storage collisions, uninitialized impls, selector clashing, UUPS/Transparent/Beacon/Diamond |

## How It Works

```
/scope                    Define what's in scope
     |
     v
recon                     Map architecture, brainstorm bugs
     |
     v
static-analysis           Slither + Aderyn findings
     |
     v
deep-review               Validate/invalidate each bug idea
  + vulnerability-analysis   (uses detection frameworks to systematically prove/disprove)
     |
     v
invariant-testing         Fuzz protocol invariants
     |
     v
poc-builder               Generate Forge PoCs for confirmed findings
     |
     v
security-audit report     Structured final report
```

## Plugin Dependencies

| Plugin | Depends On |
|--------|-----------|
| audit-core | — |
| recon | audit-core |
| static-analysis | audit-core |
| deep-review | audit-core, vulnerability-analysis |
| vulnerability-analysis | — |
| invariant-testing | audit-core |
| domain-reviewers | audit-core |
| poc-builder | — |
| solodit-mcp | — |
| security-audit | all above |

## Shared References

- `references/conventions/agent-protocol.md` — shared agent boilerplate (output dirs, context files, file rules)
- `references/conventions/confidence-scoring.md` — Bayesian confidence scoring + contract-type dispatch matrix
- `references/evm/index.md` — EVM vulnerability pattern library index

## Acknowledgments

Standing on the shoulders of giants:

- **[Trail of Bits](https://github.com/trailofbits)** — Their open-source [Claude Code skills](https://github.com/anthropics/claude-code-templates/tree/main/security-audit) and tooling (Slither, Echidna) set the standard for automated smart contract security. The `skills/` submodule is a direct integration of their community plugins.

- **[QuillAI Network](https://github.com/quillai-network)** — The [`qs_skills`](https://github.com/quillai-network/qs_skills) repository provided the foundation for the `vulnerability-analysis` plugin. Their 10 systematic detection methodologies were condensed and integrated as the core vulnerability detection layer.

- **[Solodit](https://solodit.xyz)** — The largest audit finding database, powering the `solodit-mcp` plugin for cross-referencing known vulnerability patterns.

## License

MIT
