# EVM Security — Shared Conventions

Shared output format and severity framework for the evm-security plugin (`deep-reviewer`, `symmetry-analysis`,
`variant-analysis`).

## Output Format

```markdown
### Finding: [Title]

**Function:** `functionName()` at `Contract.sol:L##` **Category:** [reviewer-specific category] **Severity:** [CRITICAL
| HIGH | MEDIUM | LOW]

**Issue:** [description]

**Vulnerable Code:** [snippet]

**Attack Scenario:** 1. [step-by-step]

**Impact:** [quantified — funds at risk, state corruption, DoS duration]

**Recommendation:** [specific fix with code]
```

For Critical/High findings with a concrete exploit path, write a **PoC-ready attack sequence** (calls, order, actors,
success assertion) into the finding — detailed enough to become a Forge test without re-derivation. Do not generate the
test code here (runnable PoC/harness generation is the `invariant-analysis` CTF challenge or an out-of-scope
deliverable).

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

## Depth on demand

For class-specific mechanics and edge cases, pull the matching folder from the EVM vulnerability reference library
(`vuln-library/`, mapped in its `README.md`). For accounting/state-relationship bugs, use the `invariant-analysis`
inference method. Reach for these when the code gives you a reason — not as a checklist.
