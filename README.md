# Camillo

A modular marketplace of [Claude Code](https://docs.anthropic.com/en/docs/claude-code) plugins for smart contract security auditing.

13 plugins, 17 specialized agents, 9 vulnerability detection skills, and 2 full audit pipelines — all composable. Install one plugin or the entire suite.

## Quick Start

```
Minimal:      scope + recon
With tooling: + scout + static-analysis
Full EVM:     all plugins → /evm-security-audit
Aztec:        scope + aztec-audit → /aztec-security-audit
```

### Installation

Camillo is a Claude Code plugin marketplace. To install:

1. Open Claude Code settings (`~/.claude/settings.json`) and add:

```json
{
  "extraKnownMarketplaces": {
    "camillo": {
      "source": {
        "source": "directory",
        "path": "/path/to/Camillo"
      }
    }
  }
}
```

2. Enable the plugins you want:

```json
{
  "enabledPlugins": {
    "scope@camillo": true,
    "recon@camillo": true,
    "evm-security@camillo": true
  }
}
```

3. Reload plugins in Claude Code with `/reload-plugins`.

Every plugin can be installed independently. The dependency table below shows what works standalone and what benefits from other plugins.

## Plugins

Organized into four layers: **General** (any codebase), **Chain-specific** (EVM, Aztec), **Domain** (protocol-type specialists), and **Tools** (standalone utilities).

### General (chain-agnostic)

| Plugin | What It Does | Key Commands |
|--------|-------------|--------------|
| **scope** | Pre-code intelligence — audit scope, docs, spec compliance | `/scope`, `/spec-compliance` |
| **scout** | Entry-point analysis and tool recommendations | `/entry-points` |
| **recon** | First-pass code review — architecture mapping, bug brainstorming | `/audit-context` |
| **invariant-analysis** | Identify protocol invariants and find paths to break them | — |
| **audit-feedback** | Adversarial peer review of audit reports | `/feedback` |

### Pipeline

| Plugin | What It Does | Key Commands |
|--------|-------------|--------------|
| **orchestrator** | Full audit pipelines with user checkpoints between phases | `/evm-security-audit`, `/aztec-security-audit` |

### Chain-Specific

| Plugin | What It Does | Key Commands |
|--------|-------------|--------------|
| **evm-security** | Deep review, 5 vuln detection skills, gas optimization | `/variants` |
| **aztec-audit** | Aztec/Noir security — recon, deep review, Aztec-specific checklist | — |
| **circom-security** | Circom/zk circuit security — Circomspect static analysis, Groth16 soundness, signal binding | — |

### Domain

| Plugin | What It Does |
|--------|-------------|
| **domain-reviewers** | Staking, DeFi logic, access control reviewers + 4 domain detection skills |

### Tools

| Plugin | What It Does |
|--------|-------------|
| **static-analysis** | Slither + Aderyn agents with false-positive filtering and dedup |
| **invariant-forge** | Generate Forge invariant tests that try to break each invariant |
| **poc-builder** | Forge PoC test generation for suspected vulnerabilities |
| **solodit-mcp** | MCP server for searching Solodit's audit finding database |

## How It Works

The full pipeline runs automatically with `/evm-security-audit`, or you can invoke any phase manually:

```
/scope                      Define scope, gather docs, generate hypotheses
   |
   v
/entry-points               Map state-changing entry points, recommend tools
   |
   v
/audit-context              Architecture mapping, bug brainstorming, context building
   |
   v
Deep Review                 Adversarial bug validation against first-pass ideas
 + Vuln Detection           9 detection skills sweep for known patterns
 + Domain Review            Staking, DeFi, access control specialists
 + Static Analysis          Slither + Aderyn with intelligent filtering
   |
   v
Invariant Analysis          Identify invariants → spawn breaker agents per invariant
   |
   v
/poc                        Generate Forge PoCs for confirmed findings
   |
   v
Final Report
   |
   v
/feedback                   Annotate report → adversarial peer review
```

## Vulnerability Detection Skills

Nine detection skills provide systematic coverage of known vulnerability classes. They run automatically during a full audit or can be triggered individually by agents:

### EVM Fundamentals (`evm-security`)

| Skill | Covers |
|-------|--------|
| **reentrancy-pattern-analysis** | Classic, cross-function, cross-contract, read-only reentrancy, callback vectors |
| **external-call-safety** | Unchecked returns, weird ERC20s (fee-on-transfer, rebasing, USDT), push vs pull |
| **input-arithmetic-safety** | Precision loss, rounding direction, ERC4626 inflation, unsafe casts, unchecked blocks |
| **dos-griefing-analysis** | Unbounded loops, gas griefing (63/64 rule), storage bloat, ether force-send |
| **proxy-upgrade-safety** | Storage collisions, UUPS, Transparent, Beacon, Diamond, Minimal Proxy patterns |

### Domain-Specific (`domain-reviewers`)

| Skill | Covers |
|-------|--------|
| **oracle-flashloan-analysis** | Oracle manipulation, Chainlink/TWAP/spot price, flash loan atomicity |
| **state-invariant-detection** | Broken accounting, supply mismatches, conservation law violations |
| **signature-replay-analysis** | 5 replay types, EIP-712, ecrecover edge cases, permit/permit2 safety |
| **semantic-guard-analysis** | Guard-state consistency, missing access controls, bypassed checks |

## Agents

17 specialized agents handle different phases of the audit:

| Agent | Plugin | Role |
|-------|--------|------|
| **sc-first-pass** | recon | Initial reconnaissance — architecture mapping, bug brainstorming |
| **function-analyzer** | recon | Ultra-granular per-function deep analysis |
| **deep-reviewer** | evm-security | Adversarial validation of bug ideas with code evidence |
| **vulnerability-scanner** | evm-security | Automated SWC pattern scanning |
| **gas-optimizoor** | evm-security | Gas optimization analysis |
| **spec-compliance-checker** | scope | Spec-to-code compliance verification |
| **notion-context** | scope | Gathers audit context from Notion |
| **slither-analyst** | static-analysis | Slither with context-aware false-positive filtering |
| **aderyn-analyst** | static-analysis | Aderyn with cross-tool deduplication |
| **invariant-identifier** | invariant-analysis | Identifies testable protocol invariants |
| **invariant-breaker** | invariant-forge | CTF-style agent — one invariant, one goal: break it |
| **defi-logic-reviewer** | domain-reviewers | Token economics, liquidity, oracle, composability risks |
| **staking-mechanics-reviewer** | domain-reviewers | Reward distribution, share rates, slashing, delegation |
| **access-control-reviewer** | domain-reviewers | Role hierarchies, ownership, privilege escalation |
| **aztec-first-pass** | aztec-audit | Aztec recon — private/public boundaries, note lifecycles |
| **aztec-deep-reviewer** | aztec-audit | Adversarial review of Aztec.nr contracts |
| **feedback-reviewer** | audit-feedback | Debates your annotations using source code as ground truth |

## Plugin Dependencies

| Plugin | Layer | Depends On | Standalone? |
|--------|-------|-----------|-------------|
| scope | General | — | Yes |
| scout | General | — | Yes |
| recon | General | scope | Yes (better with scope) |
| evm-security | EVM | — | Yes |
| static-analysis | Tool | — | Yes |
| domain-reviewers | Domain | — | Yes |
| invariant-analysis | General | — | Yes |
| invariant-forge | Tool | invariant-analysis | Yes (better with invariant-analysis) |
| poc-builder | Tool | — | Yes |
| solodit-mcp | Tool | — | Yes |
| aztec-audit | Aztec | scope | Yes (better with scope) |
| circom-security | Circom | — | Yes |
| audit-feedback | General | — | Yes |
| orchestrator | Pipeline | scope, recon, scout, chain plugin | No — coordinates other plugins |

## Roadmap

- **`/resume` command** — Load previous audit context and continue multi-day workflows
- **Interactive orchestrator phases** — Validate and select findings between phases, not just pre-flight config
- **General invariant breaker** — Adversarial code path analysis without Forge (chain-agnostic)
- **Scout tool dispatcher** — Automated static analysis tool selection and execution
- **ZK/Noir audit support** — Expand beyond Aztec to general zero-knowledge circuits
- **Rust smart contract support** — Solana, NEAR, and other Rust-based chains
- **Optimism-specific reviewer** — Monorepo navigation, storage layout JSONs, OP deploy/upgrade patterns
- **Circom plugin expansion** — Additional bug-class skills beyond `unbound-public-signals`:
  - Under-constrained signals (witness ambiguity, non-deterministic templates)
  - Range-check omissions (field-overflow / `Num2Bits` misuse)
  - Aliased / dual-witness signals
  - Unsafe component reuse and template parameterization traps
  - Trusted-setup contamination and verification-key staleness checks
- **Circom first-pass / deep-reviewer agents** — Mirror the `evm-security` and `aztec-audit` agent layout

## Acknowledgments

Standing on the shoulders of giants:

- **[Trail of Bits](https://github.com/trailofbits)** — Their open-source [Claude Code skills](https://github.com/anthropics/claude-code-templates/tree/main/security-audit) and tooling (Slither, Echidna) set the standard for automated smart contract security.

- **[QuillAI Network](https://github.com/quillai-network)** — The [`qs_skills`](https://github.com/quillai-network/qs_skills) repository provided the foundation for the vulnerability detection skills. Their systematic detection methodologies were condensed and integrated as the core vulnerability detection layer.

- **[Solodit](https://solodit.xyz)** — The largest audit finding database, powering the `solodit-mcp` plugin for cross-referencing known vulnerability patterns.

## License

MIT
