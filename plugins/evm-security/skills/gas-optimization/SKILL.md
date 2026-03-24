---
name: gas-optimization
description: Analyzes Solidity smart contracts for gas optimization opportunities. Reviews storage layout, loop patterns, calldata usage, and common gas anti-patterns. Use when you want to reduce gas costs of a contract.
user-invokable: true
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "[file or folder]"
---

# Gas Optimization Review

Analyze the Solidity contracts in $ARGUMENTS for gas optimization opportunities. Apply every pattern below systematically. Quantify savings in gas units wherever possible.

References:
- [references/rareskills-gas-patterns.md](references/rareskills-gas-patterns.md) — comprehensive pattern catalog. Cross-check against the code being reviewed.
- [references/forge-gas-profiling.md](references/forge-gas-profiling.md) — how to measure and quantify savings with Forge.

---

## 1. Storage Optimization

Storage is the most expensive EVM resource. Every optimization here compounds across every transaction.

### EVM Storage Cost Reference

| Operation | Gas Cost | Notes |
|-----------|----------|-------|
| SLOAD (cold) | 2100 | First access in tx (EIP-2929) |
| SLOAD (warm) | 100 | Already accessed this tx |
| SSTORE (zero → non-zero) | 22100 | Most expensive single operation |
| SSTORE (non-zero → non-zero) | 5000 | Update existing value |
| SSTORE (non-zero → zero) | 5000 exec, 4800 refund | Net ~200. Refund capped at 20% of tx gas |
| SSTORE (same value) | 100 | No-op after EIP-2200 |

### 1.1 Variable Packing

EVM reads/writes 32-byte slots. Adjacent smaller variables share a slot.

```solidity
// BAD: 3 slots
uint256 amount;      // slot 0
address owner;       // slot 1 (wastes 12 bytes)
bool isActive;       // slot 2 (wastes 31 bytes)

// GOOD: 2 slots — pack small types together
uint256 amount;      // slot 0
address owner;       // slot 1, bytes 0-19
bool isActive;       // slot 1, byte 20 — packed with owner
```

**Savings**: Eliminating one cold SLOAD = **2100 gas**. One less SSTORE = **5000-20000 gas**.

**Key rule**: Place `uint256` types first, then group smaller types. Same rule applies to structs.

Use `forge inspect <Contract> storage-layout` to verify slot assignments. Look for gaps and packable variables.

### 1.2 Cache Storage Variables

Every redundant SLOAD costs 100 gas (warm) or 2100 gas (cold). Cache any storage variable read more than once.

```solidity
// BAD: 3 SLOADs
require(balances[msg.sender] >= amount);
balances[msg.sender] -= amount;
emit Withdrawal(msg.sender, balances[msg.sender]);

// GOOD: 1 SLOAD, 1 SSTORE
uint256 bal = balances[msg.sender];
require(bal >= amount);
uint256 newBal = bal - amount;
balances[msg.sender] = newBal;
emit Withdrawal(msg.sender, newBal);
```

### 1.3 Avoid Zero-to-Non-Zero Writes

Zero → non-zero SSTORE costs **22100 gas**. Non-zero → non-zero costs **5000 gas**. Difference: **17100 gas**.

This is why OpenZeppelin's ReentrancyGuard uses `1` and `2` instead of `0` and `1`.

**Detection**: Find state variables that toggle between zero and non-zero. Suggest sentinel values.

### 1.4 Mapping vs Array

Use mappings when you don't need enumeration (no iteration cost). Use arrays only when on-chain iteration is required, and bound them.

---

## 2. Memory & Calldata

### 2.1 Calldata vs Memory

`calldata` is read-only and cheap. `memory` copies data and costs extra.

```solidity
// BAD: copies entire array into memory
function processIds(uint256[] memory ids) external { ... }

// GOOD: reads directly from calldata
function processIds(uint256[] calldata ids) external { ... }
```

**Rule**: Use `calldata` for any external function parameter not modified in the function body.

**Savings**: ~600+ gas for a 10-element uint256 array. Scales linearly.

### 2.2 Memory Expansion

Memory costs grow quadratically. The first 724 bytes are cheap (~3 gas/word). After that, costs escalate. Watch for functions that build large arrays in memory or use multiple `abi.encode` calls.

### 2.3 bytes32 Over string

If a string is ≤ 31 bytes and never needs dynamic operations, use `bytes32` — single slot, no length prefix.

---

## 3. Loop Optimization

### 3.1 Cache Array Length

```solidity
// BAD: SLOAD for users.length each iteration
for (uint256 i = 0; i < users.length; i++) { ... }

// GOOD: single SLOAD
uint256 len = users.length;
for (uint256 i = 0; i < len; ) {
    // ...
    unchecked { ++i; }
}
```

**Savings**: (N-1) * 100 gas for storage arrays. Also saves ~3 gas/iter for memory arrays.

### 3.2 Unchecked Increment

Loop indices bounded by array length can't overflow. Wrapping `++i` in `unchecked` saves **~60-80 gas per iteration** (eliminates overflow check opcodes).

### 3.3 Pre-increment

`++i` over `i++` — saves ~5 gas/iter by avoiding a temporary variable. Minor but free.

### 3.4 Avoid Storage Reads Inside Loops

The most impactful loop optimization. Cache all storage variables before the loop.

```solidity
// BAD: reads rewardRate from storage every iteration
for (uint256 i = 0; i < len; ) {
    rewards[i] = balances[i] * rewardRate;
    unchecked { ++i; }
}

// GOOD: cache once
uint256 _rewardRate = rewardRate;
for (uint256 i = 0; i < len; ) {
    rewards[i] = balances[i] * _rewardRate;
    unchecked { ++i; }
}
```

### 3.5 Batch Operations

Prefer batch functions over repeated individual calls — amortizes the 21000 gas base tx cost. Always enforce max iteration counts to prevent gas limit DoS.

---

## 4. Function-Level

### 4.1 Custom Errors vs Require Strings

```solidity
// BAD: stores string in bytecode
require(balance >= amount, "Insufficient balance");

// GOOD: 4-byte selector only
error InsufficientBalance();
if (balance < amount) revert InsufficientBalance();
```

**Savings**: ~200 gas/byte of error string eliminated from deployment. ~50+ gas on revert path.

### 4.2 Short-Circuit Conditions

Order conditions cheapest → most expensive. The EVM short-circuits `&&`.

```solidity
// Put cheap comparison first — if it fails, expensive SLOAD is skipped
require(msg.sender == owner && balances[msg.sender] >= amount);
```

### 4.3 External vs Public

For functions only called externally, `external` reads args from calldata directly. `public` may copy to memory. Modest savings (~200 gas for array params).

### 4.4 Payable Admin Functions

`payable` skips the CALLVALUE check (~24 gas). Safe on admin-only functions where accidental ETH sends aren't a concern.

---

## 5. Common Patterns

### 5.1 Bitmap Packing

A `mapping(uint256 => bool)` uses a full slot per boolean. A bitmap packs 256 booleans into one slot, and setting a bit in an already-nonzero word costs **5000** instead of **22100** gas.

Pattern: `mapping(uint256 => uint256)` where `wordIndex = id / 256` and `bitIndex = id % 256`. Used in Uniswap's Merkle Distributor and efficient airdrops.

### 5.2 Immutable and Constant

`constant` is inlined at compile time. `immutable` is embedded in bytecode at construction. Both eliminate SLOAD entirely — **2100 cold / 100 warm → 3 gas** per access.

### 5.3 Event Data

Unindexed params cost **8 gas/byte**. Indexed params cost a flat **375 gas** (up to 3 per event). Only index fields you'll filter by. Don't emit data already available on-chain.

### 5.4 Bit Shifting for Powers of Two

`x << 1` (SHL, 3 gas) vs `x * 2` (MUL, 5 gas). Relevant in math-heavy code (AMMs, interest calculations).

---

## 6. Quantifying with Forge

Always measure before and after. See [references/forge-gas-profiling.md](references/forge-gas-profiling.md) for the full workflow.

```bash
# Baseline
forge test --gas-report
forge snapshot --snap .gas-snapshot-before

# After optimizations
forge snapshot --diff .gas-snapshot-before
```

Use `forge inspect <Contract> storage-layout` to verify packing changes. Write targeted gas benchmark tests with `gasleft()` for precise per-operation measurement.

---

## 7. Analysis Process

1. **Baseline**: Run `forge test --gas-report` and `forge snapshot` if tests exist
2. **Storage layout**: Run `forge inspect` on each contract. Look for packing opportunities and gaps
3. **Pattern scan**: Work through sections 1-5 above for each contract file
4. **Estimate savings**: Per-call gas delta * call frequency = total impact
5. **Prioritize**: Focus on hot-path storage optimizations first. Skip < 10 gas savings on admin functions.

---

## 8. Output Format

```markdown
# Gas Optimization Report: [ContractName]

## Summary
| Metric | Value |
|--------|-------|
| Total findings | N |
| Estimated savings (hot path) | ~X gas per typical transaction |
| Severity breakdown | N high-impact, M medium, K low |

## Findings (ordered by impact)

### [G-01] Title
- **Severity**: High/Medium/Low Impact
- **Location**: `Contract.sol:L##-L##`
- **Savings**: ~X gas per call (frequency: hot path / admin / rare)
- **Before**: [code snippet]
- **After**: [code snippet]
- **Gas delta**: [breakdown of where savings come from]
```

---

## Rationalizations to Reject

- "The optimizer handles that" — It does NOT reorder storage variables, cache storage reads across statements, or convert memory to calldata.
- "It's only a few hundred gas" — At 30 gwei and $3k ETH, 5000 gas = $0.45. A DEX doing 10k swaps/day: $4,500/day.
- "Readability matters more" — True for 5-gas savings. Not for 5000-gas savings on hot paths.
- "We can optimize later" — Storage layout is fixed after deployment (non-upgradeable). Must decide before deploy.
- "This only matters on L1" — L2s still charge execution gas. Calldata optimization matters MORE on L2s.
