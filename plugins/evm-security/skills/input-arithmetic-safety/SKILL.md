---
name: input-arithmetic-safety
description: Detects input validation failures and arithmetic vulnerabilities in smart contracts. Covers missing zero-address and zero-amount checks, division-before-multiplication precision loss, rounding direction exploitation, ERC4626 vault share inflation attacks, unsafe integer casting, dust amount exploitation, and Solidity 0.8+ unchecked block edge cases. Use when auditing contracts with fee calculations, share pricing, exchange rates, unchecked blocks, or any public-facing functions that accept user input.
---

# Input & Arithmetic Safety

Detect **input validation failures** (the #1 direct exploitation cause at 34.6% of all contract exploits) and **arithmetic vulnerabilities** that persist even with Solidity 0.8+ checked math — precision loss, rounding exploitation, unsafe casting, and share price manipulation.

Cross-references: `domain-reviewers:oracle-flashloan-analysis` (ERC-4626 inflation overlap). For output format and severity, see `{baseDir}/../references/shared-conventions.md`.

## Part 1: Input Validation Analysis

### Critical Missing Validations

**Zero Address Check:**

```solidity
// VULNERABLE
function setAdmin(address newAdmin) external onlyOwner {
    admin = newAdmin; // Can set admin to address(0) — locking out admin forever
}
// SAFE: require(newAdmin != address(0), "Zero address");
```

**Zero Amount Check:**

```solidity
// VULNERABLE: Allows zero-amount operations
function deposit(uint256 amount) external {
    balances[msg.sender] += amount;
    emit Deposit(msg.sender, amount);
    // Zero deposit: wastes gas, pollutes events, may affect accounting
}
// SAFE: require(amount > 0, "Zero amount");
```

**Array Length Validation:**

```solidity
// VULNERABLE: No length check
function batchTransfer(address[] calldata recipients, uint256[] calldata amounts) external {
    for (uint i = 0; i < recipients.length; i++) {
        transfer(recipients[i], amounts[i]); // Out-of-bounds if arrays differ
    }
}
// SAFE: require(recipients.length == amounts.length && recipients.length <= MAX_BATCH_SIZE);
```

**Bounds Checking:**

```solidity
// VULNERABLE: No upper bound on fee
function setFee(uint256 newFee) external onlyOwner {
    fee = newFee; // Owner can set 100% fee, stealing all user funds
}
// SAFE: require(newFee <= MAX_FEE, "Fee too high");
```

### Input Validation Detection Algorithm

```
For each public/external function F:
  For each parameter P:
    1. Is P an address? → Check for require(P != address(0))
    2. Is P an amount/value? → Check for require(P > 0) if zero is invalid
    3. Is P an array? → Check for length validation and max size
    4. Is P a percentage/rate? → Check for upper bound
    5. Is P used as an index? → Check for bounds checking
    6. Is P a deadline/timestamp? → Check for require(P > block.timestamp)

  Flag: CRITICAL if controls fund flow/access, HIGH if affects state, MEDIUM otherwise
```

## Part 2: Arithmetic Vulnerability Analysis

### Pattern 1: Division-Before-Multiplication (Precision Loss)

```solidity
// VULNERABLE: Division first truncates, then multiplication amplifies error
uint256 result = (amount / totalShares) * price;
// If amount = 100, totalShares = 3: 100/3 = 33 (truncated), 33 * price = less than expected

// SAFE: Multiply first, then divide
uint256 result = (amount * price) / totalShares;
```

### Pattern 2: Rounding Direction Exploitation

```
Protocol-favorable rounding:
  - Deposits: round DOWN shares (user gets fewer shares)
  - Withdrawals: round DOWN assets (user gets fewer assets)
  - Fees: round UP fee amount (protocol collects more)

User-favorable rounding (VULNERABLE to extraction):
  - Deposits: round UP shares → user gets more than entitled
  - Withdrawals: round UP assets → user extracts more than entitled
```

```solidity
// SAFE: Use mulDiv with explicit rounding direction
assets = shares.mulDiv(totalAssets(), totalSupply(), Math.Rounding.Down); // For withdrawals
shares = assets.mulDiv(totalSupply(), totalAssets(), Math.Rounding.Up);   // For deposits
```

### Pattern 3: ERC4626 Vault Share Inflation Attack

```solidity
// Vulnerable vault without virtual shares offset
function _convertToShares(uint256 assets) internal view returns (uint256) {
    uint256 supply = totalSupply();
    return supply == 0 ? assets : assets.mulDiv(supply, totalAssets());
}
```

**Attack Sequence:**

```
1. Vault is empty (totalSupply = 0, totalAssets = 0)
2. Attacker deposits 1 wei → receives 1 share
3. Attacker donates 1000 tokens directly to vault (not via deposit)
4. totalAssets = 1000e18 + 1, totalSupply = 1
5. Victim deposits 500 tokens: shares = 500e18 * 1 / (1000e18 + 1) = 0 (rounds to zero!)
6. Victim gets ZERO shares, their 500 tokens are trapped
7. Attacker withdraws 1 share → gets all 1500+ tokens
```

**Detection:** Check if totalAssets() uses balanceOf(address(this)) (donation-attackable), if there's a virtual shares/assets offset, and if there's a minimum first deposit.

### Pattern 4: Unsafe Integer Casting

```solidity
// VULNERABLE: Silent truncation
uint256 largeValue = 2**200;
uint128 smallValue = uint128(largeValue); // Truncated! No revert in 0.8+

// VULNERABLE: Signed/unsigned confusion
int256 negative = -1;
uint256 converted = uint256(negative); // = type(uint256).max

// SAFE: Use SafeCast
uint128 smallValue = SafeCast.toUint128(largeValue); // Reverts if overflow
```

### Pattern 5: Unchecked Block Risks

```solidity
unchecked {
    // VULNERABLE: Overflow/underflow silently wraps
    uint256 result = a - b; // If b > a: wraps to huge number
}

// SAFE use of unchecked (when overflow is impossible):
unchecked { ++i; } // In a bounded for loop
```

**Detection:** For each unchecked block, check if each arithmetic operation can overflow/underflow and whether there's a pre-condition guaranteeing safety.

### Pattern 6: Dust Amount Exploitation

```solidity
// VULNERABLE: Tiny amounts bypass fee logic
function swap(uint256 amountIn) external {
    uint256 fee = amountIn * FEE_BPS / 10000;
    // If amountIn = 1 and FEE_BPS = 30: fee = 30/10000 = 0 — zero fee!
}
```

**Detection:** For each fee calculation `fee = amount * rate / denominator`, can `amount * rate < denominator` making fee = 0?

## Quick Detection Checklist

- [ ] Do all public functions validate address parameters against `address(0)`?
- [ ] Do all amount parameters check for `> 0` where zero is invalid?
- [ ] Are array parameters checked for equal lengths and maximum size?
- [ ] Do all percentage/rate parameters have upper bounds?
- [ ] Is division always performed AFTER multiplication (not before)?
- [ ] Does rounding favor the protocol (down on deposits, down on withdrawals of assets)?
- [ ] Do ERC4626 vaults use virtual shares/assets offset against inflation?
- [ ] Are all downcasts (uint256 → smaller) protected by SafeCast or bounds checks?
- [ ] Are `unchecked` blocks only used where overflow/underflow is mathematically impossible?
- [ ] Can fee calculations produce zero for small but valid amounts?

For precision patterns, see [{baseDir}/references/precision-patterns.md]({baseDir}/references/precision-patterns.md).
For validation checklist, see [{baseDir}/references/validation-checklist.md]({baseDir}/references/validation-checklist.md).

## Rationalizations to Reject

- "Solidity 0.8+ has checked math" → `unchecked` blocks exist; precision loss and rounding are NOT overflow
- "The fee is too small to matter" → Millions of small transactions compound; zero-fee dust swaps are profitable
- "No one would deposit 1 wei" → ERC4626 inflation attack uses exactly this; front-runners are automated
- "The admin wouldn't set a bad value" → Admin key compromise + no bounds = instant parameter manipulation
- "Rounding errors are just 1 wei" → 1 wei per transaction x millions of transactions = significant loss
- "Zero address can't sign transactions" → But setting admin to zero address locks out all admin functions permanently
