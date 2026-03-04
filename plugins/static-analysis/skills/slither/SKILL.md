---
name: slither
description: Runs Slither static analysis on Solidity projects via the CLI. Parses and interprets results, filters by severity/detector, and presents findings in a structured format. Use when you need automated static analysis of smart contracts, want to check for known vulnerability patterns, or need to run specific Slither detectors or printers.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Slither Static Analysis

Run Slither static analysis on Solidity contracts via the local CLI installation.

## When to Use

- Automated vulnerability scanning before or during manual review
- Running specific detectors against a contract (e.g. reentrancy, unchecked-calls)
- Using Slither printers to extract structural info (call-graph, inheritance, entry-points)
- Validating fixes by re-running analysis after changes

## When NOT to Use

- Slither is not installed (`which slither` returns nothing)
- The project doesn't compile (Slither needs successful compilation)
- You need deep business logic review (Slither finds patterns, not logic bugs)

## Prerequisites Check

Before running Slither, verify the environment:

```bash
which slither && slither --version
```

If not installed, inform the user:
> Slither is not installed. Install with: `pip install slither-analyzer`

Also verify the project compiles:
```bash
# For Foundry projects
forge build
# For Hardhat projects
npx hardhat compile
```

## Core Commands

### Full Analysis
```bash
slither . --json - 2>/dev/null
```
Runs all detectors. Use `2>/dev/null` to suppress compiler warnings and get clean JSON output.

### Specific Detectors
```bash
slither . --detect reentrancy-eth,reentrancy-no-eth,reentrancy-benign --json - 2>/dev/null
```

### Exclude Noisy Detectors
```bash
slither . --exclude naming-convention,solc-version,pragma --json - 2>/dev/null
```

### Single File
```bash
slither src/Vault.sol --json - 2>/dev/null
```

### With Specific Solc Version
```bash
slither . --solc-solcs-select 0.8.20 --json - 2>/dev/null
```

## Useful Printers

Printers extract structural information without finding bugs.

### Entry Points
```bash
slither . --print entry-points
```
Lists all externally callable state-changing functions.

### Call Graph
```bash
slither . --print call-graph
```
Generates a DOT call graph of the contracts.

### Inheritance Graph
```bash
slither . --print inheritance-graph
```

### Contract Summary
```bash
slither . --print contract-summary
```
Lists all functions with visibility, modifiers, and state mutability.

### Function Summary
```bash
slither . --print function-summary
```
Detailed per-function info including state variables read/written.

### Human Summary
```bash
slither . --print human-summary
```
High-level overview: lines of code, number of contracts, ercs detected.

### Variables Read/Written
```bash
slither . --print vars-and-auth
```
Shows which functions read/write which state variables with their access control.

## Detector Categories

### High Impact / High Confidence (always review)
- `reentrancy-eth` — Reentrancy with ETH transfer
- `arbitrary-send-erc20` — Arbitrary ERC20 transfer
- `arbitrary-send-eth` — Arbitrary ETH transfer
- `suicidal` — Unprotected selfdestruct
- `uninitialized-state` — Uninitialized state variables
- `controlled-delegatecall` — Delegatecall to user-controlled target

### High Impact / Medium Confidence
- `reentrancy-no-eth` — Reentrancy without ETH (state corruption)
- `unchecked-transfer` — Unchecked ERC20 transfer return value
- `unprotected-upgrade` — Unprotected upgradeable contract

### Medium Impact
- `divide-before-multiply` — Precision loss from division before multiplication
- `reentrancy-benign` — Reentrancy with no harmful effect (verify)
- `unused-return` — Unused return value of external call
- `locked-ether` — Contract that receives ETH but can't withdraw
- `tx-origin` — Use of tx.origin for authorization
- `unchecked-lowlevel` — Unchecked low-level call

### Informational (filter unless requested)
- `naming-convention` — Naming style issues
- `solc-version` — Compiler version warnings
- `pragma` — Floating pragma
- `dead-code` — Unreachable code
- `unused-state` — Unused state variables

## Parsing JSON Output

When using `--json -`, Slither outputs JSON to stdout. The structure:

```json
{
  "success": true,
  "results": {
    "detectors": [
      {
        "check": "reentrancy-eth",
        "impact": "High",
        "confidence": "Medium",
        "description": "...",
        "elements": [
          {
            "type": "function",
            "name": "withdraw",
            "source_mapping": {
              "filename_relative": "src/Vault.sol",
              "lines": [45, 46, 47, 48, 49]
            }
          }
        ]
      }
    ],
    "printers": []
  }
}
```

When presenting results:
1. Group findings by impact level (High → Medium → Low → Informational)
2. Deduplicate findings that reference the same code location
3. Include file path and line numbers for each finding
4. Note the confidence level alongside impact
5. Flag High-impact/High-confidence findings as requiring immediate review

## Interpreting Results

### True Positives vs False Positives
Slither has known false positive patterns. Help the user by noting:
- `reentrancy-benign` — Often a false positive; verify if the reentrant path can cause harm
- `naming-convention` — Style only, not a security issue
- `solc-version` — Informational unless a specific compiler bug applies
- `dead-code` — May be intentional (abstract contracts, future use)
- `assembly` — Flagged as informational; review for correctness, not presence

### When Slither Misses Things
Slither cannot detect:
- Business logic flaws
- Cross-contract reentrancy (limited)
- Oracle manipulation
- Economic attacks (flash loans, sandwich)
- Incorrect math that is syntactically valid
- Access control issues beyond modifier presence

Always complement Slither with manual review.

## Output Format

Present Slither results as:

```markdown
## Slither Analysis Results

**Target**: [project path]
**Slither Version**: [version]
**Solc Version**: [version]
**Detectors Run**: [all / specific list]

### Critical Findings (High Impact / High Confidence)
| # | Detector | Location | Description |
|---|----------|----------|-------------|
| 1 | `reentrancy-eth` | `Vault.sol:L45-49` | [summary] |

### Review Required (High Impact / Medium Confidence)
| # | Detector | Location | Description |
|---|----------|----------|-------------|

### Warnings (Medium Impact)
| # | Detector | Location | Description |
|---|----------|----------|-------------|

### Informational
[count] informational findings suppressed. Run with `--exclude` removed to see all.

### Summary
- **High**: X findings
- **Medium**: X findings
- **Low**: X findings
- **Informational**: X findings (suppressed)
```

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `slither: command not found` | `pip install slither-analyzer` |
| Compilation fails | Run `forge build` or `npx hardhat compile` first; fix errors |
| Wrong solc version | Use `--solc-solcs-select <version>` or install via `solc-select` |
| Timeout on large project | Use `--filter-paths "test\|script\|mock"` to exclude non-core files |
| Too many results | Use `--exclude` or `--detect` to focus on specific detectors |
| Import resolution fails | Check `remappings.txt` or `foundry.toml` remappings |
