# The Philosophy of Generic but Precise Variant Analysis

This document covers the strategic thinking behind effective variant analysis in Solidity/EVM smart contract audits.

## Why Variants Exist

Vulnerabilities cluster because developers make consistent mistakes:

1. **Developer habits**: Same person writes similar code, makes similar errors across multiple contracts
2. **Copy-paste propagation**: Vault/pool/token boilerplate spreads bugs across the codebase
3. **ERC misuse patterns**: Complex ERC standards (ERC-4626, ERC-2535, ERC-1967) invite consistent misunderstandings
4. **Framework idioms**: OpenZeppelin/Solmate patterns create predictable vulnerability shapes when customized
5. **Incomplete fixes**: Original bug fixed in one contract, missed in others using the same pattern
6. **Inheritance hiding**: Bugs in base contracts silently propagate to all derived contracts

Understanding WHY variants exist helps predict WHERE to find them.

## Root Cause Analysis

Before searching, extract the essential vulnerability pattern:

### Ask These Questions

1. **What operation is dangerous?** (e.g., external `.call{}`, `delegatecall`, raw `transfer`, `selfdestruct`)
2. **What data makes it dangerous?** (e.g., user-controlled `amount`, attacker-chosen `token` address, manipulable oracle price)
3. **What's missing?** (e.g., reentrancy guard, return value check, access control modifier, slippage bound)
4. **What context enables it?** (e.g., storage state before update, callback during external call, flash-loaned liquidity)

### The Root Cause Statement

Formulate a clear statement:

> "This vulnerability exists because [UNTRUSTED DATA/STATE] reaches [DANGEROUS OPERATION] without [REQUIRED PROTECTION]."

Examples:
- "User-controlled `amount` reaches `token.transfer()` without checking the return value"
- "ETH is sent via `.call{value}` before storage state is updated, enabling reentrancy"
- "External `withdraw()` has no access control modifier, allowing anyone to drain funds"
- "Share price calculation uses division before multiplication, truncating to zero for small deposits"

This statement IS your search pattern.

## The Abstraction Ladder

Patterns exist at different abstraction levels. Start at Level 0 and climb.

### Level 0: Exact Match

Match the literal vulnerable code:

```solidity
// Original vulnerable code — ETH sent before state update
(bool success, ) = msg.sender.call{value: balances[msg.sender]}("");
require(success);
balances[msg.sender] = 0;
```

```bash
# Level 0 pattern
rg -n '\.call\{value: balances\[msg\.sender\]\}' contracts/vaults/ETHVault.sol
```

- **Matches**: 1 (the original)
- **False positives**: 0
- **Value**: Confirms the bug exists, baseline for generalization

### Level 1: Variable Abstraction

Replace variable/contract names with wildcards:

```yaml
# Level 1 Semgrep pattern — any .call{value} using a mapping lookup
pattern: |
  (bool $SUCCESS, ) = $RECIPIENT.call{value: $MAPPING[$KEY]}("");
  ...
  $MAPPING[$KEY] = 0;
```

- **Matches**: 3-5 (same reentrancy pattern, different variable names)
- **False positives**: Low
- **Value**: Find copy-paste reentrancy variants

### Level 2: Structural Abstraction

Generalize the structure:

```yaml
# Level 2 pattern — any external call followed by state update in same function
patterns:
  - pattern: |
      $ADDR.call{value: ...}(...);
      ...
      $STATE = ...;
  - pattern-inside: |
      function $FUNC(...) ... {
        ...
      }
```

- **Matches**: 10-30 (any external call before state update)
- **False positives**: Medium (some may have reentrancy guards)
- **Value**: Find structural reentrancy variants across contracts

### Level 3: Semantic Abstraction

Abstract to the security property:

```yaml
# Level 3 — Slither custom detector or Semgrep taint mode
# Detect: any path where an external call precedes a storage write
# without a nonReentrant modifier on the function
```

At this level, tools like Slither's built-in `reentrancy-eth`, `reentrancy-no-eth`, and `reentrancy-benign` detectors are more effective than hand-written patterns. Run:

```bash
slither . --detect reentrancy-eth,reentrancy-no-eth,reentrancy-events
```

- **Matches**: 50+ (any potential reentrancy across the entire protocol)
- **False positives**: High (many will have reentrancy guards or be safe by design)
- **Value**: Comprehensive coverage, requires manual triage

### Choosing Your Level

| Goal | Recommended Level |
|------|-------------------|
| Verify a specific fix | Level 0 |
| Find copy-paste bugs across contracts | Level 1 |
| Audit a contract family (all vaults, all pools) | Level 2 |
| Full protocol security assessment | Level 3 |

## The Generalization Process

### Rule: One Change at a Time

Never generalize multiple elements simultaneously:

```
BAD:  exact code -> fully abstract pattern
GOOD: exact code -> abstract var1 -> abstract var2 -> abstract operation
```

Each step:
1. Make ONE change
2. Run the pattern
3. Review ALL new matches
4. Decide: acceptable FP rate?
5. Continue or revert

### Decision Points

At each generalization step, ask:

**Should I abstract this variable/mapping name?**
- YES if: Different storage variables could have the same bug (e.g., `balances`, `deposits`, `stakes` are all user-balance mappings)
- NO if: The name indicates a specific semantic meaning you want to preserve (e.g., only `nonces` mapping is relevant)

**Should I abstract this literal value?**
- YES if: Any value would trigger the bug (e.g., any fee divisor causes precision loss)
- NO if: Only specific values are dangerous (e.g., only `10000` BPS basis, or specific slot numbers in proxy storage)

**Should I use `...` wildcards?**
- YES if: Argument position doesn't matter (e.g., any argument to `.call{}`)
- NO if: Only specific argument positions are sinks (e.g., first arg to `delegatecall` is the target)

**Should I use Slither detectors instead of manual patterns?**
- YES if: The vulnerability class maps to a known Slither detector (reentrancy, unchecked-transfer, etc.)
- NO if: The pattern is protocol-specific logic (custom accounting, domain-specific invariants)

## False Positive Management

### Acceptable FP Rates by Context

| Context | Acceptable FP Rate |
|---------|-------------------|
| Automated CI blocking | <5% |
| Developer warning | <20% |
| Security audit triage | <50% |
| Research/exploration | <80% |

### Common FP Sources and Filters

**Guarded functions**: Exclude functions with reentrancy guards
```yaml
pattern-not-inside: |
  function $F(...) ... nonReentrant ... {
    ...
  }
```

**Test/script code**: Exclude test and deployment directories
```bash
rg "pattern" --glob '!**/test/**' --glob '!**/script/**' --glob '!**/mock/**'
```

**Already using SafeERC20**: Exclude safe wrappers
```yaml
pattern-not: $TOKEN.safeTransfer(...)
pattern-not: $TOKEN.safeTransferFrom(...)
```

**View/pure functions**: Exclude non-state-changing functions (often FPs for access control checks)
```bash
rg "function\s+\w+.*external" contracts/ | rg -v 'view|pure|onlyOwner|onlyRole|nonReentrant'
```

**Interface declarations**: Exclude interface files that define signatures without implementations
```bash
rg "pattern" --glob '!**/interfaces/**' --glob '!**/I*.sol'
```

## Multi-Repository Campaign

For large-scale hunts across multiple protocols or monorepos: **Recon** (ripgrep to find hotspots) → **Deep Analysis** (Semgrep + Slither on hotspots) → **Refinement** (reduce FPs) → **Automation** (CI-ready Semgrep rules or custom Slither detectors).

## Tracking Your Hunt

Maintain a tracking document:

```markdown
## Variant Analysis: [Original Bug ID]

### Root Cause
[Statement of the vulnerability pattern]

### Patterns Tried
| Pattern | Level | Matches | True Pos | False Pos | Notes |
|---------|-------|---------|----------|-----------|-------|
| exact   | 0     | 1       | 1        | 0         | Baseline |
| ...     | ...   | ...     | ...      | ...       | ...   |

### Confirmed Variants
| Location | Severity | Status | Notes |
|----------|----------|--------|-------|
| file:line| High     | Fixed  | ...   |

### False Positive Patterns
- Pattern X: Always FP because [reason]
- Pattern Y: FP in [context] but TP in [context]
```

## Anti-Patterns to Avoid

### Starting Too Generic

**Wrong**: Jump straight to semantic analysis
**Right**: Start with exact match, generalize incrementally

### Generalizing Everything

**Wrong**: Abstract all elements at once
**Right**: Abstract one element, verify, repeat

### Ignoring False Positives

**Wrong**: "I'll triage later"
**Right**: Analyze FPs immediately, they guide pattern refinement

### Tool Loyalty

**Wrong**: "I only use Slither"
**Right**: Use ripgrep for recon, Semgrep for pattern iteration, Slither for deep analysis

### Pattern Hoarding

**Wrong**: Keep all patterns regardless of FP rate
**Right**: Delete patterns that don't provide value

## Expanding Vulnerability Classes

A single root cause can manifest in multiple ways. Before concluding your search, systematically expand to related vulnerability classes.

### The Expansion Checklist

For each root cause, ask:

1. **What other functions/modifiers have similar semantics?**
   - If bug involves missing `onlyOwner`, also check: `onlyAdmin`, `onlyGovernance`, `onlyKeeper`, `hasRole(...)`, inline `require(msg.sender == ...)` checks
   - If bug involves `balances` mapping, also check: `deposits`, `stakes`, `shares`, `claimable`, `rewards` — any user-balance accounting

2. **What other control flow errors could occur?**
   - Inverted conditions (`require(x)` vs `require(!x)`)
   - Wrong revert conditions (function reverts on valid input, succeeds on invalid)
   - Short-circuit evaluation in `require(a || b)` vs `require(a && b)`
   - Missing `else` branch in if/else chains

3. **What edge cases exist for the Solidity types involved?**
   - `uint256` zero values (division by zero, empty pool edge cases)
   - `address(0)` comparisons (uninitialized storage, burned tokens)
   - `type(uint256).max` overflow edge cases (even with Solidity 0.8+ checked math, `unchecked` blocks are dangerous)
   - Empty `bytes` / zero-length arrays
   - First-depositor / last-withdrawer scenarios

4. **What NatSpec/intent mismatches could exist?**
   - Function does opposite of its `@notice` or `@dev` comment
   - Parameter semantics inverted (BPS vs percentage, inclusive vs exclusive bound)
   - Return value meaning reversed (true = success vs true = failure)

### Semantic Analysis

Some bugs can only be found by comparing code behavior to documented intent:

**Pattern:** Function name or NatSpec suggests one behavior, code does another

```solidity
/// @notice Returns true if the user is NOT allowed to withdraw
/// @dev Used as a guard — if true, the withdrawal should revert
function isWithdrawalRestricted(address user) public view returns (bool) {
    // BUG: Returns true when user HAS permission (inverted logic)
    return hasRole(WITHDRAWER_ROLE, user);
}
```

**Detection strategy:**
1. Search for functions with "restrict", "deny", "block", "pause", "forbid" in names
2. Manually verify return value semantics match the name and NatSpec
3. Create Semgrep rules that flag suspicious patterns for manual review

### Zero-Value / Default-Value Bypasses

A common class of authorization bypass in Solidity:

```solidity
// If `tokenOwner[tokenId]` is address(0) (token not yet minted or burned)
// and msg.sender is address(0) (impossible in practice, but possible in
// internal calls or if compared against an uninitialized storage variable)
// then the check passes incorrectly
require(tokenOwner[tokenId] == approvedOperator[tokenId], "not approved");
// BUG: If both are address(0), the check passes — uninitialized state matches uninitialized state
```

More commonly, this manifests as:
```solidity
// If `vaultOwner` was never set (still address(0)), any check against it
// comparing to another uninitialized address will pass
require(msg.sender == vaultOwner, "not owner");
// BUG: If vaultOwner was never initialized (address(0)), this can never be satisfied
// by a real user — but it means NO ONE can call the function, which may be a DoS
```

**Detection strategy:**
1. Find all ownership/permission checks using `==` comparisons against storage variables
2. Trace whether those storage variables are guaranteed to be initialized
3. Check if `address(0)` can satisfy the condition or permanently lock the function

## Summary: The Expert Mindset

1. **Understand before searching**: Root cause analysis is non-negotiable
2. **Start specific**: Your first pattern should match exactly one thing
3. **Climb the ladder**: Generalize one step at a time
4. **Measure as you go**: Track matches and FP rates at each step
5. **Know when to stop**: High FP rate means you've gone too far
6. **Iterate ruthlessly**: Refine patterns based on what you learn
7. **Document everything**: Your tracking doc is as valuable as your patterns
8. **Expand vulnerability classes**: One root cause has many manifestations
9. **Check semantics**: Verify code matches NatSpec intent
10. **Test edge cases**: Zero values, `address(0)`, first-depositor, and boundary conditions reveal hidden bugs
