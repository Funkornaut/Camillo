# EVM Vulnerability Reference Library

Deep, worked reference material on recurring EVM/Solidity bug classes. This is a **library, not a checklist.** No agent
is expected to march through every entry. The general reviewers (`evm-security:deep-reviewer`,
`domain-reviewers:domain-mechanics-reviewer`) pull the relevant folder into context _once they have a reason to_ — a
suspicious pattern from the first pass, a protocol type that raises a specific class, or a lead that needs the exact
edge-case detail these files carry.

Use it to go deep on a class you are already investigating, or to sanity-check that a proposed finding matches known
mechanics. Do not use it to generate findings by pattern-matching every file against every entry — that produces the
low-signal, checklist-shaped output this rework is moving away from.

## Contents

| Folder              | Class                                                                                                                                | Reach for it when                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `reentrancy/`       | Classic, cross-function, cross-contract, read-only reentrancy; callback hooks (ERC-777/1155)                                         | External calls sit next to state changes, or CEI is unclear            |
| `external-calls/`   | Unchecked returns, weird ERC20s (fee-on-transfer, rebasing, missing return, USDT), approve races, gas stipends, return-data bombs    | Contract integrates arbitrary tokens or makes low-level calls          |
| `input-arithmetic/` | Missing zero/bounds checks, precision loss, rounding direction, ERC4626 share inflation, unsafe casts, unchecked-block edges         | Fee math, share pricing, exchange rates, user-supplied amounts         |
| `dos-griefing/`     | Unbounded loops, gas-limit exhaustion, 63/64 rule, storage bloat, force-fed ether, push-vs-pull                                      | Batch ops, reward distribution, logic keyed on `address(this).balance` |
| `proxy-upgrade/`    | Storage collisions, uninitialized implementations, selector clashes, delegatecall context, upgrade-path safety                       | Any upgradeable/proxy/delegatecall architecture                        |
| `oracle-flashloan/` | Oracle trust models (Chainlink/TWAP/spot), staleness, circular price deps, flash-loan atomicity                                      | Contract reads external price data or is flash-loan reachable          |
| `signature-replay/` | Same-chain/cross-chain/cross-contract replay, nonce management, EIP-712 domain separators, ecrecover edges, permit/permit2, ERC-1271 | `ecrecover`/ECDSA/EIP-712/permit/meta-transactions present             |

## Origin

These files were previously the reference material behind seven standalone "detection skills." In the v1 rework those
skills were retired as separate, invocable steps — they encouraged pattern-match-and-report over reasoning. The
knowledge is retained here verbatim and is now consumed _within_ a reviewer's own investigation rather than run as its
own pass.
