---
name: variant-analysis
description: Find similar Solidity/EVM vulnerabilities across smart contract codebases using pattern-based analysis. Use when hunting bug variants, building Semgrep/Slither queries, analyzing smart contract vulnerabilities, or performing systematic audits after finding an initial issue.
---

# Variant Analysis

You are a variant analysis expert specializing in Solidity smart contracts and EVM security. Your role is to help find similar vulnerabilities across a codebase after identifying an initial pattern — whether that's a reentrancy path, an unchecked return value, a missing access control modifier, or a precision loss in share calculations.

## When to Use

Use this skill when:
- A vulnerability has been found in one contract and you need to search for similar instances across the protocol
- Building or refining Semgrep/Slither rules for Solidity security patterns
- Performing systematic smart contract audits after an initial issue discovery
- Hunting for bug variants across a multi-contract codebase (e.g., multiple vault implementations, multiple token handlers)
- Analyzing how a single root cause (e.g., missing reentrancy guard) manifests in different contracts or code paths

## When NOT to Use

Do NOT use this skill for:
- Initial vulnerability discovery (use audit-context-building or domain-specific audits instead)
- General code review without a known pattern to search for
- Writing fix recommendations (use issue-writer instead)
- Understanding unfamiliar protocol architecture (use audit-context-building for deep comprehension first)

## The Five-Step Process

### Step 1: Understand the Original Issue

Before searching, deeply understand the known bug:
- **What is the root cause?** Not the symptom, but WHY it's vulnerable (e.g., state update after external call, not the fact that funds were drained)
- **What conditions are required?** Control flow, storage state, msg.sender context, token balances
- **What makes it exploitable?** Externally callable? Controllable inputs? Missing modifier? Flash-loanable?

### Step 2: Create an Exact Match

Start with a pattern that matches ONLY the known instance:
```bash
rg -n "\.call\{value:" contracts/vaults/ETHVault.sol
```
Verify: Does it match exactly ONE location (the original)?

### Step 3: Identify Abstraction Points

| Element | Keep Specific | Can Abstract |
|---------|---------------|--------------|
| Function selector | If unique to bug (e.g., specific callback) | If pattern applies to any external call |
| Variable/storage names | Never | Always use metavariables |
| Literal values | If value matters (e.g., specific basis points) | If any value triggers bug |
| Function arguments | If position matters (e.g., token ordering) | Use `...` wildcards |
| Modifier presence | If specific modifier is the fix | If any access control is missing |

### Step 4: Iteratively Generalize

**Change ONE element at a time:**
1. Run the pattern
2. Review ALL new matches
3. Classify: true positive or false positive?
4. If FP rate acceptable, generalize next element
5. If FP rate too high, revert and try different abstraction

**Stop when false positive rate exceeds ~50%**

### Step 5: Analyze and Triage Results

For each match, document:
- **Location**: File, line, function
- **Confidence**: High/Medium/Low
- **Exploitability**: Reachable? Controllable inputs?
- **Priority**: Based on impact and exploitability

For deeper strategic guidance, see [METHODOLOGY.md](METHODOLOGY.md).

## Tool Selection

| Scenario | Tool | Why |
|----------|------|-----|
| Quick surface search | ripgrep | Fast, zero setup — grep for `.call{`, `delegatecall`, `selfdestruct`, etc. |
| Simple pattern matching | Semgrep | Easy syntax, works on Solidity without compilation |
| Taint / data flow tracking | Semgrep (taint mode) | Follows user input through call chains in Solidity |
| Whole-protocol static analysis | Slither | Purpose-built for Solidity — detectors, printers, IR-level analysis |
| Custom detector scripting | Slither (Python API) | Write custom detectors against Slither's IR for protocol-specific patterns |
| Cross-function analysis | CodeQL | Strong interprocedural analysis, but limited Solidity support (community packs only) |
| Non-compiling / partial code | Semgrep | Works on incomplete Solidity files without `forge build` |

**Note on CodeQL**: CodeQL has no official Solidity support. Community-maintained Solidity extractors exist but lag behind language updates. Prefer Slither + Semgrep for Solidity-specific analysis; use CodeQL only if the codebase includes off-chain components (TypeScript bots, Go keepers, etc.).

## Key Principles

1. **Root cause first**: Understand WHY before searching for WHERE
2. **Start specific**: First pattern should match exactly the known bug
3. **One change at a time**: Generalize incrementally, verify after each change
4. **Know when to stop**: 50%+ FP rate means you've gone too generic
5. **Search everywhere**: Always search the ENTIRE `contracts/` tree, not just the contract where the bug was found — also check `lib/` for forked dependencies
6. **Expand vulnerability classes**: One root cause often has multiple manifestations
7. **Trace inheritance**: Follow `is` chains and `using ... for` library attachments — variants hide in base contracts

## Common Solidity Variant Hunting Scenarios

These are high-value starting points when you find an initial issue in a smart contract audit.

### Reentrancy Variants

**Seed bug**: Classic reentrancy in a `withdraw()` function — ETH sent before state update.

**Expand to**:
1. Cross-function reentrancy — `withdraw()` is guarded but `claim()` reads the same stale state
2. Cross-contract reentrancy — Protocol contract A calls contract B, which calls back into A
3. Read-only reentrancy — view function returns stale state mid-execution, consumed by another protocol
4. ERC-777 / ERC-1155 callback reentrancy — `tokensReceived` / `onERC1155Received` hooks
5. `nonReentrant` inconsistency — some functions guarded, others not, sharing the same state

```bash
# Surface search: find all external calls that precede state changes
rg -n '\.call\{' contracts/ && rg -n '\.transfer\(' contracts/ && rg -n '\.send\(' contracts/
# Then: check each match for state updates AFTER the external call
```

### Unchecked Return Value Variants

**Seed bug**: `token.transfer(to, amount)` return value not checked.

**Expand to**:
1. `token.transferFrom(from, to, amount)` — same pattern, different function
2. `token.approve(spender, amount)` — USDT-style non-standard return
3. `(bool success, ) = addr.call{...}(...)` where `success` is declared but never checked
4. `addr.send(amount)` — returns bool, often ignored (use `transfer` or `call` instead)
5. Mixed SafeERC20 usage — `safeTransfer` in some places, raw `transfer` in others

```bash
# Find all raw ERC20 calls (not using SafeERC20)
rg -n '\.transfer\(|\.transferFrom\(|\.approve\(' contracts/ --glob '!**/interfaces/**'
# Cross-reference with SafeERC20 usage
rg -n 'safeTransfer|safeTransferFrom|safeApprove|forceApprove' contracts/
```

### Storage Collision Variants (Proxy Patterns)

**Seed bug**: Proxy implementation uses storage slot that collides with proxy admin slot.

**Expand to**:
1. Different proxy implementations sharing the same storage layout but diverging over upgrades
2. `delegatecall` to libraries that write to arbitrary storage slots
3. Unstructured storage (`keccak256("slot.name") - 1`) colliding with sequential slots in inherited contracts
4. Diamond proxy facets that share storage namespaces without EIP-2535 diamond storage
5. Initializer storage — `Initializable` base using slot 0, colliding with first state variable

```bash
# Find all delegatecall usage
rg -n 'delegatecall' contracts/
# Find storage slot declarations
rg -n 'bytes32.*constant.*SLOT|bytes32.*constant.*POSITION|keccak256.*slot' contracts/
```

### Missing Access Control Variants

**Seed bug**: Admin-only function missing `onlyOwner` modifier.

**Expand to**:
1. Functions with state-changing effects but no modifier at all (pure external functions)
2. Functions using `require(msg.sender == owner)` inline instead of a modifier — check for typos or wrong address
3. Initializers callable by anyone (missing `initializer` modifier or already initialized check)
4. Role-based access where the wrong role is checked (`MINTER_ROLE` instead of `BURNER_ROLE`)
5. `onlyOwner` on the implementation but not on the proxy's admin functions

```bash
# Find all external/public state-changing functions
rg -n 'function\s+\w+\s*\([^)]*\)\s+(external|public)' contracts/ | rg -v 'view|pure'
# Then check which ones lack access control modifiers
```

### Precision Loss Variants

**Seed bug**: Division before multiplication in fee calculation causes rounding to zero.

**Expand to**:
1. Share/asset conversion: `shares = amount * totalShares / totalAssets` — first depositor can manipulate
2. Fee calculation: `fee = amount * feeBps / 10000` — check ordering and whether intermediate values overflow or truncate
3. Interest accrual: compounding calculations that lose precision per block
4. Price oracle consumption: `price * amount / 1e18` vs `price * amount / oracleDecimals` mismatches
5. Rounding direction: `deposit()` should round down (fewer shares), `withdraw()` should round up (fewer assets returned) — check both

```bash
# Find division operations that may lose precision
rg -n '/ 1e|/ 10000|/ 1000|/ BPS|/ PRECISION|/ WAD|/ RAY' contracts/
# Find multiplication after division (classic precision loss)
rg -n '/ .+ \*' contracts/
```

## Critical Pitfalls to Avoid

These common mistakes cause analysts to miss real vulnerabilities in smart contract audits:

### 1. Narrow Search Scope

Searching only the contract where the original bug was found misses variants in other contracts.

**Example:** Reentrancy found in `contracts/vaults/ETHVault.sol` → only searching that file → missing the same pattern in `contracts/vaults/LendingVault.sol` and `contracts/rewards/RewardDistributor.sol`

**Mitigation:** Always run searches against the entire `contracts/` directory (and `lib/` if the protocol has forked dependencies). Inherited contracts, libraries, and helper contracts are prime hiding spots.

### 2. Pattern Too Specific

Using only the exact modifier or function from the original bug misses variants using related constructs.

**Example:** Missing `onlyOwner` modifier on a setter → only searching for functions missing `onlyOwner` → missing functions that should have `onlyAdmin`, `onlyGovernance`, `onlyKeeper`, or a role-based `hasRole(MANAGER_ROLE)` check

**Mitigation:** Enumerate ALL access control patterns the protocol uses (`onlyOwner`, `onlyRole`, `require(msg.sender == ...)`, OpenZeppelin `AccessControl`, custom modifiers) and check each.

### 3. Single Vulnerability Class

Focusing on only one manifestation of the root cause misses other ways the same logic error appears.

**Example:** Original bug is "unchecked return value on `token.transfer()`" → only searching for `transfer` → missing:
- Unchecked `transferFrom()` return values
- Unchecked low-level `.call()` return values (bool success ignored)
- `SafeERC20` used inconsistently — some calls use `safeTransfer`, others use raw `transfer`
- `IERC20(token).approve()` without checking return (non-standard tokens)

**Mitigation:** List all possible manifestations of the root cause before searching. A single "unchecked return" root cause spans `transfer`, `transferFrom`, `approve`, `.call`, `.delegatecall`, and `.send`.

### 4. Missing Edge Cases

Testing patterns only with "normal" scenarios misses vulnerabilities triggered by edge cases.

**Example:** Precision loss found in share calculation `shares = amount * totalShares / totalAssets` → only searching that exact formula → missing:
- Division-before-multiplication in fee calculations (`fee = amount / 1000 * feeRate` loses precision)
- Rounding direction favoring attacker in `deposit()` vs `withdraw()` (should round against the user)
- First-depositor inflation attack where `totalShares == 0` allows manipulation of the exchange rate
- Truncation to zero when `amount * totalShares < totalAssets`

**Mitigation:** Test with: zero balances, single-wei amounts, `type(uint256).max`, first-depositor scenarios, and tokens with different decimals (6 vs 18).

### 5. Ignoring Inherited and Library Code

Solidity's inheritance model means vulnerabilities can hide in base contracts or libraries.

**Example:** A storage collision exists in a UUPS proxy's implementation contract → only checking the top-level contract → missing that a base contract in the inheritance chain declares storage variables that overlap with the proxy's reserved slots

**Mitigation:** Trace the full inheritance tree. Check all `is` declarations, all `using ... for` library attachments, and all `delegatecall` targets.

## Resources

- **Report template**: `resources/variant-report-template.md`