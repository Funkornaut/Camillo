---
name: dos-griefing-analysis
description: Detects Denial of Service and griefing vulnerabilities in smart contracts. Covers unbounded loop DoS, block gas limit exhaustion, external call failure DoS, insufficient gas griefing (63/64 rule), storage bloat attacks, timestamp griefing, ether force-send attacks (selfdestruct, coinbase, pre-funded CREATE2), and push vs pull payment pattern analysis. Use when auditing contracts with batch operations, loops over user data, reward distribution, dividend systems, or any logic that depends on address(this).balance or iterates over growing collections.
---

# DoS & Griefing Analysis

Detect vulnerabilities that allow attackers to **make contracts unusable** (Denial of Service) or **harm other users at low cost** (griefing). These attacks don't steal funds directly but can permanently brick contracts or block critical operations.

Cross-references: `evm-security:external-call-safety` (push vs pull overlap). For output format and severity, see `{baseDir}/../references/shared-conventions.md`.

## Seven DoS & Griefing Vulnerability Classes

### Class 1: Unbounded Loop DoS

Loops that iterate over collections that grow with contract usage. As the collection grows, gas cost increases until the function exceeds the block gas limit and becomes permanently uncallable.

```solidity
// VULNERABLE: Loop over all users — grows forever
address[] public allUsers;
function distributeRewards() external {
    for (uint i = 0; i < allUsers.length; i++) {
        token.transfer(allUsers[i], calculateReward(allUsers[i]));
    }
}

// SAFE: Paginated processing
function distributeRewards(uint256 startIndex, uint256 batchSize) external {
    uint256 end = min(startIndex + batchSize, allUsers.length);
    for (uint i = startIndex; i < end; i++) {
        token.transfer(allUsers[i], calculateReward(allUsers[i]));
    }
}

// SAFER: Pull pattern
mapping(address => uint256) public pendingRewards;
function claimReward() external {
    uint256 reward = pendingRewards[msg.sender];
    pendingRewards[msg.sender] = 0;
    token.transfer(msg.sender, reward);
}
```

**Detection:**

```
For each loop:
  1. What determines the loop bound? Fixed constant → SAFE, Dynamic array length → POTENTIALLY VULNERABLE
  2. Can the loop bound grow with contract usage?
  3. Gas cost per iteration × estimated max users > 30M? → UNBOUNDED LOOP DOS
```

### Class 2: External Call Failure DoS

A single failed external call in a batch operation blocks all other operations.

```solidity
// VULNERABLE: One blacklisted user blocks ALL distributions
function distributeToAll(address[] calldata users, uint256[] calldata amounts) external {
    for (uint i = 0; i < users.length; i++) {
        require(token.transfer(users[i], amounts[i]), "Transfer failed");
    }
}

// SAFE: Handle failures individually with try/catch
```

**Detection:** For each loop containing external calls, check if a failed call reverts the entire transaction and whether any single address can cause failure (blacklisted, reverting contract).

### Class 3: Insufficient Gas Griefing (63/64 Rule)

EIP-150's 63/64 rule: when making an external call, only 63/64 of remaining gas is forwarded. An attacker can supply just enough gas for the outer function to succeed while the inner call fails.

```solidity
// VULNERABLE: Relayer marks meta-tx as executed even if inner call fails
function executeMetaTx(address target, bytes calldata data) external {
    (bool success, ) = target.call(data);
    executedTxs[txHash] = true; // Permanently "used" but never executed
}

// SAFE: Verify sufficient gas and check success
function executeMetaTx(address target, bytes calldata data, uint256 gasLimit) external {
    require(gasleft() >= gasLimit * 64 / 63 + 5000, "Insufficient gas");
    (bool success, ) = target.call{gas: gasLimit}(data);
    require(success, "Execution failed");
}
```

### Class 4: Storage Bloat Attack

An attacker fills storage arrays/mappings to increase gas costs for other users.

```solidity
// VULNERABLE: Anyone can add entries without limit
mapping(address => address[]) public userTokens;
function addToken(address token) external {
    userTokens[msg.sender].push(token); // No size limit
}
// Functions iterating userTokens[user] become expensive
```

**Detection:** Dynamic arrays growing via public functions, without size limits, that are iterated elsewhere.

### Class 5: Timestamp Griefing

Attackers make minimal actions to reset timing mechanisms.

```solidity
// VULNERABLE: Any deposit resets withdrawal timer
function deposit() external payable {
    balances[msg.sender] += msg.value;
    lastDepositTime[msg.sender] = block.timestamp; // Reset timer
}
function withdraw() external {
    require(block.timestamp >= lastDepositTime[msg.sender] + LOCK_PERIOD, "Locked");
}
// Attacker deposits 1 wei repeatedly to keep extending lock
```

### Class 6: Ether Transfer DoS & Force-Feeding

Two directions of attack involving ETH transfers:

**6a — Receiver-side DoS:** If a contract sends ETH to a user-controlled address, an attacker can set the recipient to a contract that **rejects ether** (no `receive()`/`fallback()`, or one that reverts). This causes `transfer`/`send`/`call` to fail, reverting the entire transaction. If the payment is part of a batch or a critical flow (auction settlement, prize distribution, liquidation payout), the attacker can permanently block it.

```solidity
// VULNERABLE: Attacker sets `winner` to a contract that reverts on receive → auction stuck forever
function settleAuction() external {
    payable(winner).transfer(highestBid);  // reverts if winner is a non-payable contract
}

// SAFE: Pull pattern — recipient claims their own funds
mapping(address => uint256) public pendingWithdrawals;
function settleAuction() external {
    pendingWithdrawals[winner] += highestBid;
}
function withdraw() external {
    uint256 amount = pendingWithdrawals[msg.sender];
    pendingWithdrawals[msg.sender] = 0;
    (bool ok, ) = msg.sender.call{value: amount}("");
    require(ok);
}
```

**6b — Force-send into a contract:** ETH can be forced into any contract via `selfdestruct` (still works during creation post-EIP-6780, and on some L2s), coinbase rewards, or pre-funding a `CREATE2` address before deployment. Breaks contracts that rely on `address(this).balance` for accounting.

```solidity
// VULNERABLE: Strict equality — force-fed ETH breaks this permanently
function withdraw() external {
    require(address(this).balance == totalDeposits, "Balance mismatch");
}

// SAFE: Internal accounting, never rely on raw balance
uint256 public totalDeposits;
function isFullyFunded() public view returns (bool) {
    return totalDeposits >= targetAmount;
}
```

**Detection:**
1. Any ETH payout to a user-controlled address using `transfer`/`send`/`call` without pull pattern → check if revert blocks a critical flow
2. Strict equality checks (`==`) on `address(this).balance` → CRITICAL
3. Any `address(this).balance` comparison used for business logic without internal accounting → MEDIUM

### Class 7: Block Stuffing

Attackers fill entire blocks with high-gas transactions to prevent time-sensitive operations from executing.

```solidity
// VULNERABLE: Narrow execution window
function finalizeLiquidation(uint256 id) external {
    require(block.timestamp >= liquidations[id].deadline, "Not ready");
    require(block.timestamp <= liquidations[id].deadline + 1 hours, "Expired");
    // Attacker stuffs blocks for 1 hour to prevent finalization
}

// SAFE: No upper bound or reasonable window
```

## Quick Detection Checklist

- [ ] Do any loops iterate over arrays that grow with contract usage?
- [ ] Do batch operations handle individual failures gracefully (try/catch)?
- [ ] Do relayer/meta-tx functions verify gas sufficiency and call success?
- [ ] Do growing storage structures have maximum size limits?
- [ ] Can timing mechanisms (locks, cooldowns) be reset at minimal cost?
- [ ] Do any ETH payouts go to user-controlled addresses without a pull pattern? Could a non-payable contract recipient block the flow?
- [ ] Does any logic use `address(this).balance` in equality or comparison checks?
- [ ] Are time-sensitive operations given reasonable execution windows?
- [ ] Do payment distributions use pull pattern instead of push?

For DoS pattern details, see [{baseDir}/references/dos-patterns.md]({baseDir}/references/dos-patterns.md).
For gas griefing vectors, see [{baseDir}/references/gas-griefing-vectors.md]({baseDir}/references/gas-griefing-vectors.md).

## Rationalizations to Reject

- "The array will never get that large" → Growth is often exponential; what's 100 today is 10,000 next month
- "Gas limits will increase" → Block gas limit increases are slow and unpredictable
- "Nobody would pay to stuff blocks" → Block stuffing cost is often less than the value of the operation being blocked
- "The attacker gains nothing" → Griefing attacks are about harming others, not profiting; competitors exist
- "We can always migrate" → Migration with locked funds or broken state is extremely difficult
- "selfdestruct is being deprecated" → EIP-6780 limits selfdestruct but force-feeding is still possible during contract creation; coinbase and CREATE2 pre-funding are unaffected
- "Our contract doesn't accept ETH" → No `receive()`/`fallback()` does NOT prevent force-sent ether via selfdestruct, coinbase, or pre-deployment funding
- "CREATE2 addresses aren't known in advance" → They're deterministic — anyone with the deployer address, salt, and init code hash can pre-fund the address
