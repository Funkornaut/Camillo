# Vulnerability Analysis — Shared Conventions

Shared output format, severity framework, and cross-reference map for all 9 vulnerability detection skills.

## Output Format

All skills produce findings in this format:

```markdown
### Finding: [Title]

**Function:** `functionName()` at `Contract.sol:L##`
**Category:** [Skill-specific category]
**Severity:** [CRITICAL | HIGH | MEDIUM | LOW]

**Issue:**
[Description of the vulnerability]

**Vulnerable Code:**
[Code snippet showing the issue]

**Attack Scenario:**
1. [Step-by-step exploitation]

**Impact:**
[Quantified risk — funds at risk, state corruption, DoS duration]

**Recommendation:**
[Specific fix with code example]
```

For Critical/High findings with concrete exploit paths, invoke `poc-builder:poc-builder` to generate a Forge test.

## Severity Framework

| Severity | Criteria | Examples |
|----------|----------|---------|
| **CRITICAL** | Direct fund loss, complete system compromise | Reentrancy drain, unauthorized upgrade, broken accounting |
| **HIGH** | Significant loss, privilege escalation, permanent DoS | Oracle manipulation, missing access control, storage collision |
| **MEDIUM** | Griefing, conditional exploitation, limited impact | Dust amount exploitation, timestamp griefing, weak TWAP |
| **LOW/INFO** | Best practice, no direct security impact | Missing events, gas optimization, code clarity |

## Confidence Scoring

For each finding, compute: `Confidence = (Evidence x Feasibility x Impact) / FP_Rate`

See `references/conventions/confidence-scoring.md` for the full scoring rubric.

## Cross-Reference Map

Skills frequently overlap. Use these cross-references to avoid duplicate work:

| If analyzing... | Primary skill | Also check |
|----------------|--------------|------------|
| External calls + state ordering | `evm-security:reentrancy-pattern-analysis` | `evm-security:external-call-safety` |
| Token transfers + weird behaviors | `evm-security:external-call-safety` | `evm-security:reentrancy-pattern-analysis` (ERC-777 callbacks) |
| Signatures + replay | `domain-reviewers:signature-replay-analysis` | — |
| Missing guards + access control | `domain-reviewers:semantic-guard-analysis` | `domain-reviewers:state-invariant-detection` (dual-layer) |
| Math + rounding + input validation | `evm-security:input-arithmetic-safety` | `domain-reviewers:oracle-flashloan-analysis` (ERC-4626 inflation) |
| Price feeds + flash loans | `domain-reviewers:oracle-flashloan-analysis` | `evm-security:input-arithmetic-safety` (rounding) |
| Accounting + supply tracking | `domain-reviewers:state-invariant-detection` | `domain-reviewers:semantic-guard-analysis` (dual-layer) |
| Loops + gas + griefing | `evm-security:dos-griefing-analysis` | `evm-security:external-call-safety` (push vs pull) |
| Proxy + storage + upgrades | `evm-security:proxy-upgrade-safety` | `domain-reviewers:semantic-guard-analysis` (initialization) |

## Dual-Layer Analysis

`semantic-guard-analysis` (Layer 1) + `state-invariant-detection` (Layer 2) are designed to work together:

| Layer 1 Result | Layer 2 Result | Combined Severity |
|----------------|----------------|-------------------|
| Missing Guard | Breaks Invariant | **CRITICAL** |
| Missing Guard | No Invariant Break | **HIGH** |
| No Guard Issue | Breaks Invariant | **HIGH** |
| No Guard Issue | No Invariant Break | **LOW/INFO** |
