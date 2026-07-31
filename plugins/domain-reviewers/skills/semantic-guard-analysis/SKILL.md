---
name: semantic-guard-analysis
description:
  Detects logic vulnerabilities in smart contracts by analyzing guard-state consistency patterns. Identifies functions
  that bypass security checks (require, modifiers) that other functions consistently apply. Uses the Consistency
  Principle — a contract is its own specification. Use when auditing smart contracts for missing access controls,
  inconsistent pause checks, logic bugs, forgotten modifiers, or when traditional tools report no issues but logic
  errors may exist.
---

# Semantic Guard Analysis

Detect logic vulnerabilities by finding functions that **violate the contract's own internal guard patterns**. Unlike
pattern-matching tools, this approach uses the contract's consistent behavior as its specification.

Pairs with the `invariant-analysis` inference method (`plugins/invariant-analysis/references/invariant-inference.md`): a
missing guard that also breaks a state invariant is the most severe combination — see the combined-severity table in
`{baseDir}/../references/shared-conventions.md`, which also defines the output format and severity framework.

## Core Principle: The Consistency Hypothesis

> **"A smart contract is its own specification."**

Instead of checking against external rules, analyze what the contract **claims to enforce**, then find where it **breaks
its own rules**.

> If a critical state variable is protected by a security check in 90% of functions, the 10% without that check are
> likely vulnerabilities.

## The Three-Phase Detection Architecture

### Phase 1: AST Extraction & State Mapping

Parse the Solidity code and build a **State Interaction Matrix**. For each state variable, track every function that
touches it:

```
State Variable: balance
├─ deposit()        → [WRITE] + Guards: [paused, initialized]
├─ withdraw()       → [WRITE] + Guards: [paused, initialized]
├─ transfer()       → [WRITE] + Guards: [paused]
└─ emergencyWithdraw() → [WRITE] + Guards: [] warning
```

**Extract guard sources:**

- Modifier chains (`onlyOwner`, `nonReentrant`, `whenNotPaused`)
- Explicit `require` statements
- Conditional branches gating state changes
- External calls affecting state
- Event emissions signaling state changes

### Phase 2: Dependency Graph Construction

Build a mathematical model of how variables protect each other.

```
paused ──────┐
             ├──→ balance
initialized ─┘

owner ───→ paused
owner ───→ totalSupply
```

**Frequency Weighting:**

```
Confidence(guard → state) = |functions applying guard| / |functions modifying state|
```

- `paused` guards `balance` in 9/10 functions → 90% confidence
- `owner` guards `totalSupply` in 3/10 functions → 30% confidence (weak)

**Composite Dependencies:** Track multi-variable guards: `(owner AND timeLock) → criticalFunction`

### Phase 3: Anomaly Detection (The Solver)

**Algorithm:**

```
For each state variable S that can be modified:
  1. M = all functions that write to S
  2. G = common guards across those functions (above threshold)
  3. V = M \ G (functions that modify without guards)
  4. V is the vulnerability set
```

**Threshold-Based Inference:**

| Guard Frequency | Classification   | Action                           |
| --------------- | ---------------- | -------------------------------- |
| >= 80%          | Strong Invariant | Flag violations as HIGH/CRITICAL |
| 50-79%          | Weak Invariant   | Flag violations as MEDIUM        |
| < 50%           | No Pattern       | Ignore (too inconsistent)        |

**Severity Classification:**

| Bypass Type                                                    | Severity     |
| -------------------------------------------------------------- | ------------ |
| Strong invariant on financial state (`balance`, `totalSupply`) | **Critical** |
| Strong invariant on access control (`owner`, admin roles)      | **High**     |
| Weak invariant on any state                                    | **Medium**   |
| Inconsistent pattern with no security implications             | **Low/Info** |

**Context-Aware Filtering:**

- Constructor and `initialize()` may legitimately bypass patterns
- `view`/`pure` functions cannot modify state — skip
- Proxy pattern `delegatecall` requires special handling
- Emergency functions may intentionally bypass some guards

## Privilege Overlay System

Not all "bypasses" are vulnerabilities. Apply role-based filtering:

| Role Level            | Scrutiny          | Rationale                                                         |
| --------------------- | ----------------- | ----------------------------------------------------------------- |
| Public functions      | Highest           | Must follow all established patterns                              |
| Owner/Admin functions | Medium            | May bypass operational guards, must be consistent with each other |
| Emergency functions   | Lower             | Designed for exceptional cases                                    |
| Internal functions    | Context-dependent | Analyze based on callers                                          |

**Filtering Rule:**

```
For each function f in vulnerability set V:
  1. Identify function privileges (modifiers, access controls)
  2. Compare with other functions at the SAME privilege level
  3. Flag only if bypass is inconsistent WITHIN privilege tier
```

## Case Study: The "Forgotten Check"

```solidity
contract Vault {
    mapping(address => uint256) public balance;
    bool public paused;

    function deposit() public payable {
        require(!paused, "Contract paused");       // checks paused
        balance[msg.sender] += msg.value;
    }

    function withdraw(uint256 amount) public {
        require(!paused, "Contract paused");       // checks paused
        balance[msg.sender] -= amount;
        payable(msg.sender).transfer(amount);
    }

    function adminWithdraw(address user) public onlyOwner {
        // Missing paused check!
        uint256 amount = balance[user];
        balance[user] = 0;
        payable(owner).transfer(amount);
    }
}
```

**Detection:**

```
M_balance = {deposit, withdraw, adminWithdraw}
G_paused = {deposit, withdraw}
V = {adminWithdraw}

Result: adminWithdraw() modifies balance without checking paused
Confidence: 66.7% (2/3 functions check paused)
Severity: HIGH (financial state + admin bypass of safety mechanism)
```

For more case studies, see [{baseDir}/references/case-studies.md]({baseDir}/references/case-studies.md). For the full
detection algorithm, see [{baseDir}/references/detection-algorithm.md]({baseDir}/references/detection-algorithm.md).

## Rationalizations to Reject

- "The admin is trusted, so skipping the check is fine" → Compromised admin + missing pause check = unstoppable drain
- "This function is only called internally" → Verify all callers; internal doesn't mean safe
- "The pattern only appears in 2 functions" → Even 2/3 consistency is a signal worth investigating
- "It's an emergency function" → Emergency functions should be MORE carefully guarded, not less
- "Traditional tools said it's fine" → Traditional tools check syntax, not semantic consistency
