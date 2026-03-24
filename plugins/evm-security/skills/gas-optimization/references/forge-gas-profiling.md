# Forge Gas Profiling Reference

How to measure, compare, and benchmark gas consumption using Foundry's forge toolchain.

---

## 1. Gas Report (`forge test --gas-report`)

Generates per-function gas statistics from your test suite.

### Usage

```bash
# Full gas report for all tests
forge test --gas-report

# Gas report for specific test file
forge test --match-path test/Vault.t.sol --gas-report

# Gas report for specific test function
forge test --match-test testDeposit --gas-report

# Combine with verbosity for debugging
forge test --gas-report -vvv
```

### Reading the Output

```
| src/Vault.sol:Vault contract |                 |        |        |        |         |
|------------------------------|-----------------|--------|--------|--------|---------|
| Deployment Cost              | Deployment Size |        |        |        |         |
| 1203456                      | 6123            |        |        |        |         |
| Function Name                | min             | avg    | median | max    | # calls |
| deposit                      | 45234           | 52341  | 52341  | 59448  | 2       |
| withdraw                     | 38912           | 41023  | 41023  | 43134  | 2       |
| getBalance                   | 2534            | 2534   | 2534   | 2534   | 1       |
```

**Column interpretation:**

| Column | Meaning | What to look for |
|--------|---------|-----------------|
| **min** | Cheapest execution observed | Usually warm storage (repeated calls in same test) |
| **max** | Most expensive execution observed | Usually cold storage (first call in a test) |
| **avg** | Arithmetic mean of all calls | Most useful for comparing optimizations |
| **median** | Middle value | More robust than avg when outliers exist |
| **# calls** | How many times the function was called across all tests | Low call count = less reliable statistics |

**Key insight**: A large spread between `min` and `max` indicates storage cold/warm effects or different code paths being taken. Investigate both.

### Configuring Gas Report Scope

In `foundry.toml`:

```toml
[profile.default]
# Only report gas for specific contracts
gas_reports = ["Vault", "Router", "Pool"]

# Or exclude specific contracts
gas_reports_ignore = ["Test", "Mock", "Setup"]
```

---

## 2. Gas Snapshots (`forge snapshot`)

Creates a persistent record of gas consumption per test function. The primary tool for before/after comparison.

### Workflow

```bash
# Step 1: Create baseline snapshot
forge snapshot --snap .gas-snapshot-before

# Step 2: Make your optimizations to the source code

# Step 3: Compare current gas against baseline
forge snapshot --diff .gas-snapshot-before
```

### Reading Snapshot Diff Output

```
testDeposit() (gas: -1204 (-2.31%))
testWithdraw() (gas: -3891 (-8.44%))
testGetBalance() (gas: 0 (0.00%))
testBatchTransfer() (gas: -12450 (-15.20%))
testAdminSetFee() (gas: +12 (+0.01%))
```

- **Negative values** = gas saved (optimization worked)
- **Positive values** = gas increased (regression — investigate)
- **Percentages** give relative impact context

### Snapshot File Format

The `.gas-snapshot` file is a simple text format:

```
VaultTest:testDeposit() (gas: 52341)
VaultTest:testWithdraw() (gas: 41023)
VaultTest:testBatchTransfer() (gas: 81934)
```

This file can be committed to version control to track gas regressions over time.

### Snapshot Options

```bash
# Create snapshot with specific name
forge snapshot --snap .gas-snapshot-v2

# Only snapshot matching tests
forge snapshot --match-test "testDeposit|testWithdraw"

# Check that gas has not increased (CI gate)
forge snapshot --check .gas-snapshot-before
# Exit code 1 if any test gas increased — useful in CI pipelines
```

---

## 3. Writing Gas Benchmark Tests

Well-structured benchmark tests give precise, repeatable gas measurements.

### Basic Benchmark Pattern

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/Vault.sol";

contract VaultGasBenchmark is Test {
    Vault vault;
    address alice = makeAddr("alice");

    function setUp() public {
        vault = new Vault();
        // Pre-warm storage if you want to measure warm-path gas
        deal(alice, 100 ether);
        vm.prank(alice);
        vault.deposit{value: 1 ether}();
    }

    // Benchmark: first deposit (cold storage)
    function test_gas_firstDeposit() public {
        address bob = makeAddr("bob");
        deal(bob, 10 ether);
        vm.prank(bob);
        vault.deposit{value: 1 ether}();
    }

    // Benchmark: subsequent deposit (warm storage)
    function test_gas_secondDeposit() public {
        vm.prank(alice);
        vault.deposit{value: 1 ether}();
    }

    // Benchmark: withdrawal
    function test_gas_withdraw() public {
        vm.prank(alice);
        vault.withdraw(0.5 ether);
    }
}
```

**Key principles:**

1. **Isolate what you're measuring** — setUp() should prepare state so the test function only executes the code path you care about.
2. **Separate cold and warm paths** — A first-ever deposit (cold storage) costs far more than a subsequent one. Benchmark both.
3. **Name tests descriptively** — `test_gas_depositCold` vs `test_gas_depositWarm` makes snapshot diffs readable.
4. **Avoid `vm.prank` and other cheatcodes inside the measured section** when possible — they add overhead. Use setUp() for setup.

### Inline Gas Measurement

For fine-grained measurement within a test:

```solidity
function test_gas_loopOptimization() public {
    uint256[] memory data = new uint256[](100);
    for (uint256 i; i < 100; i++) data[i] = i;

    uint256 gasBefore = gasleft();
    vault.processData(data);
    uint256 gasUsed = gasBefore - gasleft();

    emit log_named_uint("processData gas", gasUsed);

    // Optional: assert gas is below threshold
    assertLt(gasUsed, 50000, "processData gas regression");
}
```

**Note**: `gasleft()` includes the gas cost of the `gasleft()` call itself (~2 gas) and the CALL overhead to the target contract. For differential comparison (before vs after optimization) this is fine since the overhead is constant.

### Benchmark with Varying Input Sizes

```solidity
function test_gas_batchTransfer_10() public {
    _benchBatchTransfer(10);
}

function test_gas_batchTransfer_50() public {
    _benchBatchTransfer(50);
}

function test_gas_batchTransfer_100() public {
    _benchBatchTransfer(100);
}

function _benchBatchTransfer(uint256 count) internal {
    address[] memory recipients = new address[](count);
    uint256[] memory amounts = new uint256[](count);
    for (uint256 i; i < count; i++) {
        recipients[i] = address(uint160(i + 1));
        amounts[i] = 1 ether;
    }
    vault.batchTransfer(recipients, amounts);
}
```

This produces snapshot entries like:

```
test_gas_batchTransfer_10() (gas: 82341)
test_gas_batchTransfer_50() (gas: 345123)
test_gas_batchTransfer_100() (gas: 678456)
```

You can then calculate marginal gas cost per element: `(678456 - 82341) / 90 = ~6623 gas per additional transfer`.

---

## 4. Storage Layout Inspection

```bash
# View full storage layout with slot assignments
forge inspect Vault storage-layout --pretty

# Output:
# | Name         | Type                          | Slot | Offset | Bytes |
# |--------------|-------------------------------|------|--------|-------|
# | owner        | address                       | 0    | 0      | 20    |
# | lastUpdate   | uint64                        | 0    | 20     | 8     |
# | totalSupply  | uint256                       | 1    | 0      | 32    |
# | balances     | mapping(address => uint256)   | 2    | 0      | 32    |
```

**What to check:**
- Are small types packed together in the same slot (same Slot number, different Offset)?
- Are there gaps (e.g., slot 0 has 20 bytes used, slot 1 starts a new uint256 — that's 12 bytes wasted in slot 0)
- Inherited contract variables — check that parent contract storage doesn't create unexpected gaps

```bash
# View function selectors (for selector ordering optimization)
forge inspect Vault methodIdentifiers

# Output:
# {
#   "deposit()": "d0e30db0",
#   "withdraw(uint256)": "2e1a7d4d",
#   "getBalance(address)": "f8b2cb4f"
# }
```

Lower hex selector values are matched first in the dispatch table. If `deposit()` is called 100x more than other functions, consider renaming it to get a lower selector (e.g., `deposit_abc()` might hash to `0x0001...`). Use trial and error or a selector mining tool.

---

## 5. CI Integration

### Gas Regression Check

Add to your CI pipeline to prevent gas regressions:

```yaml
# .github/workflows/gas-check.yml
- name: Check gas snapshot
  run: |
    forge snapshot --check .gas-snapshot
```

`forge snapshot --check` exits with code 1 if any test uses more gas than the stored snapshot. This catches accidental gas regressions in PRs.

### Updating the Snapshot

When gas changes are intentional (new features, storage layout changes):

```bash
forge snapshot --snap .gas-snapshot
git add .gas-snapshot
git commit -m "update gas snapshot after storage packing optimization"
```

---

## 6. Advanced: forge-gas-diff for PR Comments

For automated PR gas comparison, the workflow is:

1. On PR open, checkout base branch, run `forge snapshot --snap .gas-snapshot-base`
2. Checkout PR branch, run `forge snapshot --diff .gas-snapshot-base > gas-diff.txt`
3. Post `gas-diff.txt` as a PR comment

This gives reviewers immediate visibility into gas impact of every change.

---

## Quick Reference

| Task | Command |
|------|---------|
| Per-function gas stats | `forge test --gas-report` |
| Create snapshot | `forge snapshot --snap <file>` |
| Diff against snapshot | `forge snapshot --diff <file>` |
| CI regression gate | `forge snapshot --check <file>` |
| View storage layout | `forge inspect <Contract> storage-layout --pretty` |
| View selectors | `forge inspect <Contract> methodIdentifiers` |
| Specific test gas | `forge test --match-test <pattern> --gas-report` |
| Verbose with gas | `forge test --gas-report -vvv` |
