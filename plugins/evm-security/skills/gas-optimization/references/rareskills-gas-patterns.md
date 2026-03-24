# Solidity Gas Optimization Patterns — RareSkills Reference

Source: https://rareskills.io/post/gas-optimization

This is a comprehensive catalog of gas optimization patterns. The gas-optimization skill should cross-check these patterns against the code being reviewed.

---

## Storage

| Pattern | Savings | Description |
|---------|---------|-------------|
| Avoid zero→non-zero writes | 17,100 gas | Use sentinel values (1/2 instead of 0/1) |
| Cache storage variables | ~100 gas/read | Read once into local, reuse |
| Pack variables | Varies | Adjacent small types share 32-byte slots |
| Pack structs | Varies | Order members to minimize slot count |
| Strings < 32 bytes | Significant | Single slot vs multi-slot storage |
| immutable/constant | 2100 gas/access | Eliminates SLOAD entirely |
| Mappings over arrays | ~2,102 gas/read | No bounds checking overhead |
| unsafeAccess on arrays | Saves bounds check | OpenZeppelin Arrays.unsafeAccess() |
| Bitmaps for booleans | 17,100 gas/set | 256 bools per slot vs 1 per slot |
| SSTORE2/SSTORE3 | ~490 gas/byte | Store large data as contract bytecode (200 vs 690 gas/byte) |
| Storage pointers | ~5,000 gas | Reference storage directly, don't copy structs to memory |
| Avoid zero balances | 17,100 gas | Keep dust (1 wei) to avoid zero→non-zero on refill |
| Count down in loops | Refund at zero | Counter reaching zero triggers gas refund |
| Smaller timestamp types | Packing gains | uint48 for timestamps, uint32 for block numbers |

## Deployment

| Pattern | Savings | Description |
|---------|---------|-------------|
| Payable constructors | ~200 gas | Skips implicit msg.value == 0 check |
| Custom errors | ~200 gas/byte of string | 4-byte selector vs ABI-encoded string |
| Modifiers vs internal functions | Tradeoff | Modifiers: cheaper runtime, larger deploy. Internal: smaller deploy, ~24 gas/call more |
| Clones / metaproxies | Major | EIP-1167 minimal proxies for similar contracts |
| Payable admin functions | ~24 gas/call | Skips CALLVALUE check |
| Reuse CREATE2 factories | Deploy savings | Don't deploy your own factory |
| Optimize metadata hash | ~10,000 gas | Mine IPFS hash with leading zeros or use --no-cbor-metadata |

## Calldata

| Pattern | Savings | Description |
|---------|---------|-------------|
| calldata over memory | ~100+ gas/var | Read-only params don't need memory copy |
| Vanity addresses | ~5 gas/zero byte | Leading zero bytes in addresses reduce calldata cost |
| Avoid signed integers | Calldata cost | Negative numbers have expensive two's complement encoding |
| Pack calldata (L2) | Varies | Custom ABI encoding for smaller calldata on L2s |

## Cross-Contract Calls

| Pattern | Savings | Description |
|---------|---------|-------------|
| Transfer hooks | Eliminates approve | ERC721/1155/1363 hooks instead of approve+transferFrom |
| fallback/receive for ETH | Call overhead | Skip function dispatch for simple ETH handling |
| ERC2930 access lists | ~100 gas/slot | Pre-warm storage slots for cross-contract calls |
| Cache external results | ~100+ gas/call | Don't call the same external function twice |
| Multicall batching | Base tx amortized | Batch calls in single transaction |

## Loops

| Pattern | Savings | Description |
|---------|---------|-------------|
| Cache array length | (N-1)*100 gas | Single SLOAD instead of per-iteration |
| Unchecked increment | ~80 gas/iter | Loop index can't overflow when bounded by length |
| ++i over i++ | ~6 gas/iter | Avoids temporary variable |
| Cache storage in loops | (N-1)*100 gas/var | Read storage once before loop |
| Do-while over for | Context-dependent | Saves one conditional check |

## Function-Level

| Pattern | Savings | Description |
|---------|---------|-------------|
| Short-circuit conditions | Varies | Cheapest check first in && chains |
| Named returns | ~10-20 gas | Compiler generates slightly better code |
| Inline single-use internals | ~20-30 gas | Eliminates JUMP overhead |
| Bit shifting for *2 /2 | ~2 gas/op | SHL/SHR (3 gas) vs MUL/DIV (5 gas) |
| Strict inequalities | Context-dependent | < and > vs <= and >= (benchmark both) |
| Split require statements | Short-circuit | Separate AND conditions for early exit |

## Assembly (Advanced)

| Pattern | Savings | Description |
|---------|---------|-------------|
| Assembly revert | ~300 gas | vs Solidity require string |
| Reuse memory for calls | ~2,000+ gas | Same memory locations for multiple external calls |
| Branchless algorithms | Eliminates jumps | XOR/bit ops instead of ternary |
| selfbalance() | Context-dependent | vs address(this).balance |
| Scratch space operations | Avoids expansion | Use 0x00-0x60 for < 96 byte operations |
| Even/odd bit check | Cheaper than modulo | x & 1 == 0 instead of x % 2 == 0 |

## Design Patterns

| Pattern | Savings | Description |
|---------|---------|-------------|
| ERC20Permit | Eliminates tx | Batch approve+transfer via signature |
| UUPS over transparent proxy | ~200 gas/call | Permission check only on upgrade, not every call |
| ERC1155 over ERC721 | Storage savings | Avoids per-token balanceOf storage |
| ERC6909 over multiple ERC20s | Contract savings | Single contract for multiple token types |
| Solmate/Solady over OZ | Varies | Gas-optimized alternative implementations |
| Lookup tables | Major for math | Pre-compute values instead of runtime calculation |
| Multiplication over exponentiation | ~10-20 gas | n*n*n cheaper than n**3 |

## Outdated (No Longer Beneficial)

- `external` vs `public` — modern compiler optimizes both equally
- `!= 0` vs `> 0` — optimizer handles both; use whichever reads better
