# Gas Optimization Heuristics

Consolidated from [RareSkills](https://rareskills.io/post/gas-optimization), [Alchemy](https://www.alchemy.com/overviews/solidity-gas-optimization), and [Hacken](https://hacken.io/discover/solidity-gas-optimization/).

## Safety Tiers

- **SAFE** — Always applicable, no security risk
- **CAUTION** — Requires validation that preconditions hold
- **UNSAFE** — Can introduce bugs/vulnerabilities if misapplied

---

## 1. Storage

### S1 · Pack storage variables [SAFE]
- **Look for**: Small types (`uint128`, `uint96`, `bool`, `address`) each occupying their own 256-bit slot
- **Fix**: Group types to fill slots (e.g., `address` + `uint96` = 1 slot)
- **Savings**: ~20,000 gas per eliminated slot (cold SSTORE)

### S2 · Pack struct members [CAUTION]
- **Look for**: Struct fields ordered without considering 32-byte slot boundaries
- **Fix**: Reorder fields so smaller types share slots
- **Caveat**: Reordering struct fields changes storage layout — breaks upgradeable (proxy) contracts. Only safe for new deployments or non-upgradeable contracts
- **Savings**: ~2,100 gas per eliminated SLOAD

### S3 · Use immutable/constant [CAUTION]
- **Look for**: State variables assigned once and never modified
- **Fix**: `constant` for compile-time values, `immutable` for constructor-set values
- **Caveat**: `immutable` is stored in bytecode, not storage — incompatible with upgradeable contracts. Requires Solidity >=0.6.5
- **Savings**: Eliminates SLOAD entirely — replaced with PUSH in bytecode

### S4 · Cache storage reads [SAFE]
- **Look for**: Same storage variable read (SLOAD) multiple times in one function
- **Fix**: Load into local variable once, operate on local, write back once
- **Savings**: ~2,100 gas per eliminated warm SLOAD

### S5 · Avoid zero-to-one storage writes [CAUTION]
- **Look for**: Storage variables transitioning from 0 → non-zero (costs 20,000 vs 2,900 for non-zero → non-zero)
- **Fix**: Use sentinel values (e.g., 1 and 2 instead of 0 and 1)
- **Caveat**: Only when zero state isn't semantically required
- **Savings**: ~17,100 gas per avoided zero-to-one write

### S6 · Use mappings over arrays [CAUTION]
- **Look for**: Arrays used for key-based lookups rather than iteration
- **Fix**: Switch to `mapping` for O(1) access without length checks
- **Caveat**: Mappings aren't iterable — track keys separately if needed
- **Savings**: ~2,100 gas per read (skip length check)

### S7 · Bitmap for multiple booleans [CAUTION]
- **Look for**: Multiple `bool` state variables or `mapping(x => bool)`
- **Fix**: Pack 256 flags into single `uint256` using bit operations
- **Caveat**: Only worthwhile when storing a significant number of flags
- **Savings**: ~20,000 gas per eliminated storage slot

### S8 · Use storage pointers [CAUTION]
- **Look for**: Copying entire struct to memory when only one field is accessed
- **Fix**: `MyStruct storage s = myMapping[key]; use s.field`
- **Caveat**: Avoid dangling pointers
- **Savings**: ~5,000 gas when selective field access is needed

### S9 · Keep strings/bytes under 32 bytes [SAFE]
- **Look for**: Short string state variables or constants
- **Fix**: Use `bytes32` for fixed short data; avoids dynamic encoding overhead
- **Savings**: ~200 gas (inline storage vs external slot)

### S10 · Delete unused storage [CAUTION]
- **Look for**: Stale data left in storage after it's no longer needed
- **Fix**: `delete var` to zero out and earn gas refund
- **Caveat**: `delete` on a struct with nested mappings does NOT clear the mapping entries. Gas refunds capped at 20% of total tx gas (EIP-3529)
- **Savings**: Up to 4,800 gas refund per zeroed slot (subject to EIP-3529 refund cap)

### S11 · Smaller types for timestamps [CAUTION]
- **Look for**: `uint256` used for `block.timestamp` or `block.number`
- **Fix**: `uint48` for timestamps (sufficient for millions of years), enables packing with adjacent vars
- **Caveat**: Must verify value range is safe for use case
- **Savings**: Enables slot packing — see S1

### S12 · SSTORE2/SSTORE3 for large immutable data [CAUTION]
- **Look for**: Large datasets stored in storage slots that are write-once
- **Fix**: Deploy data as contract bytecode using SSTORE2 pattern
- **Caveat**: Write-once only; reads via EXTCODECOPY
- **Savings**: ~200 gas per 32 bytes on read vs storage

### S13 · Prevent token balance zeroing [CAUTION]
- **Look for**: ERC20 balances that frequently drop to 0 then back to non-zero
- **Fix**: Keep minimum dust amount (e.g., 1 wei) to avoid zero-to-one rewrites
- **Caveat**: Users can never fully withdraw; breaks `balanceOf == 0` checks, governance dust retains voting power, and protocols using zero-balance eligibility gates will malfunction. Only viable when no external integration relies on exact-zero semantics
- **Savings**: Net ~12,300 gas per avoided round-trip (saves 17,100 on the 0→non-zero SSTORE, but forfeits 4,800 gas refund that zeroing the slot would have earned). Actual refund loss may be lower due to EIP-3529's 20% refund cap

### S14 · Transient storage (EIP-1153) [CAUTION]
- **Look for**: Storage used only within a single transaction (e.g., reentrancy locks)
- **Fix**: Use `tstore`/`tload` (100 gas vs 20,000 for cold SSTORE)
- **Caveat**: Requires Solidity >=0.8.24 or assembly; Cancun hardfork
- **Savings**: ~19,900 gas per transient vs cold storage write

### S15 · Organize variables by inheritance order [CAUTION]
- **Look for**: Variable declarations scattered across inheritance chain
- **Fix**: Follow C3 linearization (parent → child) to enable cross-contract packing
- **Caveat**: Reordering variables across the inheritance chain changes storage slot assignments — breaks upgradeable contracts. Only safe for new deployments
- **Savings**: Enables slot packing — see S1

---

## 2. Computation & Control Flow

### C1 · Unchecked arithmetic [CAUTION]
- **Look for**: Overflow-checked math where overflow is provably impossible (loop counters, bounded operations)
- **Fix**: Wrap in `unchecked { }` block
- **Caveat**: ONLY when overflow/underflow is mathematically impossible. Requires Solidity >=0.8.0. Note: >=0.8.22 auto-unchecks for-loop counters
- **Savings**: ~30-40 gas per operation

### C2 · Custom errors over require strings [SAFE]
- **Look for**: `require(condition, "error message")` with string literals
- **Fix**: `error CustomError(); ... if (!condition) revert CustomError();` or `require(condition, CustomError())` (>=0.8.27)
- **Consideration**: Requires Solidity >=0.8.4. Custom errors inside `require()` (i.e., `require(cond, CustomError())`) requires >=0.8.27
- **Savings**: ~50 gas deployment + runtime (4 bytes vs 64+ bytes per error)

### C3 · Split compound boolean conditions [SAFE]
- **Look for**: `require(a && b)` or `if (a || b) revert`
- **Fix**: Split into separate statements for short-circuit evaluation
- **Savings**: Avoids evaluating second condition when first determines result

### C4 · Short-circuit ordering [SAFE]
- **Look for**: Expensive or less-likely conditions evaluated first in boolean chains
- **Fix**: Place cheaper / more-likely-to-fail conditions first
- **Savings**: Variable — depends on condition cost differential

### C5 · Named return variables [SAFE]
- **Look for**: Functions creating local variable then returning it
- **Fix**: Name returns in signature: `function f() returns (uint256 result)`
- **Savings**: ~10-20 gas (avoids stack variable copy)

### C6 · Pre-increment [SAFE]
- **Look for**: `i++` (post-increment) in loops
- **Fix**: `++i` (pre-increment)
- **Consideration**: The ~5 gas saving (avoids DUP + POP) only applies with the legacy compiler pipeline. With `--via-ir`, both compile to identical bytecode when the return value is unused. Solidity >=0.8.22 also auto-applies unchecked increment to for-loop counters regardless of prefix/postfix style
- **Savings**: ~5 gas per iteration (legacy pipeline only; zero difference with via-IR)

### C7 · Cache array length in loops [SAFE]
- **Look for**: `i < arr.length` re-evaluated each iteration
- **Fix**: `uint256 len = arr.length;` before loop
- **Savings**: ~100 gas per iteration for storage arrays

### C8 · Do-while over for/while [CAUTION]
- **Look for**: Standard `for`/`while` loops where at least one iteration is guaranteed
- **Fix**: `do { ... } while (condition);` saves one comparison
- **Caveat**: Body executes at least once — guard with `if (len > 0)` if needed
- **Savings**: ~10 gas per loop invocation

### C9 · Skip default zero init [SAFE]
- **Look for**: `uint256 i = 0` in loop declarations
- **Fix**: `uint256 i;` (defaults to zero)
- **Savings**: ~3 gas (trivial but free)

### C10 · Bitshift for power-of-2 math [CAUTION]
- **Look for**: `x * 2`, `x / 2`, `x * 4`, `x / 8`, etc.
- **Fix**: `x << 1`, `x >> 1`, `x << 2`, `x >> 3`
- **Caveat**: Unsigned only. Signed right shift rounds toward -infinity (`-3 >> 1 == -2` vs `-3 / 2 == -1`)
- **Savings**: ~5 gas (SHL/SHR cheaper than MUL/DIV)

### C11 · Multiplication over exponentiation [SAFE]
- **Look for**: `n ** 3`, `n ** 2`
- **Fix**: `n * n * n`, `n * n` for small known exponents
- **Savings**: ~10 gas (EXP opcode is expensive)

### C12 · Branchless min/max [CAUTION]
- **Look for**: Ternary `a < b ? a : b` in hot paths
- **Fix**: Bitwise XOR/AND branchless formulas
- **Caveat**: Reduced readability; compiler version dependent
- **Savings**: ~3 gas per avoided conditional jump

### C13 · Invert negated conditions [SAFE]
- **Look for**: `if (!condition) { A } else { B }`
- **Fix**: `if (condition) { B } else { A }` — avoids ISZERO opcode
- **Savings**: ~3 gas per invocation

### C14 · Strict inequalities [SAFE]
- **Look for**: `<=`, `>=` operators
- **Fix**: Restructure to `<`, `>` where semantically equivalent (e.g., `x >= 1` → `x > 0`)
- **Consideration**: The EVM has no `LTE`/`GTE` opcodes, so the compiler synthesizes them. The ~3 gas claim only holds with the legacy pipeline. With `--via-ir`, the compiler may optimize both to equivalent bytecode or even make the "optimized" version worse. Benchmark both with your compiler settings
- **Savings**: ~3 gas (legacy pipeline; compiler-dependent with via-IR)

### C15 · Hash for long comparisons [CAUTION]
- **Look for**: `==` on arrays/strings longer than 32 bytes
- **Fix**: Compare `keccak256` hashes instead
- **Caveat**: Negligible collision risk; adds hashing cost (worthwhile only for long data)
- **Savings**: Variable — grows with data length

### C16 · Lookup tables for repeated math [CAUTION]
- **Look for**: Dynamic computation of powers/logarithms that repeat across calls
- **Fix**: Pre-computed constant arrays indexed at runtime
- **Caveat**: Increases deployment cost; tradeoff with call frequency
- **Savings**: Variable — depends on computation complexity

### C17 · Bit masking for even/odd [CAUTION]
- **Look for**: `x % 2 == 0`
- **Fix**: `x & 1 == 0`
- **Caveat**: Unsigned only. `(-3) & 1 == 1` but `(-3) % 2 == -1` in two's complement
- **Savings**: ~5 gas (AND cheaper than MOD)

---

## 3. Calldata & Memory

### D1 · Calldata over memory for read-only params [SAFE]
- **Look for**: `external` functions with `memory` array/struct/string params that aren't modified
- **Fix**: Change to `calldata`
- **Consideration**: `calldata` for external function params available since Solidity >=0.5.0; for non-external functions >=0.6.9
- **Savings**: ~60 gas per word (avoids memory copy)

### D2 · Avoid storage-to-memory array copy [SAFE]
- **Look for**: `uint256[] memory arr = storageArray;` when only indexing
- **Fix**: Access storage directly or use storage pointer
- **Savings**: ~2,100 gas per element (avoids bulk SLOAD + MSTORE)

### D3 · bytes32 over string for short data [SAFE]
- **Look for**: `string` used for values that fit in 32 bytes
- **Fix**: Use `bytes32` to avoid dynamic encoding overhead
- **Savings**: ~200 gas (avoids length prefix + dynamic slot)

### D4 · Fixed-size arrays over dynamic [SAFE]
- **Look for**: Dynamic arrays when maximum length is known at compile time
- **Fix**: Fixed-size arrays avoid length slot and bounds overhead
- **Savings**: ~200 gas per access (no length SLOAD for bounds)

### D5 · unsafeAccess for array elements [CAUTION]
- **Look for**: Standard `arr[i]` indexing inside a loop where `i` is already bounds-checked
- **Fix**: OpenZeppelin `Arrays.unsafeAccess(arr, i)` skips redundant bounds check
- **Caveat**: Developer must guarantee bounds safety
- **Savings**: ~100 gas per access

### D6 · Avoid signed integers in calldata [CAUTION]
- **Look for**: `int` types as function parameters
- **Fix**: Use `uint` where sign isn't semantically required (negative values pad with 0xFF)
- **Caveat**: Changes function selector and ABI — breaks external callers and standard interfaces
- **Savings**: ~12 gas per non-zero calldata byte (fewer zero bytes)

### D7 · Vanity addresses with leading zeros [CAUTION]
- **Look for**: Contract addresses frequently passed as calldata arguments
- **Fix**: CREATE2-mine addresses with leading zero bytes
- **Caveat**: Only saves when address is a calldata argument
- **Savings**: ~12 gas per leading zero byte in calldata

---

## 4. Function & Visibility

### F1 · External over public [SAFE]
- **Look for**: `public` functions never called internally
- **Fix**: Change to `external` to enable direct calldata reads
- **Savings**: Variable (enables calldata optimizations)

### F2 · Private/internal state variables [CAUTION]
- **Look for**: `public` state variables that don't need auto-generated getters
- **Fix**: Use `private` or `internal`; write custom getter only if needed
- **Caveat**: Removes the auto-generated getter from the ABI — breaks external callers that depend on it
- **Savings**: ~22 gas per access + deployment overhead of getter function

### F3 · Payable admin functions [CAUTION]
- **Look for**: Non-payable functions restricted to trusted callers (owner, admin)
- **Fix**: Add `payable` to skip `msg.value == 0` check
- **Caveat**: Only safe when callers are trusted and won't send ETH accidentally
- **Savings**: ~24 gas per call

### F4 · Payable constructors [CAUTION]
- **Look for**: Non-payable constructors
- **Fix**: Add `payable` to skip the check and reduce deployment bytecode
- **Caveat**: Only safe if deployer is trusted
- **Savings**: ~200 gas on deployment

### F5 · Inline single-use internal functions [SAFE]
- **Look for**: Internal functions called exactly once
- **Fix**: Inline the logic directly to eliminate JUMP overhead
- **Savings**: ~20-40 gas per eliminated call

### F6 · Modifiers vs internal functions tradeoff [SAFE]
- **Look for**: Repeated validation logic across many functions
- **Fix**: Modifier for single-use sites (cheaper runtime); internal function for 3+ uses (cheaper deployment, ~35k savings)
- **Savings**: Context-dependent — benchmark both

### F7 · Optimize function selector ordering [CAUTION]
- **Look for**: Hot functions with high-value selectors
- **Fix**: Name frequently-called functions to hash to lower-value selectors (checked earlier in dispatch)
- **Caveat**: Renaming functions changes selectors and the ABI — only viable for contracts not yet deployed
- **Savings**: ~22 gas per position in dispatch table

---

## 5. Cross-Contract & Architecture

### A1 · Cache external call results [CAUTION]
- **Look for**: Same external function called multiple times in one transaction
- **Fix**: Store return value in local variable; reuse
- **Caveat**: Unsafe under reentrancy — a callback can mutate the external contract's state between calls, making cached values stale
- **Savings**: ~2,600+ gas per eliminated external call (CALL base cost)

### A2 · Multicall / batching [CAUTION]
- **Look for**: Users making sequential separate transactions to the same contract
- **Fix**: Implement or use multicall pattern to batch operations
- **Caveat**: `delegatecall`-based multicall reuses `msg.value` across subcalls. ERC2771+Multicall enables address spoofing. Prefer `call`-based multicall and audit `msg.value`/`msg.sender` handling and reentrancy
- **Savings**: ~21,000 gas per eliminated transaction (base cost)

### A3 · ERC1155 over ERC721 [CAUTION]
- **Look for**: ERC721 implementation for non-fungible tokens
- **Fix**: ERC1155 with maxSupply=1 per token ID
- **Caveat**: Less ecosystem support; different interface
- **Savings**: Reduced storage overhead per token

### A4 · Single multi-token over multiple ERC20s [CAUTION]
- **Look for**: Separate ERC20 contracts per token type
- **Fix**: Single ERC1155 or ERC6909 multi-token contract
- **Caveat**: Breaks DeFi composability — only for application-specific tokens
- **Savings**: Eliminates per-contract deployment cost

### A5 · UUPS over transparent proxy [CAUTION]
- **Look for**: Transparent upgradeable proxy pattern (admin check on every call)
- **Fix**: UUPS pattern — admin check only during `upgradeTo`
- **Caveat**: UUPS moves upgrade logic to the implementation contract. If a new implementation omits or bricks `_authorizeUpgrade()`, the proxy becomes permanently non-upgradeable — no recovery path. Requires careful implementation review on every upgrade
- **Savings**: ~2,100 gas per user call (skip admin SLOAD)

### A6 · Transfer hooks over approve+pull [CAUTION]
- **Look for**: `approve()` then `transferFrom()` pattern
- **Fix**: Use ERC1363/ERC1155 `safeTransfer` hooks to push directly
- **Caveat**: Requires token supporting hooks
- **Savings**: ~1 transaction + approval storage

### A7 · ERC20Permit for approval batching [CAUTION]
- **Look for**: Separate approve + transferFrom transactions
- **Fix**: Use ERC20Permit to batch via signature
- **Caveat**: Front-runners can grief permit+action transactions by calling `permit()` first (nonce increments, user's tx reverts) — contracts should handle already-set allowances gracefully. Enforce tight `deadline` values
- **Savings**: Eliminates separate approval transaction

### A8 · ECDSA signatures over Merkle trees [CAUTION]
- **Look for**: Merkle tree proofs for allowlists/airdrops
- **Fix**: ECDSA signatures (fixed size regardless of list size)
- **Caveat**: Requires off-chain signing infrastructure; fixed calldata vs growing proof
- **Savings**: Variable — grows with tree depth

### A9 · ERC2930 access lists [SAFE]
- **Look for**: Cross-contract calls hitting cold storage
- **Fix**: ERC2930 transaction type to prepay cold access
- **Savings**: ~200 gas discount per pre-declared slot

### A10 · Gas-optimized library alternatives [CAUTION]
- **Look for**: OpenZeppelin implementations in gas-sensitive contexts
- **Fix**: Evaluate Solmate or Solady as drop-in replacements
- **Caveat**: Different audit status; verify equivalence
- **Savings**: Variable per implementation (10-50%)

### A11 · Consolidate frequent inter-contract calls [CAUTION]
- **Look for**: Multiple contracts calling each other frequently per transaction
- **Fix**: Consolidate into single contract to eliminate CALL overhead
- **Caveat**: Tradeoff with modularity and upgradeability
- **Savings**: ~2,600 gas per eliminated cross-contract call

---

## 6. Deployment

### P1 · Minimal proxies (EIP-1167) for factories [SAFE]
- **Look for**: Factory deploying full contract copies repeatedly
- **Fix**: EIP-1167 clones delegating to single implementation
- **Savings**: ~90% deployment cost reduction per clone

### P2 · Predict addresses with CREATE/CREATE2 [SAFE]
- **Look for**: Sequential deploy → setter call patterns for linked contracts
- **Fix**: Pre-compute addresses with `LibRLP` or CREATE2; pass to constructors
- **Savings**: ~2,000+ gas (avoid setter SSTORE)

### P3 · High optimizer runs [SAFE]
- **Look for**: Optimizer disabled or low run count for frequently-called contracts
- **Fix**: Set optimizer runs to 10,000+ for runtime-optimized bytecode
- **Savings**: Variable — diminishing returns above ~10,000

### P4 · Strip IPFS metadata [SAFE]
- **Look for**: Default compiler metadata appended to bytecode
- **Fix**: Compile with `--no-cbor-metadata` flag
- **Savings**: ~10,000+ gas on deployment (fewer bytes deployed)

---

## 7. Events & Logging

### E1 · Events over storage for historical data [SAFE]
- **Look for**: Historical records stored in contract state (arrays of past values)
- **Fix**: Emit events for off-chain consumption; store only current state
- **Savings**: ~20,000 gas per avoided SSTORE (events cost ~375 + 375/topic + 8/byte)

### E2 · Indexed event parameters [SAFE]
- **Look for**: Events with unindexed parameters that are commonly filtered on
- **Fix**: Add `indexed` keyword (up to 3 params per event)
- **Savings**: Enables efficient off-chain filtering (no runtime gas difference)

---

## 8. Assembly (Advanced)

### Y1 · Assembly revert with error data [CAUTION]
- **Look for**: `require()` with error strings in hot paths
- **Fix**: Manual revert data construction in assembly
- **Savings**: ~300 gas per revert path

### Y2 · Reuse memory across external calls [UNSAFE]
- **Look for**: Multiple external calls with separate memory allocations
- **Fix**: Assembly: reuse same memory offsets for different call encodings
- **Caveat**: Requires careful memory management; breaks Solidity assumptions
- **Savings**: ~200 gas per reused allocation

### Y3 · SELFBALANCE opcode [CAUTION]
- **Look for**: `address(this).balance`
- **Fix**: Assembly `selfbalance()` — dedicated opcode (5 gas vs 2,600 for BALANCE)
- **Caveat**: Compiler sometimes optimizes this automatically; verify bytecode
- **Savings**: Up to ~2,595 gas when compiler doesn't optimize

### Y4 · Scratch space for small hashing [UNSAFE]
- **Look for**: `keccak256(abi.encode(...))` with ≤96 bytes of data
- **Fix**: Use memory scratch space (0x00-0x40) and free memory pointer in assembly
- **Caveat**: Requires manual memory management; can corrupt Solidity memory layout
- **Savings**: ~2,000 gas per operation

### Y5 · SUB/XOR for inequality checks [CAUTION]
- **Look for**: `!=` comparisons in assembly (compiles to `ISZERO(EQ(...))`)
- **Fix**: Use `SUB` or `XOR` directly — non-zero result means not equal
- **Caveat**: Edge cases with XOR on bit-flipped values
- **Savings**: ~3 gas per check

### Y6 · Assembly address(0) check [CAUTION]
- **Look for**: `require(_addr != address(0))` in hot paths
- **Fix**: Assembly `iszero(addr)` check
- **Savings**: ~90 gas per check

---

## Anti-Heuristics (Never Apply)

The following appear in gas optimization guides but should be flagged as **dangerous**:

- **Passing data via `gasprice`/`msg.value`** — security risk
- **Branching on `gasleft()`** — unpredictable across networks
- **`send()` without success check** — silent ether loss (also: both `send()` and `transfer()` removed in Solidity 0.9.0)
- **Making ALL functions payable** — accidental ether trapping
- **External library jumping** — breaks on EVM upgrades
- **Appending runtime bytecode** — incompatible with standard tooling