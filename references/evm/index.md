# EVM / Solidity Vulnerability Pattern Library

This index points to the systematic vulnerability detection skills in the `vulnerability-analysis` plugin. Each skill includes detection algorithms, code examples, severity frameworks, and reference files.

## Vulnerability Categories

### Reentrancy & Call Safety
- **`vulnerability-analysis:reentrancy-pattern-analysis`** — Classic, cross-function, cross-contract, read-only, and ERC-777/1155 callback reentrancy. CEI violation detection with call graph construction.
  - References: `reentrancy-variants.md`, `case-studies.md`
- **`vulnerability-analysis:external-call-safety`** — Unchecked return values, weird ERC20 tokens (fee-on-transfer, rebasing, missing returns, blacklists), push vs pull patterns.
  - References: `call-safety-patterns.md`, `weird-erc20.md`

### Cryptographic & Signature
- **`vulnerability-analysis:signature-replay-analysis`** — Five replay types (same-chain, cross-chain, cross-contract, nonce-skip, expired), EIP-712 domain separator verification, ecrecover edge cases, permit/permit2 safety.
  - References: `replay-taxonomy.md`, `eip712-checklist.md`

### Logic & Access Control
- **`vulnerability-analysis:semantic-guard-analysis`** — Guard-state consistency analysis. Finds functions that violate the contract's own internal guard patterns (missing modifiers, forgotten checks).
  - References: `case-studies.md`, `detection-algorithm.md`

### Arithmetic & Input Validation
- **`vulnerability-analysis:input-arithmetic-safety`** — Missing validations, division-before-multiplication, rounding direction exploitation, ERC4626 inflation, unsafe casting, unchecked blocks, dust amounts.
  - References: `precision-patterns.md`, `validation-checklist.md`

### Oracle & Flash Loan
- **`vulnerability-analysis:oracle-flashloan-analysis`** — Oracle trust hierarchy, Chainlink validation checklist, TWAP window analysis, flash loan attack surface, circular price dependencies.
  - References: `oracle-types.md`, `flash-loan-vectors.md`

### State & Accounting
- **`vulnerability-analysis:state-invariant-detection`** — Infers mathematical relationships between state variables (sum, conservation, ratio, monotonic, synchronization), then finds functions that break them.
  - References: `invariant-types.md`, `case-studies.md`

### DoS & Griefing
- **`vulnerability-analysis:dos-griefing-analysis`** — Unbounded loops, external call failure DoS, 63/64 gas griefing, storage bloat, timestamp griefing, selfdestruct force-feeding, block stuffing.
  - References: `dos-patterns.md`, `gas-griefing-vectors.md`

### Proxy & Upgrades
- **`vulnerability-analysis:proxy-upgrade-safety`** — Storage layout collisions, uninitialized implementations, function selector clashing, upgrade authorization, delegatecall context. Covers Transparent, UUPS, Beacon, Diamond patterns.
  - References: `proxy-patterns.md`, `storage-collision-detection.md`

## Shared Conventions
- Output format and severity framework: `plugins/vulnerability-analysis/references/shared-conventions.md`
- Confidence scoring and dispatch matrix: `references/conventions/confidence-scoring.md`
