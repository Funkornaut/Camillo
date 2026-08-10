# Camillo

A modular marketplace of [Claude Code](https://docs.anthropic.com/en/docs/claude-code) plugins for smart contract
security review.

Camillo v1 is an **EVM/Solidity** review suite built around _process, not checklists_ — skills that encode a way of
approaching a review (threat modeling, adversarial validation, invariant analysis, symmetry hunting) rather than a list
of bug patterns to grep for. 9 plugins, composable: install one or the whole suite.

## Quick Start

```
Minimal:       scope + recon
Threat-first:  + threat-modeling
With tooling:  + static-analysis
Full EVM:      all plugins → /evm-security-audit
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
    "threat-modeling@camillo": true,
    "evm-security@camillo": true
  }
}
```

3. Reload plugins in Claude Code with `/reload-plugins`.

If you're enabling `solodit-mcp`, build the server once (`cd plugins/solodit-mcp && npm install && npm run build`), then
provide `SOLODIT_API_KEY` (get one at solodit.cyfrin.io → account dropdown → API Keys) either by copying
`plugins/solodit-mcp/.env.example` to `.env` and filling it in, or by exporting it in the shell Claude Code launches
from. `.env` is gitignored — the key never gets committed. The server reads it at launch; without it every call 401s.

Every plugin can be installed independently. The dependency table below shows what works standalone and what benefits
from other plugins.

## Plugins

| Plugin                 | What It Does                                                                                             | Key Commands                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- |
| **scope**              | Pre-code intelligence — audit scope, Notion docs, spec-to-code compliance                                | `/scope`, `/spec-compliance` |
| **recon**              | First-pass review — architecture mapping, bug-idea generation, function micro-analysis                   | `/audit-context`             |
| **threat-modeling**    | Outcomes, assets, actors/privilege, trust boundaries, attack/config surface, non-goals — standalone artifact before hunting | `/threat-model`              |
| **evm-security**       | Deep adversarial review, symmetry analysis, variant hunting, EVM vulnerability reference library         | `/variants`                  |
| **static-analysis**    | Slither + Aderyn agents with false-positive filtering and cross-tool dedup                               | —                            |
| **domain-reviewers**   | Generalized protocol-mechanics reviewer (staking/AMM/lending/vault) + semantic-guard analysis            | —                            |
| **invariant-analysis** | Identify invariants, formalize win conditions, and run CTF-style challenges to break them                | `/ctf`                       |
| **solodit-mcp**        | MCP server for searching Solodit's audit finding database                                                | —                            |
| **orchestrator**       | Full EVM audit pipeline with user checkpoints between phases                                             | `/evm-security-audit`        |

## How It Works

The pipeline runs with `/evm-security-audit`, or you can invoke any phase manually:

```
/scope                  Define scope, gather docs
   |
   v
/audit-context          Architecture mapping, bug-idea generation (recon)
   |
   v
/threat-model           Outcomes, assets, actors, boundaries, attack/config surface, non-goals
   |                    → aims every later phase
   v
Static Analysis         Slither + Aderyn with intelligent filtering
   |
   v
Deep Review             Adversarial bug validation; pulls the EVM vuln library
 + Symmetry Analysis    Paired/inverse & batch-vs-single operation mismatches
 + Semantic Guard       Guard-consistency logic bugs
 + Domain Mechanics     Staking/AMM/lending/vault, one value-flow attack process
   |
   v
Invariant Analysis      Identify invariants → optional CTF challenge (capture the flag)
   |
   v
Final Report
```

## The v1 direction: process over checklists

Earlier iterations leaned on many narrow, single-pattern detection skills ("grep for this one bug"). v1 retires those as
standalone steps and keeps their knowledge as an on-demand **reference library** that the general reviewers consult when
the code gives them a reason to. What remains is methodology:

- **Threat modeling** as its own upstream step — reason about _who can attack what_ before pattern-matching known bugs.
- **Adversarial deep review** that proves or disproves specific bug ideas against the code, with a known-pattern sweep
  only as a late backstop.
- **Invariant analysis + CTF challenges** — turn a protocol's promises into concrete, falsifiable win conditions and try
  to capture the flag.
- **Symmetry analysis** — a single, sharp lens (paired-operation asymmetry) written as gates + probes, not a bug list.

## Agents

| Agent                         | Plugin             | Role                                                                              |
| ----------------------------- | ------------------ | --------------------------------------------------------------------------------- |
| **sc-first-pass**             | recon              | Initial recon — architecture mapping, bug-idea generation                         |
| **function-analyzer**         | recon              | Ultra-granular per-function deep analysis                                         |
| **deep-reviewer**             | evm-security       | Adversarial validation of bug ideas with code evidence                            |
| **domain-mechanics-reviewer** | domain-reviewers   | Protocol-type dispatch (staking/AMM/lending/vault), one value-flow attack process |
| **slither-analyst**           | static-analysis    | Slither with context-aware false-positive filtering                               |
| **aderyn-analyst**            | static-analysis    | Aderyn with cross-tool deduplication                                              |
| **invariant-identifier**      | invariant-analysis | Identifies testable protocol invariants                                           |
| **spec-compliance-checker**   | scope              | Spec-to-code compliance verification                                              |
| **notion-context**            | scope              | Gathers audit context from Notion                                                 |

## Skills

| Skill                       | Plugin             | Covers                                                                                     |
| --------------------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| **threat-modeling**         | threat-modeling    | Outcomes, assets, actors/privilege, boundaries, attack/config surface, non-goals           |
| **symmetry-analysis**       | evm-security       | Paired/inverse & batch-vs-single operation asymmetries                                     |
| **variant-analysis**        | evm-security       | Hunt sibling instances of a confirmed finding                                              |
| **semantic-guard-analysis** | domain-reviewers   | Guard-state consistency; missing/bypassed checks                                           |
| **ctf-challenge**           | invariant-analysis | Formalize an invariant into a win condition and try to capture the flag                    |
| **spec-to-code-compliance** | scope              | Code-vs-spec/whitepaper gap analysis                                                       |
| **audit-context-building**  | recon              | Deep architectural context before bug hunting                                              |
| **solodit-search**          | solodit-mcp        | Prior-art lookup — validate bug ideas and ground domain review against real audit findings |

## EVM Vulnerability Reference Library

Class-by-class depth (reentrancy, external calls, arithmetic, DoS, proxy, oracle/flash-loan, signatures, SWC backstop)
lives in `plugins/evm-security/references/vuln-library/` and is consulted on demand by the reviewers — not run as a
battery of detectors.

## Plugin Dependencies

| Plugin             | Depends On                                  | Standalone?                           |
| ------------------ | ------------------------------------------- | ------------------------------------- |
| scope              | —                                           | Yes                                   |
| recon              | scope                                       | Yes (better with scope)               |
| threat-modeling    | —                                           | Yes (better with scope/recon context) |
| evm-security       | —                                           | Yes                                   |
| static-analysis    | —                                           | Yes                                   |
| domain-reviewers   | —                                           | Yes                                   |
| invariant-analysis | —                                           | Yes                                   |
| solodit-mcp        | —                                           | Yes                                   |
| orchestrator       | scope, recon, threat-modeling, evm-security | No — coordinates other plugins        |

## Roadmap

Held back for a future / paid tier (preserved on the `archive/pre-v1` branch):

- **Invariant-forge & PoC-builder** — generate runnable Forge invariant suites and PoC tests
- **Aztec/Noir and Circom/zk** support — non-EVM ecosystems
- **audit-feedback** — adversarial peer review of finished reports
- **Gas optimization** — dedicated gas review pass

Planned for v1-line improvement:

- **`/resume` command** — load previous audit context, continue multi-day workflows
- **Interactive orchestrator phases** — validate/select findings between phases
- **Scout tool dispatcher** — automated static-analysis tool selection

## Acknowledgments

- **[Pashov Audit Group](https://github.com/pashov/skills)** — their public skills (x-ray, solidity-auditor) shaped the
  "way of reviewing, not a list of bugs" style this rework targets.
- **[Trail of Bits](https://github.com/trailofbits)** — open-source skills and tooling (Slither, Echidna) that set the
  standard for automated review.
- **[Solodit](https://solodit.xyz)** — the audit finding database powering `solodit-mcp`.

## License

MIT
