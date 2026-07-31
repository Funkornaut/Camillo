# Entry-Point Extraction (Solidity) — Reference

Mechanical method for Pass 4 of the threat model (attack surface): identify all **state-changing** externally reachable
functions and classify them by who can call them. This is a reference for the `threat-modeling` skill, not a standalone
skill — the threat model consumes its output as the attack-surface map.

Focus strictly on functions that can modify state; `view`/`pure` are excluded (no state change → not attack surface).

## Scope: State-Changing Functions Only

This skill focuses exclusively on functions that can modify state.

**Excluded:** `view` and `pure` functions.

**Why exclude read-only functions?** They cannot directly cause loss of funds or state corruption. While they may leak
information, the primary audit focus is on functions that can change state.

## Entry Point Identification

### Include: State-Changing Functions

```solidity
function name() external { }           // State-changing entry point
function name() external payable { }   // State-changing, receives ETH
function name() public { }             // State-changing entry point
```

### Exclude: Read-Only Functions

```solidity
function name() external view { }      // EXCLUDE - cannot modify state
function name() external pure { }      // EXCLUDE - no state access
function name() public view { }        // EXCLUDE - cannot modify state
```

### Visibility and Mutability Matrix

| Visibility | Mutability | Include? | Notes                        |
| ---------- | ---------- | -------- | ---------------------------- |
| `external` | (none)     | **Yes**  | State-changing entry point   |
| `external` | `payable`  | **Yes**  | State-changing, receives ETH |
| `external` | `view`     | No       | Read-only, exclude           |
| `external` | `pure`     | No       | No state access, exclude     |
| `public`   | (none)     | **Yes**  | State-changing entry point   |
| `public`   | `payable`  | **Yes**  | State-changing, receives ETH |
| `public`   | `view`     | No       | Read-only, exclude           |
| `public`   | `pure`     | No       | No state access, exclude     |
| `internal` | any        | No       | Not externally callable      |
| `private`  | any        | No       | Not externally callable      |

### Special Entry Points

- `receive() external payable` — Receives plain ETH transfers
- `fallback() external` — Catches unmatched function calls
- `constructor()` — One-time initialization (not recurring entry point, but note it)

## Workflow

1. **Locate Contracts** - Find all `.sol` files (apply directory filter if specified)
2. **Use Slither (if available)** - Check for Slither and use it as a first pass
3. **Extract Entry Points** - Parse each file for externally callable, state-changing functions
4. **Classify Access** - Categorize each function by access level
5. **Generate Report** - Output structured markdown report

## Slither Integration

Before manual analysis, try Slither:

### 1. Check if Slither is Available

```bash
which slither
```

### 2. If Detected, Run Entry Points Printer

```bash
slither . --print entry-points
```

This outputs a table of all state-changing entry points with contract name, function name, visibility, and modifiers.

### 3. Use Slither Output as Foundation

- Parse the Slither output table to populate your analysis
- Cross-reference with manual inspection for access control classification
- Slither may miss some patterns (callbacks, dynamic access control) — supplement with manual review
- If Slither fails (compilation errors, unsupported features), fall back to manual analysis

## Access Control Patterns

### OpenZeppelin Patterns

```solidity
// Ownable
modifier onlyOwner() { require(msg.sender == owner); }

// AccessControl
modifier onlyRole(bytes32 role) { require(hasRole(role, msg.sender)); }

// Common role constants
bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
```

### Common Modifier Names to Role Classification

| Modifier Pattern                 | Classification  |
| -------------------------------- | --------------- |
| `onlyOwner`                      | Admin/Owner     |
| `onlyAdmin`                      | Admin           |
| `onlyRole(ADMIN_ROLE)`           | Admin           |
| `onlyRole(GOVERNANCE_ROLE)`      | Governance      |
| `onlyGovernance`                 | Governance      |
| `onlyGuardian`                   | Guardian        |
| `onlyPauser`, `whenNotPaused`    | Guardian/Pauser |
| `onlyMinter`                     | Minter          |
| `onlyOperator`                   | Operator        |
| `onlyKeeper`                     | Keeper          |
| `onlyRelayer`                    | Relayer         |
| `onlyStrategy`, `onlyStrategist` | Strategist      |
| `onlyVault`                      | Contract-Only   |

### Inline Access Control (Flag for Review)

```solidity
require(msg.sender == someAddress, "...");      // Check who someAddress is
require(authorized[msg.sender], "...");         // Dynamic authorization
require(whitelist[msg.sender], "...");          // Whitelist pattern
if (msg.sender != admin) revert();              // Inline admin check
```

## Access Classification

Classify each state-changing entry point into one of these categories:

### 1. Public (Unrestricted)

Functions callable by anyone without restrictions.

### 2. Role-Restricted

Functions limited to specific roles. Common patterns to detect:

- Explicit role names: `admin`, `owner`, `governance`, `guardian`, `operator`, `manager`, `minter`, `pauser`, `keeper`,
  `relayer`, `lender`, `borrower`
- Role-checking patterns: `onlyRole`, `hasRole`, `require(msg.sender == X)`
- When role is ambiguous, flag as **"Restricted (review required)"** with the restriction pattern noted

### 3. Contract-Only (Internal Integration Points)

Functions callable only by other contracts, not by EOAs. Indicators:

- Callbacks: `onERC721Received`, `uniswapV3SwapCallback`, `flashLoanCallback`
- Interface implementations with contract-caller checks
- Functions that revert if `tx.origin == msg.sender`
- Cross-contract hooks

### Callback Functions to Detect

```solidity
// ERC token callbacks
function onERC721Received(...) external returns (bytes4)
function onERC1155Received(...) external returns (bytes4)
function onERC1155BatchReceived(...) external returns (bytes4)

// DeFi callbacks
function uniswapV3SwapCallback(...) external
function uniswapV3MintCallback(...) external
function pancakeV3SwapCallback(...) external
function algebraSwapCallback(...) external

// Flash loan callbacks
function onFlashLoan(...) external returns (bytes32)
function executeOperation(...) external returns (bool)  // Aave
function receiveFlashLoan(...) external                 // Balancer
```

### Contract-Caller Checks

```solidity
require(msg.sender == address(pool), "...");    // Specific contract
require(msg.sender != tx.origin, "...");        // Must be contract
require(tx.origin != msg.sender);               // No EOA calls
```

## Extraction Strategy

1. Parse all `.sol` files
2. For each contract/interface/abstract:
   - Extract `external` and `public` functions
   - **Skip** functions with `view` or `pure` modifiers
   - Record function signature: `name(paramTypes)`
   - Record line number
   - Extract all modifiers applied
3. Classify by modifiers:
   - No access modifiers → Public (Unrestricted)
   - Known role modifier → Appropriate role category
   - Inline `require(msg.sender...)` → Review Required
   - Callback pattern → Contract-Only

## Inheritance Considerations

- Check parent contracts for modifier definitions
- A function may inherit access control from overridden function
- Abstract contracts may define modifiers used by children
- Interfaces define signatures but not access control

## Common Gotchas

1. **Initializers**: `initialize()` often has `initializer` modifier but may be unrestricted on first call
2. **Proxies**: Implementation contracts may have different access patterns than proxies
3. **Upgrades**: `upgradeTo()`, `upgradeToAndCall()` are high-privilege
4. **Multicall**: `multicall(bytes[])` allows batching — check what it can call
5. **Permit**: `permit()` functions enable gasless approvals — check EIP-2612 compliance

## Output Format

Generate a markdown report with this structure:

```markdown
# Entry Point Analysis: [Project Name]

**Analyzed**: [timestamp] **Scope**: [directories analyzed or "full codebase"] **Focus**: State-changing functions only
(view/pure excluded)

## Summary

| Category                     | Count |
| ---------------------------- | ----- |
| Public (Unrestricted)        | X     |
| Role-Restricted              | X     |
| Restricted (Review Required) | X     |
| Contract-Only                | X     |
| **Total**                    | **X** |

---

## Public Entry Points (Unrestricted)

State-changing functions callable by anyone — prioritize for attack surface analysis.

| Function               | File                   | Notes                  |
| ---------------------- | ---------------------- | ---------------------- |
| `functionName(params)` | `path/to/file.sol:L42` | Brief note if relevant |

---

## Role-Restricted Entry Points

### Admin / Owner

| Function          | File             | Restriction |
| ----------------- | ---------------- | ----------- |
| `setFee(uint256)` | `Config.sol:L15` | `onlyOwner` |

### Governance

| Function | File | Restriction |
| -------- | ---- | ----------- |

### Guardian / Pauser

| Function | File | Restriction |
| -------- | ---- | ----------- |

### Other Roles

| Function | File | Restriction | Role |
| -------- | ---- | ----------- | ---- |

---

## Restricted (Review Required)

Functions with access control patterns that need manual verification.

| Function         | File               | Pattern                        | Why Review         |
| ---------------- | ------------------ | ------------------------------ | ------------------ |
| `execute(bytes)` | `Executor.sol:L88` | `require(trusted[msg.sender])` | Dynamic trust list |

---

## Contract-Only (Internal Integration Points)

Functions only callable by other contracts — useful for understanding trust boundaries.

| Function           | File             | Expected Caller     |
| ------------------ | ---------------- | ------------------- |
| `onFlashLoan(...)` | `Vault.sol:L200` | Flash loan provider |

---

## Files Analyzed

- `path/to/file1.sol` (X state-changing entry points)
- `path/to/file2.sol` (X state-changing entry points)
```

## Filtering

When user specifies a directory filter:

- Only analyze files within that path
- Note the filter in the report header
- Example: "Analyze only `src/core/`" → scope = `src/core/`

## Common Role Patterns by Protocol Type

| Protocol Type | Common Roles                                    |
| ------------- | ----------------------------------------------- |
| DEX           | `owner`, `feeManager`, `pairCreator`            |
| Lending       | `admin`, `guardian`, `liquidator`, `oracle`     |
| Governance    | `proposer`, `executor`, `canceller`, `timelock` |
| NFT           | `minter`, `admin`, `royaltyReceiver`            |
| Bridge        | `relayer`, `guardian`, `validator`, `operator`  |
| Vault/Yield   | `strategist`, `keeper`, `harvester`, `manager`  |

## Rationalizations to Reject

When analyzing entry points, reject these shortcuts:

- "This function looks standard" → Still classify it; standard functions can have non-standard access control
- "The modifier name is clear" → Verify the modifier's actual implementation
- "This is obviously admin-only" → Trace the actual restriction; "obvious" assumptions miss subtle bypasses
- "I'll skip the callbacks" → Callbacks define trust boundaries; always include them
- "It doesn't modify much state" → Any state change can be exploited; include all non-view functions

## Error Handling

If a file cannot be parsed:

1. Note it in the report under "Analysis Warnings"
2. Continue with remaining files
3. Suggest manual review for unparsable files
