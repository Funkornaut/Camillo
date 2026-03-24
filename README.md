# Camillo

A modular marketplace of [Claude Code](https://docs.anthropic.com/en/docs/claude-code) plugins for smart contract security auditing. Organized into four layers: **General** (any codebase), **Chain-specific** (EVM, Aztec), **Domain** (protocol-type specialists), and **Tools** (standalone utilities).

## Quick Start

```
Minimal:      scope + recon
With tooling: + scout + static-analysis
Full EVM:     all plugins → run /evm-security-audit
Aztec:        scope + aztec-audit → run /aztec-security-audit
```

## Plugins

### General (chain-agnostic)

| Plugin | What It Does |
|--------|-------------|
| **scope** | Pre-code intelligence — `/scope`, `/spec-compliance`, Notion context, templates |
| **scout** | Automated tool sweep — entry-point analysis, tool dispatch |
| **recon** | First-pass code review — architecture mapping, bug brainstorming, context building |
| **invariant-analysis** | Identify protocol invariants and adversarially find paths to break them |
| **audit-feedback** | Adversarial peer review of audit reports via inline annotations |

### Pipeline

| Plugin | What It Does |
|--------|-------------|
| **orchestrator** | Full audit pipelines — `/evm-security-audit` and `/aztec-security-audit`, coordinates all phases with user checkpoints |

### Chain-Specific

| Plugin | What It Does |
|--------|-------------|
| **evm-security** | EVM deep review — 5 vuln detection skills, deep-reviewer, gas, `/variants` |
| **aztec-audit** | Aztec/Noir security — first-pass recon, deep review, Aztec-specific vulnerability checklist |

### Domain (protocol-type specialists)

| Plugin | What It Does |
|--------|-------------|
| **domain-reviewers** | Staking, DeFi logic, access control reviewers + oracle/flashloan, state-invariant, signature-replay, semantic-guard detection skills |

### Tools

| Plugin | What It Does |
|--------|-------------|
| **static-analysis** | Slither + Aderyn agents with false-positive filtering and cross-tool dedup |
| **invariant-forge** | Generate Forge invariant tests from identified invariants |
| **poc-builder** | Standalone Forge PoC test generation for suspected vulnerabilities |
| **solodit-mcp** | MCP server for searching Solodit's audit finding database |
| **camillo-builder** | Self-improving builder — reads backlog, triages, implements changes |

## Vulnerability Detection Skills

Detection skills are split between `evm-security` (EVM fundamentals) and `domain-reviewers` (protocol-specific):

| Skill | Plugin | Covers |
|-------|--------|--------|
| `reentrancy-pattern-analysis` | evm-security | Classic, cross-function, cross-contract, read-only, callback reentrancy |
| `external-call-safety` | evm-security | Unchecked returns, weird ERC20s, push vs pull |
| `input-arithmetic-safety` | evm-security | Precision loss, rounding, ERC4626 inflation, unsafe casts |
| `dos-griefing-analysis` | evm-security | Unbounded loops, gas griefing, storage bloat, force-feeding |
| `proxy-upgrade-safety` | evm-security | Storage collisions, UUPS/Transparent/Beacon/Diamond |
| `oracle-flashloan-analysis` | domain-reviewers | Oracle manipulation, Chainlink, TWAP, flash loan vectors |
| `state-invariant-detection` | domain-reviewers | Broken accounting, supply mismatches, conservation laws |
| `signature-replay-analysis` | domain-reviewers | 5 replay types, EIP-712, ecrecover, permit safety |
| `semantic-guard-analysis` | domain-reviewers | Guard-state consistency, missing access controls |

## How It Works

```
SCOPE                     Pre-code intelligence — docs, specs, hypotheses
     |
     v
SCOUT                     Entry-points, static analysis dispatch, tool recommendations
     |
     v
RECON                     Architecture mapping, bug brainstorming, context building
     |
     v
EVM-SECURITY              Deep review, vuln detection, variant analysis
  + DOMAIN-REVIEWERS        (staking, DeFi, access control specialists)
  + INVARIANT-ANALYSIS      (identify and break invariants)
     |
     v
INVARIANT-FORGE           Generate Forge tests for invariants
POC-BUILDER               Generate Forge PoCs for confirmed findings
     |
     v
FINAL REPORT
     |
     v
/review-feedback          Annotate report → adversarial peer review
/build                    Process backlog → auto-implement improvements
```

## Plugin Dependencies

| Plugin | Layer | Depends On |
|--------|-------|-----------|
| scope | General | — |
| scout | General | — |
| recon | General | scope |
| orchestrator | Pipeline | scope, recon, scout, evm-security or aztec-audit |
| evm-security | EVM | — |
| static-analysis | EVM Tool | — |
| domain-reviewers | Domain | — |
| invariant-analysis | General | — |
| invariant-forge | EVM Tool | invariant-analysis |
| poc-builder | EVM Tool | — |
| solodit-mcp | Tool | — |
| aztec-audit | Aztec | scope |
| audit-feedback | General | — |
| camillo-builder | Meta | — |

## Shared References

- `references/conventions/agent-protocol.md` — shared agent boilerplate (output dirs, context files, file rules)
- `references/conventions/confidence-scoring.md` — confidence scoring + contract-type dispatch matrix
- EVM-specific patterns: `plugins/evm-security/references/`
- Aztec-specific references: `plugins/aztec-audit/references/`

## Acknowledgments

Standing on the shoulders of giants:

- **[Trail of Bits](https://github.com/trailofbits)** — Their open-source [Claude Code skills](https://github.com/anthropics/claude-code-templates/tree/main/security-audit) and tooling (Slither, Echidna) set the standard for automated smart contract security. The `skills/` submodule is a direct integration of their community plugins.

- **[QuillAI Network](https://github.com/quillai-network)** — The [`qs_skills`](https://github.com/quillai-network/qs_skills) repository provided the foundation for the vulnerability detection skills. Their systematic detection methodologies were condensed and integrated as the core vulnerability detection layer.

- **[Solodit](https://solodit.xyz)** — The largest audit finding database, powering the `solodit-mcp` plugin for cross-referencing known vulnerability patterns.

## License

MIT
