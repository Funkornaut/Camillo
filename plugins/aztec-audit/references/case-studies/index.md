# Aztec Audit Case Studies

Vulnerability patterns extracted from real Aztec contract audits. Each case study documents the pattern, root cause, detection heuristic, and remediation. Patterns are tagged as **Aztec-specific** or **universal** (carries over from EVM).

## Escrow Patterns

Source: Internal audit of an Aztec linear vesting escrow contract.

| ID | Pattern | Severity | Aztec-Specific? |
|---|---|---|---|
| [ES-01](escrow-patterns.md#es-01-note-destruction-without-recreation-strands-funds) | Note destruction without recreation strands funds | Low | Yes — UTXO "change output" pattern |
| [ES-02](escrow-patterns.md#es-02-race-conditions-at-the-privatepublic-boundary) | Race conditions at private→public boundary | Info | Yes — proof staleness |
| [ES-03](escrow-patterns.md#es-03-note-griefing-via-dust-notes) | Note griefing via dust notes | Info | Yes — note-based state |
| [ES-04](escrow-patterns.md#es-04-one-time-setup-misconfiguration) | One-time setup misconfiguration (nullifier-protected) | Info | Yes — nullifier prevents re-init |
| [ES-05](escrow-patterns.md#es-05-constraint-safety-in-noir-arithmetic) | Constraint safety in Noir arithmetic | Info | Yes — ZK circuit uniqueness |
| [ES-06](escrow-patterns.md#es-06-privacy-analysis-checklist-for-escrow-type-contracts) | Privacy analysis checklist for escrow contracts | N/A | Yes — methodology |

See [escrow-patterns.md](escrow-patterns.md) for full details.

## Token & Vault Patterns

Source: Internal audit of an Aztec ERC-20 token and ERC-4626-like vault, plus 7 abstracted pattern files.

| ID | Pattern | Severity | Aztec-Specific? |
|---|---|---|---|
| [TV-01](token-vault-patterns.md#tv-01-vault-inflation-attack-despite-virtual-shares) | Vault inflation attack despite virtual shares | High | Partially — single-step variant is Aztec-specific |
| [TV-02](token-vault-patterns.md#tv-02-cei-violations-enable-reentrancy-via-token-hooks) | CEI violations enable reentrancy via token hooks | Critical | No — universal, but Aztec public functions are equally vulnerable |
| [TV-03](token-vault-patterns.md#tv-03-nonce-reuse-leaks-private-fields-via-nullifier-brute-force) | Nonce reuse leaks private fields via nullifier brute-force | Medium | Yes — entirely Aztec-specific |
| [TV-04](token-vault-patterns.md#tv-04-decimals-mismatch-between-vault-and-underlying-asset) | Decimals mismatch between vault and asset | Low | No — universal |
| [TV-05](token-vault-patterns.md#tv-05-internal-donations-via-non-exact-functions) | Internal donations via non-exact functions | Medium | Partially — composability risk is Aztec-specific |
| [TV-06](token-vault-patterns.md#tv-06-note-poisoning-denial-of-service) | Note poisoning denial of service | Medium | Yes — note iteration limits |
| [TV-07](token-vault-patterns.md#tv-07-weird-token-behavior-fee-on-transfer-rebasing-hooks) | Weird token behavior (fee-on-transfer, rebasing, hooks) | High | No — universal |

See [token-vault-patterns.md](token-vault-patterns.md) for full details.

## Cross-Cutting Themes

Patterns that appeared across both audits:

1. **Note lifecycle management** — Aztec's UTXO model requires explicit note creation/destruction. Forgetting to recreate notes after partial consumption is a recurring bug class (ES-01, TV-06).
2. **Privacy boundary discipline** — Every private→public crossing leaks information. The nonce reuse pattern (TV-03) shows how even indirect leakage through nullifier trees can de-anonymize users.
3. **EVM patterns carry over** — CEI violations (TV-02), inflation attacks (TV-01), and weird token behavior (TV-07) are just as dangerous on Aztec as on Ethereum. Don't assume Aztec's privacy layer changes the fundamentals of DeFi security.
4. **Silent failures** — Exceeding circuit limits (note poisoning, call stack depth) produces unprovable transactions rather than reverts. This failure mode is unique to Aztec and harder to test for.
5. **One-shot initialization** — Nullifier-protected setup functions make misconfiguration permanent. Edge case validation is critical (ES-04).
