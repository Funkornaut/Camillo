# Domain Reviewers — Shared Conventions

Shared output format and severity framework for the domain-reviewers plugin (`domain-mechanics-reviewer` and
`semantic-guard-analysis`).

## Output Format

```markdown
### Finding: [Title]

**Function:** `functionName()` at `Contract.sol:L##` **Category:** [reviewer-specific category] **Severity:** [CRITICAL
| HIGH | MEDIUM | LOW]

**Issue:** [Description of the vulnerability]

**Vulnerable Code:** [Code snippet showing the issue]

**Attack Scenario:**

1. [Step-by-step exploitation]

**Impact:** [Quantified risk — funds at risk, state corruption, DoS duration]

**Recommendation:** [Specific fix with code example]
```

For Critical/High findings with a concrete exploit path, write a **PoC-ready attack sequence** (calls, order, actors,
success assertion) into the finding — detailed enough to become a Forge test without re-derivation. Do not generate the
test code here.

## Severity Framework

| Severity     | Criteria                                              | Examples                                                       |
| ------------ | ----------------------------------------------------- | -------------------------------------------------------------- |
| **CRITICAL** | Direct fund loss, complete system compromise          | Reentrancy drain, unauthorized upgrade, broken accounting      |
| **HIGH**     | Significant loss, privilege escalation, permanent DoS | Oracle manipulation, missing access control, storage collision |
| **MEDIUM**   | Griefing, conditional exploitation, limited impact    | Dust exploitation, timestamp griefing, weak TWAP               |
| **LOW/INFO** | Best practice, no direct security impact              | Missing events, code clarity                                   |

## Confidence Scoring

For each finding, compute `Confidence = (Evidence × Feasibility × Impact) / FP_Rate`. See
`references/conventions/confidence-scoring.md` for the full rubric.

## Combining guard analysis with invariant analysis

`semantic-guard-analysis` (is a check missing where its peers apply it?) and the `invariant-analysis` inference method
(does a state relationship break?) are strongest together. A missing guard that also breaks an accounting invariant is
the most severe combination:

| Guard analysis | Invariant analysis | Combined severity |
| -------------- | ------------------ | ----------------- |
| Missing guard  | Breaks invariant   | **CRITICAL**      |
| Missing guard  | No invariant break | **HIGH**          |
| No guard issue | Breaks invariant   | **HIGH**          |
| No guard issue | No invariant break | **LOW/INFO**      |

For the invariant side, use `plugins/invariant-analysis/references/invariant-inference.md`. For deep mechanics of
specific bug classes, use the EVM vulnerability library at `plugins/evm-security/references/vuln-library/`.
