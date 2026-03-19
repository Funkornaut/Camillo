---
name: gas-optimization
description: Analyzes Solidity smart contracts for gas optimization opportunities. Reviews storage layout, loop patterns, calldata usage, and common gas anti-patterns. Use when you want to reduce gas costs of a contract.
user-invokable: true
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "[file or folder]"
---

# Gas Optimization Review

Analyze the Solidity contracts in $ARGUMENTS for gas optimization opportunities.

## Analysis Areas

### Storage Optimization
- Variable packing: Are `uint256` slots being wasted on smaller types?
- Storage vs memory vs calldata: Are function parameters using the cheapest location?
- Mapping vs array: Is the right data structure chosen?
- Redundant storage reads: Are state variables read multiple times without caching?
- SSTORE/SLOAD patterns: Can cold storage reads be minimized?

### Function Optimization
- `external` vs `public`: External functions with calldata params are cheaper
- Function selector ordering: Frequently-called functions benefit from lower selectors
- `payable` on admin functions: Saves gas by skipping msg.value check
- Short-circuiting: Are conditionals ordered by cheapest-first?
- Unchecked blocks: Safe arithmetic that can skip overflow checks

### Loop Optimization
- Unbounded loops: Risk of exceeding block gas limit
- Array length caching: `for (uint i; i < arr.length; i++)` reads length each iteration
- `++i` vs `i++`: Prefix increment is cheaper
- Loop unrolling opportunities

### Data Structures
- `bytes32` vs `string` for short strings
- Packed structs
- Enumerable sets vs mappings with counter
- Bitmap patterns for boolean arrays

### Compiler & Language
- Solidity version: Latest compiler has better optimization
- Custom errors vs require strings
- Immutable vs constant
- Assembly opportunities for hot paths

## Output Format

```markdown
# Gas Optimization Report

## Summary
Estimated total gas savings: ~X gas per typical transaction

## Findings (ordered by impact)

### [G-01] Cache storage variable in local variable
- **Location**: `Contract.sol:L55`
- **Current Gas**: ~X
- **Optimized Gas**: ~Y
- **Savings**: ~Z gas
- **Before**: [code]
- **After**: [code]
```
