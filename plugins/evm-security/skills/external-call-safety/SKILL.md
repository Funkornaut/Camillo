---
name: external-call-safety
description: Detects unsafe external call patterns and token integration vulnerabilities in smart contracts. Covers unchecked call/delegatecall/staticcall return values, fee-on-transfer tokens, rebasing tokens, tokens with missing return values (USDT), ERC-777 callback risks, unsafe approve race conditions, return data bombs, gas stipend limitations, and push vs pull payment patterns. Use when auditing contracts that interact with external contracts, integrate arbitrary ERC20 tokens, distribute payments, or make low-level calls.
---

# External Call Safety

Detect vulnerabilities arising from **unsafe interactions with external contracts** and **non-standard token behaviors** that break protocol assumptions. Covers OWASP SC06 (Unchecked External Calls) plus the entire "weird ERC20" problem space.

Cross-references: `evm-security:reentrancy-pattern-analysis` for ERC-777 callback reentrancy. For output format and severity, see `{baseDir}/../references/shared-conventions.md`.

## Part 1: External Call Safety

### Vulnerability Class 1: Unchecked Return Values

Low-level calls (`call`, `delegatecall`, `staticcall`) return a boolean indicating success. If unchecked, failed calls are silently ignored.

```solidity
// VULNERABLE: Return value not checked
function withdraw(uint256 amount) external {
    balances[msg.sender] -= amount;
    payable(msg.sender).call{value: amount}(""); // Can fail silently!
}

// SAFE: Check return value
function withdraw(uint256 amount) external {
    balances[msg.sender] -= amount;
    (bool success, ) = payable(msg.sender).call{value: amount}("");
    require(success, "Transfer failed");
}
```

**Detection Algorithm:**

```
For each low-level call expression:
  1. Is the return value captured? (bool success, bytes memory data) = ...
  2. Is the success boolean checked? require(success) or if(!success) revert
  3. If not captured or not checked → UNCHECKED RETURN VALUE

Severity:
  - ETH transfer unchecked → CRITICAL (funds lost)
  - Token operation unchecked → HIGH (state desync)
  - Non-financial call unchecked → MEDIUM
```

### Vulnerability Class 2: Gas Stipend Limitations

> **Solidity 0.9.0 Deprecation:** `.transfer()` and `.send()` will be **removed** in Solidity 0.9.0. Any code using these methods will fail to compile after the upgrade. During audits, flag all `.transfer()` and `.send()` usage as both a current safety issue and a forward-compatibility concern. Migration to `.call{value: ...}("")` with reentrancy guards is mandatory, not optional.

```solidity
// DANGEROUS: transfer() and send() forward only 2300 gas
// DEPRECATED: Both will be removed in Solidity 0.9.0
payable(recipient).transfer(amount); // Reverts if recipient needs > 2300 gas
payable(recipient).send(amount);     // Returns false, often unchecked

// SAFE: Use call() with gas — the only supported pattern going forward
(bool success, ) = payable(recipient).call{value: amount}("");
require(success, "Transfer failed");
```

**Why 2300 gas is dangerous:** Contracts with `receive()` doing more than emitting an event will fail. EIP-1884 changed `SLOAD` cost, breaking existing contracts. Multi-sig wallets need more gas.

**Why they are being removed:** The 2300 gas stipend was a well-intentioned reentrancy mitigation that became a footgun. EIP-1884 repriced `SLOAD` from 200 to 800 gas, breaking contracts that relied on the stipend for even basic logging. Future EIPs may reprice opcodes again. The Solidity team concluded that a fixed gas stipend is an inherently fragile defense — reentrancy should be handled with proper guards (CEI pattern, `nonReentrant` modifier), not gas starvation.

### Vulnerability Class 3: Return Data Bomb

A malicious contract can return extremely large data to consume the caller's gas.

```solidity
// Vulnerable to return data bomb
(bool success, bytes memory data) = untrustedContract.call(calldata);
// If untrustedContract returns 1MB of data, copying it costs massive gas

// SAFE: Ignore return data
(bool success, ) = untrustedContract.call(calldata);
```

### Vulnerability Class 4: Delegatecall to Untrusted Contract

```solidity
// CRITICAL: delegatecall executes untrusted code in OUR storage context
function execute(address target, bytes calldata data) external {
    target.delegatecall(data); // Untrusted code can overwrite ANY storage
}
// delegatecall should ONLY be used with trusted, immutable targets
```

## Part 2: Token Integration Safety ("Weird ERC20" Tokens)

### Issue 1: Fee-on-Transfer Tokens

Some tokens deduct a fee during `transfer()`/`transferFrom()`. The recipient receives less than the specified amount.

```solidity
// VULNERABLE: Assumes received amount equals input amount
function deposit(uint256 amount) external {
    token.transferFrom(msg.sender, address(this), amount);
    balances[msg.sender] += amount; // Credits MORE than actually received!
}

// SAFE: Check actual balance change
function deposit(uint256 amount) external {
    uint256 balanceBefore = token.balanceOf(address(this));
    token.transferFrom(msg.sender, address(this), amount);
    uint256 actualReceived = token.balanceOf(address(this)) - balanceBefore;
    balances[msg.sender] += actualReceived;
}
```

**Known fee-on-transfer tokens:** STA, PAXG, USDT (fee currently 0 but can be activated), RFI/SAFEMOON forks.

### Issue 2: Rebasing Tokens

Rebasing tokens change all balances proportionally without transfers. Protocol's accounting desynchronizes from actual balances.

```solidity
// VULNERABLE: Stores absolute balance amounts
function deposit(uint256 amount) external {
    token.transferFrom(msg.sender, address(this), amount);
    userDeposit[msg.sender] = amount; // After rebase, actual balance differs!
}
// Mitigations: Store shares instead of amounts, wrap rebasing token (wstETH pattern),
// or explicitly state "rebasing tokens not supported"
```

**Known rebasing tokens:** stETH, AMPL, OHM, YAM, BASED.

### Issue 3: Missing Return Values

Some tokens don't return a boolean from `transfer()`/`transferFrom()`/`approve()`.

```solidity
// VULNERABLE: Assumes return value exists
bool success = token.transfer(recipient, amount); // Reverts if token returns nothing

// SAFE: Use SafeERC20
using SafeERC20 for IERC20;
token.safeTransfer(recipient, amount);
```

**Known tokens with missing returns:** USDT, BNB, OMG, KNC (legacy versions).

### Issue 4: Tokens with Callbacks (ERC-777)

ERC-777 tokens trigger `tokensToSend()` on the sender and `tokensReceived()` on the recipient during transfers, enabling reentrancy. See `evm-security:reentrancy-pattern-analysis` for detailed detection.

### Issue 5: Unsafe Approve Pattern

```solidity
// VULNERABLE: Approve race condition — spender can spend old + new allowance
token.approve(spender, newAmount);

// SAFE: Reset to zero first, or use increaseAllowance
token.approve(spender, 0);
token.approve(spender, newAmount);

// ALSO DANGEROUS: USDT reverts on non-zero to non-zero approve
```

### Issue 6: Tokens with Blacklists

Some tokens can blacklist addresses, causing transfers to/from those addresses to revert.

```solidity
// VULNERABLE: One blacklisted user blocks ALL distributions
function distribute(address[] calldata users, uint256[] calldata amounts) external {
    for (uint i = 0; i < users.length; i++) {
        token.transfer(users[i], amounts[i]); // Reverts if ANY user blacklisted
    }
}

// SAFE: Handle per-user failures with try/catch
```

**Known blacklist tokens:** USDC, USDT, TUSD.

### Issue 7: Tokens with Max Supply / Transfer Limits

Some tokens have maximum transfer amounts per transaction or maximum holding amounts per address. Can brick protocols that batch large transfers.

## Part 3: Payment Pattern Analysis

```
PUSH (Dangerous): Contract sends funds TO recipients
  - Can fail if recipient reverts, be DoS'd by one malicious recipient
PULL (Safe): Recipients claim funds FROM contract
  - Each claim independent, one user's failure doesn't affect others

Detection: Sending to user-supplied addresses in a loop → PUSH pattern → HIGH DoS risk
```

## Quick Detection Checklist

- [ ] Are there any `.transfer()` or `.send()` calls? (deprecated in Solidity 0.9.0 — must migrate to `.call{value: ...}("")`)
- [ ] Are ALL low-level `call` return values checked (`require(success)`)?
- [ ] Does the protocol use `SafeERC20` for all token interactions?
- [ ] Does the deposit function use balance-before-after pattern for fee-on-transfer tokens?
- [ ] Does the protocol explicitly handle or reject rebasing tokens?
- [ ] Does `approve()` reset to 0 before setting new allowance (USDT compatibility)?
- [ ] Are batch payment operations using pull pattern (not push)?
- [ ] Is `delegatecall` only used with trusted, immutable targets?
- [ ] Are return data sizes from untrusted contracts limited?
- [ ] Does the protocol handle token blacklisting gracefully?

For weird ERC20 catalog, see [{baseDir}/references/weird-erc20.md]({baseDir}/references/weird-erc20.md).
For call safety patterns, see [{baseDir}/references/call-safety-patterns.md]({baseDir}/references/call-safety-patterns.md).

## Rationalizations to Reject

- "We only support standard ERC20 tokens" → USDT is the most used token and it's non-standard (no return value, fee capability)
- "The call will always succeed" → Smart contract wallets, blacklisted addresses, and gas changes can cause failures
- "We trust the token contract" → Token contracts can be upgraded (proxies) or have hidden features
- "transfer() is safe enough" → 2300 gas stipend breaks with gas repricing EIPs; use call(). Both `transfer()` and `send()` are removed entirely in Solidity 0.9.0
- "We checked the token before listing" → Fee-on-transfer can be toggled on after listing (USDT has this capability)
- "Rebasing tokens are rare" → stETH is one of the largest tokens by TVL
