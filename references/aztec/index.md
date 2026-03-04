# Aztec Reference

Aztec Protocol security knowledge base for auditing Aztec.nr smart contracts. Aztec is a privacy-first L2 on Ethereum, where smart contracts execute in private (client-side proof generation) and public (sequencer-executed) contexts using the Noir language.

## Key Concepts for Auditors

Aztec contracts are fundamentally different from EVM contracts:
- **Dual execution environments** — private functions run client-side (proven via ZK circuits), public functions run on the sequencer
- **Note-based private state** — private state uses UTXOs (notes + nullifiers), not account-based storage
- **Public state** — works like EVM storage but lives on a separate public data tree
- **Cross-boundary calls** — private functions can enqueue public function calls, but this crosses a privacy boundary and leaks information
- **Circuit constraints** — hard upper bounds on side-effects per call and per transaction (note hashes, nullifiers, logs, messages)

## Reference Files

### Core Knowledge
- [Privacy Model](privacy-model.md) — what Aztec keeps private, leaky patterns, fingerprint analysis, data query risks
- [Limitations & Circuit Constraints](limitations.md) — known insecurities, design constraints, per-call and per-tx limits

### Protocol Internals
- [Source Index](source-index.md) — maps security-relevant concepts to exact file paths in aztec-packages (version-pinned)
- [Gas Model](gas-model.md) — how gas is calculated, metered, and charged in Aztec transactions

### Vulnerability Patterns
- [Vulnerability Checklist](vulnerabilities/index.md) — concrete audit checklist items derived from the privacy model and known limitations

### Case Studies
- [Case Studies Index](case-studies/index.md) — patterns extracted from real Aztec audits

## Live Reference: DeepWiki MCP

The DeepWiki MCP server is configured and provides live access to the indexed `AztecProtocol/aztec-packages` monorepo. Use it when:
- You encounter unfamiliar Aztec.nr patterns, opcodes, or protocol internals
- You need to understand how a specific Aztec library function works under the hood
- You want to check current circuit constants, AVM behavior, or PXE internals
- The static references here don't cover what you need

**Do not** use DeepWiki as a substitute for the vulnerability checklist and case studies below — those are curated for security relevance. DeepWiki is for implementation-level lookups during active analysis.

Query the repo: `AztecProtocol/aztec-packages`

## When to Read This

Agents should read this index and the vulnerability checklist before auditing any Aztec.nr contract. The privacy model and limitations files provide deeper context when investigating specific findings. Use the DeepWiki MCP for implementation details beyond what these static references cover.
