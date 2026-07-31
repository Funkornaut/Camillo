# SWC Registry & Known-Pattern Sweep

A backstop list of well-catalogued EVM bug patterns. This is **not** the primary review method — reading the code and
reasoning about the protocol's promises is. Use this once, late in a review (during the deep-reviewer's
independent-findings phase), as a "did I walk past anything mechanical" sweep. A hit here is a _lead_ to investigate
against the real code, never a finding on its own; most are mitigated by context (a guard, a compiler version, an
unreachable path).

## SWC registry checks

| SWC     | Pattern                             | Reach for library folder   |
| ------- | ----------------------------------- | -------------------------- |
| SWC-100 | Function default visibility         | —                          |
| SWC-101 | Integer overflow / underflow        | `input-arithmetic/`        |
| SWC-104 | Unchecked call return value         | `external-calls/`          |
| SWC-106 | Unprotected `selfdestruct`          | —                          |
| SWC-107 | Reentrancy                          | `reentrancy/`              |
| SWC-110 | Assert violation                    | —                          |
| SWC-111 | Use of deprecated functions         | see deprecation note below |
| SWC-112 | Delegatecall to untrusted callee    | `proxy-upgrade/`           |
| SWC-113 | DoS with failed call                | `dos-griefing/`            |
| SWC-114 | Transaction-order dependence        | `oracle-flashloan/`        |
| SWC-115 | Authorization through `tx.origin`   | —                          |
| SWC-116 | Block timestamp dependence          | `dos-griefing/`            |
| SWC-120 | Weak sources of randomness          | —                          |
| SWC-124 | Write to arbitrary storage location | `proxy-upgrade/`           |
| SWC-128 | DoS with block gas limit            | `dos-griefing/`            |
| SWC-131 | Unused variables                    | —                          |
| SWC-136 | Unencrypted private data on-chain   | —                          |

## Additional recurring patterns

- Unsafe external calls without reentrancy protection → `reentrancy/`, `external-calls/`
- Missing zero-address / zero-amount validation → `input-arithmetic/`
- Non-standard ERC20 (missing return values, USDT-style) → `external-calls/weird-erc20.md`
- Unchecked token-decimals assumptions → `input-arithmetic/`
- Hardcoded gas amounts in `.call{gas: ...}` → `external-calls/`
- Use of `transfer()` / `send()` — the 2300-gas stipend is a forward-compatibility hazard (breaks with gas-cost changes;
  slated for removal in Solidity 0.9.0). Flag as a robustness concern, prefer checked `.call`.

## How to use it

For each hit: go to the code, confirm the pattern is actually present and reachable, check for the obvious mitigation,
and only then treat it as a lead worth a full write-up. If it is already covered by a confirmed finding or an earlier
bug idea, note it as corroboration, not a new item.
