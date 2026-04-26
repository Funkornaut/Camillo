# Groth16 mechanism — why unbound public signals are malleable

Deep derivation of the math behind unbound-public-signal malleability. Read when explaining the bug to a circuit author, defending a severity rating in review, or confirming the mechanism on a non-obvious case.

## R1CS: every signal is a witness entry

Circom compiles templates to **R1CS** — a list of constraints, each of the form:

```
( a · w ) * ( b · w ) === ( c · w )
```

where `w` is the **witness vector** and `a`, `b`, `c` are per-constraint coefficient vectors. The witness vector has one entry per signal — public, private, intermediate, output, and the constant `1` as the zeroth entry.

For each signal `i`, the compiler records its coefficient across every constraint in three per-signal vectors:

- `A_i` — the coefficients of signal `i` in the `a` vector of every constraint.
- `B_i` — same for `b`.
- `C_i` — same for `c`.

If signal `i` never appears in any constraint, then `A_i = B_i = C_i = 0` (all zero polynomials / zero vectors).

## Trusted setup: from coefficients to verification-key elements

The Groth16 trusted setup turns those per-signal coefficient vectors into **verification-key elements**. For each *public* signal `i`:

```
IC_i = [ ( β · A_i(τ) + α · B_i(τ) + C_i(τ) ) / γ ]_1     ∈ G1
```

where `α`, `β`, `γ`, `τ` are trusted-setup secrets (τ is discarded; α, β, γ survive in the vkey). `[x]_1` denotes `x·G` on the G1 curve. The `/γ` is what makes the pairing equation's `γ`-term balance — it cancels against the `e(·, γ)` pairing during verification, so informal treatments that drop it (including most of this skill's body) arrive at the same conclusion about malleability.

`IC_i` is a single group element — one G1 point per public signal — baked into the verification key at setup time.

If `A_i`, `B_i`, `C_i` are all zero, then:

```
IC_i = [ ( β·0 + α·0 + 0 ) / γ ]_1 = [0]_1 = O  (curve identity)
```

The public signal's verification-key element is the identity point. Every other `IC_j` is a meaningful G1 point, but `IC_i` contributes nothing to the group sum.

## The verifier pairing equation

The Groth16 verifier checks:

```
e(A, B) == e(α, β) · e( Σ_i pubSignal_i · IC_i , γ ) · e(C, δ)
```

where `A`, `B`, `C` are the three proof elements submitted by the prover, and `γ`, `δ` are verification-key elements.

The middle pairing term depends on the public signals only through the scalar-multiplication sum `Σ_i pubSignal_i · IC_i`. Each term in the sum is:

```
pubSignal_i · IC_i = pubSignal_i · [x_i]_1 = [pubSignal_i · x_i]_1
```

This is the *sole* way the verifier incorporates the public signals into the equation. There is no other channel — pub signals do not appear in `A`, `B`, or `C` directly; they only feed this aggregated commitment.

## Why zero-`IC` equals unbounded malleability

For signal `i` with `IC_i = O` (the identity):

```
pubSignal_i · IC_i = pubSignal_i · O = O
```

Scalar multiplication by the identity gives the identity, for any scalar. So the term's contribution to the sum is zero regardless of `pubSignal_i`. The verifier's pairing equation evaluates to the same value whether `pubSignal_i = 0`, `pubSignal_i = 7`, or `pubSignal_i = 99999999`.

The public signal becomes *decorative*: it is named in the proof's public-input list, transmitted in calldata, and visible to on-chain code, but the verifier does not enforce anything about its value.

## Private signals vs public signals

Only *public* signals receive a dedicated `IC_i`. Private signals are bundled into `A` and `C` during proof generation and are never reconstructed by the verifier — the prover commits to their values through the rest of the pairing equation.

As a consequence:
- An attacker **cannot** rewrite a private signal without rebuilding the proof (they lack the witness).
- An attacker **can** rewrite a public signal whose `IC_i = O` with no proof regeneration at all — they simply change the value in the pubSignals array they submit alongside the proof.

This asymmetry is what makes unbound-public-signal bugs so devastating: the attack surface is "edit one number in calldata," not "generate a new proof."

## What makes a signal appear in `A_i`, `B_i`, or `C_i`

Any R1CS constraint referencing the signal in its `a`, `b`, or `c` vector contributes a non-zero coefficient:

- `out <== sig * x` → `sig` appears in `a` (with coefficient 1), `x` in `b`, `out` in `c`. `A_sig ≠ 0`.
- `out <== sig + x` → expressed as `(sig + x) * 1 = out`, so both `sig` and `x` appear in `a`. `A_sig ≠ 0`.
- `sig === expectedValue` → emits the constraint `sig * 1 = expectedValue`, binding `sig`.
- `sigSquared <== sig * sig` → `sig` appears in both `a` and `b`. `A_sig ≠ 0`, `B_sig ≠ 0`.
- `subHasher.inputs[0] <== sig` → emits a constraint `1 · sig = subHasher.inputs[0]`, binding `sig`.

Operations that do **not** emit constraints (and therefore do **not** bind the signal):

- `<--` (witness-only assignment)
- Expressions evaluated at compile time (parameters, `var` declarations)
- Lines inside a zero-iteration `for` loop
- Lines inside `if (c) { ... }` where `c` is a compile-time constant that evaluates to false
- Comments

## Verifying the binding with `.r1cs`

The compiled `.r1cs` artifact exposes the full constraint matrix and per-signal coefficients. A deterministic CI check:

1. Load the `.r1cs` and `.sym` artifacts.
2. Extract the index of every public signal (from `.sym`).
3. For each public-signal index, sum the absolute coefficient across all constraints in the `A`, `B`, `C` matrices.
4. If the sum is zero for any public signal, fail the check.

Libraries: `snarkjs`, `circomlibjs`, `ark-circom`, `r1cs-file`. Any of these can read the artifact format.

This is the gold-standard check — it bypasses any reliance on source-code grepping and directly inspects what the trusted-setup consumed.

### Worked example — snarkjs / r1cs-file shape

The below is a reference sketch of what the check looks like in JavaScript. Adapt to the project's test framework; do not bundle as a standalone script unless the check is being run repeatedly against the same circuits.

```js
// npm i r1cs-file
import { readR1cs } from 'r1cs-file';
import fs from 'fs/promises';

async function findUnboundPublicSignals(r1csPath, symPath) {
    const r1cs = await readR1cs(r1csPath, { loadConstraints: true });
    const symText = await fs.readFile(symPath, 'utf8');

    // `.sym` format:  wireIdx,labelIdx,componentIdx,name
    // Wires 1..nPubInputs are public inputs; wire 0 is the constant 1.
    // snarkjs convention: outputs come before inputs; public inputs after outputs.
    // Count of public wires = r1cs.nOutputs + r1cs.nPubInputs.
    const nPublic = r1cs.nOutputs + r1cs.nPubInputs;
    const publicWireIndices = Array.from({ length: nPublic }, (_, i) => i + 1);

    // .sym lines are: `wireIdx,labelIdx,componentIdx,name`
    // Caveats:
    //  - `wireIdx` may be -1 for signals the compiler optimized away — skip those.
    //  - `name` can contain commas (dotted component paths with generic params),
    //    so a naive split(',') truncates. Use a regex that keeps the tail.
    const publicSet = new Set(publicWireIndices);
    const names = {};
    const symLineRe = /^(-?\d+),(-?\d+),(-?\d+),(.*)$/;
    for (const rawLine of symText.split('\n')) {
        const m = symLineRe.exec(rawLine);
        if (!m) continue;
        const wire = parseInt(m[1], 10);
        if (wire < 0) continue;              // optimized-away
        if (publicSet.has(wire)) names[wire] = m[4];
    }

    // Accumulate per-wire non-zero coefficient counts across A/B/C.
    const counts = Object.fromEntries(publicWireIndices.map((w) => [w, 0]));
    for (const [A, B, C] of r1cs.constraints) {
        for (const mat of [A, B, C]) {
            for (const [wire] of mat) {
                if (counts[wire] !== undefined) counts[wire] += 1;
            }
        }
    }

    const unbound = [];
    for (const wire of publicWireIndices) {
        if (counts[wire] === 0) {
            unbound.push({ wire, name: names[wire] ?? '(unnamed)' });
        }
    }
    return unbound;
}

// Note on `snarkjs r1cs info`: the summary prints non-linear constraint counts
// only. Do not use it to validate binding — linear constraints (e.g. the one
// emitted by `subHasher.inputs[0] <== sig`) count for binding just as much, and
// they only appear when you iterate `r1cs.constraints` directly with
// `loadConstraints: true` as above.
```

Run this against every circuit's compiled artifacts. Any entry in the returned array is a confirmed bug — no manual review needed, no source-code heuristic. If the array is empty, every declared public signal is bound in at least one constraint.

## References

- Groth16 original paper: Groth, "On the Size of Pairing-Based Non-interactive Arguments", EUROCRYPT 2016.
- 0xPARC learning materials: "common circom mistakes" (unconstrained signals).
- Daira Hopwood's notes on Groth16 malleability.
- Veridise: "Unconstrained Signals in Circom" (write-up).
- `snarkjs` source for the verification-key layout (`vkey.json` `IC` array).
