---
name: circomspect
description: Runs Trail of Bits' Circomspect static analyzer on Circom circuits via the local CLI. Parses warnings or SARIF output, filters false positives with `--allow`, and presents findings grouped by severity. Use when auditing a Circom project — first-pass sweep, post-fix validation, or pre-trusted-setup check. Covers all 14 detectors (unsafe `<--`, under-constrained signals, unused outputs, dead branches, non-strict Num2Bits, unconstrained LessThan / division, BN254-specific templates, side-effect-free assignments, shadowing, bitwise complement, field arithmetic / comparison, complexity). Complements the R1CS-level binding checks in `unbound-public-signals`.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Circomspect Static Analysis

Run [Circomspect](https://github.com/trailofbits/circomspect), Trail of Bits' Rust static analyzer for Circom, against a circuit project. Circomspect uses the iden3 Circom parser, lifts the AST to SSA, and runs data-flow detectors. It is the single fastest way to surface the easy 90% of circom soundness bugs at source-code level.

## When to Use

- First-pass sweep on any new circom project before manual review.
- After fixing a finding — re-run to confirm the fix and check for regressions.
- Pre-trusted-setup validation — every flagged signal class can become a load-bearing public input later.
- Before promoting a circuit revision (new public inputs, refactored sub-components, anonymous components, tags).
- Alongside the `unbound-public-signals` skill — Circomspect operates on source AST; that skill operates on the compiled `.r1cs`. They catch different residuals.

## When NOT to Use

- Circomspect is not installed (`which circomspect` returns nothing) — install instructions below.
- The target is not a Circom project (no `.circom` files in scope).
- You need deep cryptographic-protocol review (Circomspect finds patterns and dataflow shapes, not protocol-level bugs like "the wrong commitment is checked").
- The reported issue requires Groth16-pairing-level reasoning (use `unbound-public-signals`).

## Prerequisites Check

```bash
which circomspect && circomspect --version
```

If not installed, the canonical install is:

```bash
# Requires a working Rust toolchain (install via https://rustup.rs first).
cargo install circomspect
```

If the project uses a non-default curve, confirm the value before running:

```bash
grep -rn 'pragma circom' "$CIRCUIT_ROOT" | head -3
# Then check any toolchain config (snarkjs commands, hardhat-circom config) for an explicit curve.
```

## Core Commands

### Whole project sweep

```bash
circomspect "$CIRCUIT_ROOT"
```

Recursively analyzes every `.circom` file under the path. Default curve is BN254. Output goes to stdout (warnings / errors) and stderr (logs).

### Specific file or template

```bash
circomspect path/to/circuit.circom
```

Useful when iterating on a single template or the parent template under audit.

### Curve-specific run

```bash
circomspect --curve BLS12-381 "$CIRCUIT_ROOT"
# or
circomspect --curve Goldilocks "$CIRCUIT_ROOT"
```

Curve choice affects `BN254-specific circuit` and `Field element arithmetic` / `Field element comparison` detectors. Run with the same curve the production trusted setup will use.

### Verbose run with result IDs

```bash
circomspect --verbose "$CIRCUIT_ROOT"
```

`--verbose` prints the per-finding result IDs (e.g. `signal-assignment`, `under-constrained-signal`). You need these for `--allow`.

### Suppress a specific finding class

```bash
circomspect --allow side-effect-free-assignment --allow shadowing-variable "$CIRCUIT_ROOT"
```

`--allow` takes a result ID (one per `--allow`, repeatable). Use **only** when a finding is confirmed-not-applicable for that codebase — e.g., the `*Squared <== sig * sig` self-bind anchors flagged as side-effect-free are intentional. Always document the suppression reason in the report. Result-ID slugs are documented in [`doc/analysis_passes.md`](https://github.com/trailofbits/circomspect/blob/main/doc/analysis_passes.md); cross-check there if a suppression appears to do nothing.

### Include informational severity

```bash
circomspect --level info "$CIRCUIT_ROOT"
```

By default Circomspect prints warnings and errors. `--level info` adds the field-arithmetic and field-comparison informational findings. Use during a thorough pass; skip during a fast triage.

### SARIF for tooling

```bash
circomspect --sarif-file circomspect.sarif "$CIRCUIT_ROOT"
```

Produces a standard SARIF document compatible with the VS Code Sarif Viewer extension and most CI dashboards. Prefer SARIF over stdout parsing for scripted analysis — the JSON shape is stable across versions.

## Analysis Passes (the 14 detectors)

Result IDs below are sourced from upstream [`doc/analysis_passes.md`](https://github.com/trailofbits/circomspect/blob/main/doc/analysis_passes.md). Run `circomspect --verbose <path>` to confirm against the installed version — pass names occasionally evolve.

| Result ID | Severity | What It Detects |
|---|---|---|
| `signal-assignment` | Warning | Unsafe `<--` not used for quadratic expressions — the original Tornado Cash bug class. |
| `under-constrained-signal` | Warning | Intermediate signal that appears in only one constraint (so multiple witnesses can satisfy it). |
| `unused-output-signal` | Warning | Instantiated template whose output is never constrained by the caller — gold for forgotten anchors. |
| `side-effect-free-assignment` | Warning | Assignments whose value never reaches a constraint or a return. May be intentional anchors; verify. |
| `shadowing-variable` | Warning | Inner declaration silently hides an outer one — cause of subtle "constrained the wrong thing" bugs. |
| `constant-branching-condition` | Warning | `if` / `for` whose condition is compile-time constant — the dead branch's constraints never reach R1CS. |
| `non-strict-binary-conversion` | Warning | `Num2Bits` / `Bits2Num` input not proven below the field prime — field-overflow bugs (Dark Forest pattern). |
| `unconstrained-less-than` | Warning | `LessThan` with inputs not bounded — attackers craft "small" values via field overflow. |
| `unconstrained-division` | Warning | Division without a non-zero divisor constraint — silent divide-by-zero on adversarial inputs. |
| `bn254-specific-circuit` | Warning | Curve-hardcoded circomlib template used on a non-BN254 curve. |
| `overly-complex-function` | Warning | Reviewer-ergonomics warning — high cyclomatic complexity or argument count that reduces audit confidence. |
| `bitwise-complement` | Warning | 256-bit complement (`~x`) on a ~254-bit field element — silently wrong. |
| `field-element-arithmetic` | Info | Unvalidated arithmetic that may overflow / underflow in the field. |
| `field-element-comparison` | Info | Comparison after field normalization — surprising semantics. |

## High-priority follow-ups (always escalate)

These map to historically devastating circom bugs:

- `signal-assignment` on a public output → Tornado-class proof malleability. Cross-reference with `unbound-public-signals`.
- `unused-output-signal` on a sub-component whose output is meant to be public → unbound public signal.
- `non-strict-binary-conversion` on inputs that drive arithmetic → field-overflow exploits.
- `unconstrained-less-than` in any access-control or range gate → Dark Forest-class bypass.
- `unconstrained-division` in fee or share computation → divide-by-zero or undefined witness.

## What Circomspect Does NOT Catch

Circomspect runs at the source-AST level. It cannot reason about:

- **Public input binding at the verification key level.** A `signal input` declared on `component main {public [...]}` that is referenced in zero constraints will not be flagged — Circomspect only flags *intermediate* under-constrained signals and *unused outputs* from instantiated templates. For `component main` public-input binding, use the `unbound-public-signals` skill (R1CS-level check).
- **Cross-template semantic mismatches.** "This signal should commit calldata X but commits Y" is a logic bug; Circomspect sees a constraint either way.
- **Trusted-setup correctness.** Whether the right `.zkey` was used, whether the trusted setup is poisoned, whether the verification key matches the deployed verifier — out of scope.
- **On-chain verifier integration.** How `pubSignals[i]` is read by Solidity, whether the on-chain code mirrors the circuit's expectations.
- **Witness-generator-only bugs.** Bugs that surface in proof generation but produce no constraint asymmetry (e.g., an honest-but-broken `<--` formula that a malicious prover could exploit by lying — Circomspect does flag the `<--`, but cannot reason about the formula).

Always combine Circomspect with manual review and the `.r1cs`-level check in `unbound-public-signals`.

## Filtering and Triaging

### Confirmed false positives

Cases where suppressing with `--allow` is appropriate:

- **`side-effect-free-assignment` on intentional anchors.** Pattern: `signal sigSquared; sigSquared <== sig * sig;` exists only to bind `sig` into a constraint. Comment the anchor; suppress per-file or globally with `--allow side-effect-free-assignment` only after every flagged site is confirmed.
- **`bn254-specific-circuit` on a known BN254-only project.** If the trusted setup will only ever target BN254 and the build pipeline enforces it.
- **`overly-complex-function` on a reviewed template.** Style only; suppress after review sign-off.

### Cases where the warning is almost always real

- `signal-assignment` (`<--`) on anything that is *not* literally `sig <-- sig * sig`-shape syntactic work. Default to "this is the bug" and prove otherwise.
- `unused-output-signal` on a template whose output is referenced anywhere off-circuit (returned to the verifier, surfaced to a contract). Almost certainly an unbound public signal.
- `non-strict-binary-conversion` whenever the input came from user-controlled calldata.

### Re-running after fixes

After applying a fix:

```bash
# 1. Capture a baseline before the fix.
circomspect --verbose "$CIRCUIT_ROOT" > circomspect.before.txt 2>&1

# 2. Apply the fix.

# 3. Capture the post-fix state and diff.
circomspect --verbose "$CIRCUIT_ROOT" > circomspect.after.txt 2>&1
diff circomspect.before.txt circomspect.after.txt
```

Expect the specific finding to disappear and no new findings to appear elsewhere. New findings post-fix usually mean the fix moved the bug rather than killing it.

## Parsing the Output

### Stdout shape (warnings)

Circomspect prints one block per finding:

```
warning: <message>
   ┌─ path/to/file.circom:LINE:COL
   │
LN │   <offending source line>
   │   ^^^^^ <span pointer>
   │
help: <suggested fix or context>
```

Group by file → by detector → by line. Deduplicate identical findings on the same span.

### SARIF shape

`--sarif-file` produces a SARIF 2.1.0 document. Key paths:

- `runs[0].results[]` — one entry per finding.
- `runs[0].results[i].ruleId` — the result ID for `--allow`.
- `runs[0].results[i].level` — `error` / `warning` / `note`.
- `runs[0].results[i].locations[0].physicalLocation.artifactLocation.uri` — the `.circom` file.
- `runs[0].results[i].locations[0].physicalLocation.region.startLine` — line number.

Prefer SARIF when integrating into CI or generating a deduplicated report alongside other analyzers.

## Output Format

Group findings by Circomspect's native severity (`Error` / `Warning` / `Info`), then surface the cross-cutting "High-priority follow-ups" list separately so reviewers do not have to re-derive it.

```markdown
## Circomspect Analysis

**Target**: [project path]
**Circomspect Version**: [version]
**Curve**: [BN254 / BLS12-381 / Goldilocks]
**Files Analyzed**: [count]

### High-priority escalations
Findings matching the "High-priority follow-ups" list above (e.g. `signal-assignment` on a public output, `non-strict-binary-conversion` on calldata-driven inputs). Pull from the Errors/Warnings tables below; these need an immediate writeup.

| # | Result ID | Location | One-line | Why escalated |
|---|-----------|----------|----------|---------------|

### Errors
| # | Result ID | Location | One-line | Triage notes |
|---|-----------|----------|----------|--------------|

### Warnings
| # | Result ID | Location | One-line | Triage notes |
|---|-----------|----------|----------|--------------|

### Info (only if `--level info` was used)
[count] `field-element-arithmetic` / `field-element-comparison` findings — typically suppressed during fast triage.

### Suppressed
| Result ID | Justified by | Reason |
|-----------|--------------|--------|

### Summary
- **Errors**: X
- **Warnings**: X
- **Info**: X (or `n/a` if `--level info` not used)
- **Suppressed**: X
- **Escalations**: X (subset of Errors + Warnings)

### Recommended next steps
- [ ] Resolve every escalation before further audit work.
- [ ] Re-run Circomspect after fixes (`circomspect --verbose "$CIRCUIT_ROOT"`).
- [ ] Run the `unbound-public-signals` skill against `component main` public inputs (Circomspect does not check VK-level binding).
```

The "Escalations" table is a *view* over the Errors and Warnings tables, not a separate severity. A finding can appear in both — that is intentional, so the writeup driver and the severity counter agree.

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `circomspect: command not found` | `cargo install circomspect` (requires Rust toolchain). |
| Parser error on a file | Confirm the project compiles with the upstream `circom` compiler first. Circomspect uses iden3's parser — anything circom rejects, Circomspect rejects. |
| Wrong curve flagged everywhere | Pass the correct `--curve`; default is BN254. |
| Anchor pattern flagged as `side-effect-free-assignment` | Either suppress with `--allow` *after* confirming every anchor is intentional, or refactor the anchor to be referenced once more (e.g., feed `sigSquared` into a Poseidon input that is already constrained). |
| Floods of `field-element-*` informational findings | Drop `--level info` unless you specifically want them. |
| Warning persists after the apparent fix | The fix likely lives behind a dead branch (`constant-branching-condition`) or an uninstantiated sub-component. Check the compiled `.r1cs` to confirm the new constraint reached the artifact. |
| Need to ignore a single line, not a class | Circomspect has no in-source `// circomspect:disable` directive (as of the current release). Refactor the offending line or suppress at the project level. |

## Cross-skill references

- `unbound-public-signals` — R1CS-level check for `component main` public inputs that have zero coefficients in the verification key. Catches a class Circomspect cannot see.
- Future circom skills (per the README roadmap) — under-constrained signals, range-check omissions, aliased signals, component reuse traps, trusted-setup contamination — will reuse Circomspect output as a first-pass signal.

## Additional resources

See the plugin-wide shared reference at `plugins/circom-security/references/zk-resources.md` — section "Tooling" for the Circomspect repo and analysis-passes doc, "Canonical write-ups" for the Trail of Bits and Veridise post-mortems, and "Bug catalogs" for the 0xPARC tracker. Cite from there instead of duplicating links here.
