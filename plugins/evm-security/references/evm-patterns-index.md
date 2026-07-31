# EVM / Solidity Vulnerability Pattern Index

The v1 review set is process-first: the reasoning lives in the reviewer agents and skills, and the deep class-by-class
knowledge lives in the **EVM vulnerability reference library** (`vuln-library/`), consulted on demand rather than run as
a battery of detectors. This index points to both.

## Active skills (evm-security)

- **`symmetry-analysis`** — paired/inverse and batch-vs-single operations that fail to mirror (deposit/withdraw,
  mint/burn, add/remove), where the asymmetry breaks an invariant or leaks value.
- **`variant-analysis`** — after any confirmed finding, hunt sibling instances of the same root cause across the
  codebase.

Deep adversarial validation is the `deep-reviewer` agent (evm-security); guard consistency is
`domain-reviewers:semantic-guard-analysis`; protocol mechanics are `domain-reviewers:domain-mechanics-reviewer`;
invariants and their CTF challenges are the `invariant-analysis` plugin.

## Reference library (`vuln-library/`) — consult by class

See `vuln-library/README.md` for the full map. Folders:

- `reentrancy/` — classic, cross-function, cross-contract, read-only, callback reentrancy.
- `external-calls/` — unchecked returns, weird ERC20s (fee-on-transfer, rebasing, USDT), approve races, gas stipends.
- `input-arithmetic/` — validation gaps, precision loss, rounding direction, ERC4626 inflation, unsafe casts.
- `dos-griefing/` — unbounded loops, 63/64 rule, storage bloat, force-fed ether, push-vs-pull.
- `proxy-upgrade/` — storage collisions, uninitialized implementations, selector clashes, delegatecall context.
- `oracle-flashloan/` — oracle trust models, staleness, TWAP windows, flash-loan atomicity.
- `signature-replay/` — replay taxonomy, EIP-712 domain separators, ecrecover edges, permit/permit2.
- `swc-known-patterns.md` — SWC registry backstop sweep (run late, as a net).

State-relationship / accounting bugs → the `invariant-analysis` inference method
(`plugins/invariant-analysis/references/invariant-inference.md`).

## Shared conventions

- Output format and severity: `evm-security/references/shared-conventions.md`
- Confidence scoring and contract-type dispatch: `references/conventions/confidence-scoring.md`
