---
name: unbound-public-signals
description: Detects Groth16 proof-malleability bugs caused by circom public signals that never appear in any R1CS constraint, producing zero-weight verification-key elements the verifier ignores. Covers `signal input` declarations in `component main {public [...]}`, `signal output` public signals, binding signals that commit calldata (context, receiptHash, recipient), sub-component indirection traps, conditional references inside zero-iteration loops, and `<--` witness-only misuse. Use when auditing circom circuits, reviewing new public inputs, verifying context/binding signals against calldata, or confirming a new or modified verification key actually constrains every declared public input.
---

# Unbound Public Signals (Groth16 Malleability)

Detect circom public signals that compile into zero-weight verification-key elements, so the verifier accepts *any* value for those signals. Public without being constrained equals malleable.

Follow this skill whenever a circom circuit declares new public inputs — especially "binding" signals whose only purpose is to commit calldata (context, recipient, feeCommitment, receiptHash, chainId, nonce, etc.). These are the signals most likely to ship unbound.

## Core mechanism (why unbound signals break)

Every circom signal corresponds to one entry in the R1CS witness vector. The trusted setup produces one verification-key element `IC_i` per *public* signal:

```
IC_i = [ ( β·A_i + α·B_i + C_i ) / γ ]_1
```

`A_i`, `B_i`, `C_i` are the signal's coefficient vectors across every R1CS constraint. The `/γ` normalization cancels against the `γ` in the pairing equation — elide it in informal writing, keep it in rigorous writeups. The verifier pairing check evaluates:

```
e(proof.A, proof.B) == e(α, β) · e( Σ_i pubSignal_i · IC_i , γ ) · e(proof.C, δ)
```

If a public signal appears in **zero** constraints, then `A_i = B_i = C_i = 0`, so `IC_i = [0]_1` (the curve identity). The term `pubSignal_i · IC_i = 0` **regardless of the signal's value** — the verifier accepts the proof for any number supplied in that slot.

For the full R1CS / witness-vector / pairing-equation derivation, see `{baseDir}/references/groth16-mechanism.md`.

## The canonical attack: proof replay with slot rewrite

```
1. Alice builds a valid proof with context = H_A = keccak256(paramsA, notesA).
2. Alice broadcasts transact(proof, paramsA, notesA).
3. Bob sees the tx in mempool. He computes H_B = keccak256(paramsB, notesB)
   where paramsB redirects value to himself.
4. Bob front-runs with transact(proof, paramsB, notesB) — reusing Alice's proof —
   and rewrites the `context` entry in the pubSignals array to H_B.
5. On-chain binding check: _proof.context() == H_B  ✓
6. Groth16 verifier pairing: context · IC_context = context · 0 = 0  ✓
7. Bob drains Alice's withdrawal.
```

Bob cannot mutate any *private* signal — that would require Alice's witness. But a public signal with `IC_i = 0` is a free slot: Bob can rewrite it to anything and the pairing equation still holds.

For the full attack catalog (ASP replay, admin spoofing, receipt binding, chain-id stripping) and cross-framework variants (Plonk, Halo2, Noir), see `{baseDir}/references/attack-scenarios.md`.

## The canonical fix

Any single constraint referencing the signal closes the bug. The idiomatic circom pattern:

```circom
signal sigSquared;
sigSquared <== sig * sig;
```

This emits one R1CS constraint with `sig` in both the `a` and `b` coefficient vectors, so `IC_sig` becomes a real G1 point. `sigSquared` is never read again — it is a syntactic anchor, not a semantic value. Squaring is the cheapest self-binding operation; hashing, summing, or passing into any sub-component via `<==` all work equally well.

Usually this idiom is unnecessary — public signals are already consumed by legitimate constraints (e.g., `stateRoot === merkleProof.out`). The trick is specifically for **binding signals the circuit does not otherwise consume** — contextual metadata whose only purpose is to bind calldata against the proof.

## Detection workflow

For each `component main` entry point:

### Step 1 — Enumerate public signals

A signal is public iff any of these hold:
1. Named in the `{public [...]}` list on the `component main` declaration.
2. Declared with `signal output` (outputs are automatically public in Groth16).

Grep (replace `$CIRCUIT_ROOT` with the actual circuit directory for the target repo):

```bash
grep -rn --include='*.circom' 'component[[:space:]]*main' "$CIRCUIT_ROOT"
grep -rn --include='*.circom' '^[[:space:]]*signal[[:space:]]\+output' "$CIRCUIT_ROOT"
```

Note: the `{public [...]}` declaration can span multiple lines — if the initial grep misses a `component main` that uses newlines inside the braces, re-run with the file contents joined (`tr '\n' ' ' < file.circom | grep -oE 'component[[:space:]]+main[^;]*'`).

### Step 2 — Check each public signal is bound

For each public signal `S`, confirm at least one occurrence where `S` appears on either side of `<==` or `===`, either directly in the template body or passed into a sub-component input (sub-component wiring like `hasher.inputs[0] <== S` *does* emit a constraint, so it counts).

Ad-hoc grep sweep — run once per signal:

```bash
# All lines with a constraint operator, filtered to mentions of the signal,
# line comments stripped. Zero hits = potential bug.
# Using `find`+`xargs` avoids `**` glob expansion surprises (bash `globstar`
# is off by default — a literal `**/*.circom` silently only matches one level).
find "$CIRCUIT_ROOT" -type f -name '*.circom' -print0 \
  | xargs -0 grep -n -E '<==|===' \
  | sed 's|//.*$||' \
  | grep -w "$SIGNAL_NAME"
```

When auditing a circuit with several public signals, automate this ad-hoc: extract the list between `{public [...]}` plus every `signal output` on `component main`, then loop the grep above over each name. If the same audit is being repeated, write a throwaway helper against the specific project layout — the grep shape is short enough not to need a bundled script.

Any signal with zero hits is either (a) the bug, or (b) a false positive from indirect binding (investigate manually — see Step 3). For deterministic confirmation that bypasses source-code grepping altogether, parse the compiled `.r1cs` artifact — see the `r1cs`-inspection subsection of `{baseDir}/references/groth16-mechanism.md`.

### Step 3 — Rule out false positives

A `NO BINDING` hit is not automatically a confirmed bug. Verify manually:

- **Sub-component instantiation**: A signal passed to a sub-component via `component.input <== S` is bound — but only if that sub-component is actually instantiated inside a reachable path. Confirm every `component inst = Template(...)` is reachable from `main`.
- **Loop boundaries**: A reference inside `for (var i = 0; i < N; i++)` is unbound when `N = 0`. Check every parameterization used by `component main` and every sub-component instantiation.
- **`<--` only**: The `<--` operator assigns a witness value without emitting a constraint. If `S` is only referenced via `<--`, treat it as unbound — the grep above should not report these as binding, but double-check.
- **Comment-only references**: `// S` and `/* S */` add nothing to R1CS and should not count.
- **Dead conditionals**: `if (mode == 1) { ... S ... }` inside a template parameterized such that `mode != 1` in the `main` instantiation.

### Step 4 — Confirm the bug (prove malleability)

The deterministic way:

1. Compile the circuit and parse the `.r1cs` artifact.
2. For the suspected-unbound public signal, extract its `A_i`, `B_i`, `C_i` coefficient vectors.
3. If all three vectors are entirely zero → confirmed unbound.

The empirical way (useful for PoC in a finding):

1. Build a valid proof for any legal input set.
2. Mutate *only* the suspected-unbound public signal in the pubSignals array.
3. Submit the mutated pubSignals with the original proof A/B/C.
4. Assert the on-chain verifier returns `true`.

If the verifier accepts a mutated value, the bug is confirmed and the PoC doubles as the exploit.

## High-risk signal categories

Where unbound signals have historically shipped:

| Pattern | Why risky |
|---|---|
| `context`, `contextHash`, `receiptHash`, `externalCommitment` | Pure binding signals. No circuit logic cares about the value — only on-chain code does. Easy to forget the self-bind. |
| Signals added in a later revision | Reviewers miss whether a new public input was actually used, especially when added alongside an on-chain verification change. |
| Signals passed through but never consumed | `signal input fee; /* reserved for future use */` — the TODO becomes exploitable. |
| Conditional references | References inside templates parameterized such that the reference is dead in the `main` instantiation. |
| Auxiliary/metadata inputs | `chainId`, `nonce`, `version` declared public "for the verifier to inspect" but never cross-checked inside the circuit. |
| Sub-component outputs re-exposed | `signal output foo <-- subComp.foo;` (note `<--`) — declares public but does not constrain. |

## Quick detection checklist

- [ ] Every signal in `component main {public [...]}` has at least one `<==` or `===` reference in a reachable code path.
- [ ] Every `signal output` on `component main` has at least one assignment that binds it.
- [ ] No public signal is referenced *only* via `<--`.
- [ ] No public signal is referenced *only* inside a `for` loop whose upper bound can be zero for the parameterization used by `main`.
- [ ] "Binding" signals (context, receiptHash, externalCommitment) have an explicit anchor constraint such as `sigSquared <== sig * sig`.
- [ ] Signals added in the most recent revision were diff-reviewed specifically — a new public input without a corresponding constraint addition is a red flag.
- [ ] Where possible, the `.r1cs` artifact was parsed to confirm every public signal has a non-zero coefficient vector.

## Severity classification

| Scenario | Severity |
|---|---|
| Unbound public signal binds value-flow calldata (context, recipient, fee) → proof replay with value redirection | **CRITICAL** |
| Unbound public signal is the sole replay-protection nonce → replay across epochs/txs | **HIGH** |
| Unbound public signal binds chain-id / domain separator → cross-chain replay | **HIGH** |
| Unbound public signal is used only for off-chain indexing / logging → no on-chain consequence | **LOW / INFO** |
| Bound signal, but the on-chain contract never checks its value | Not this skill — an on-chain bug. See `evm-security:input-arithmetic-safety`. |

## Rationalizations to reject

- "The signal is public, so the verifier sees its value" → The verifier reads the value from calldata, but does not *constrain* it unless `IC_i ≠ 0`. Public ≠ bound.
- "The signal is checked in the on-chain contract" → Off-circuit checks do not bind the value into the proof. An attacker rewrites the pubSignals entry and the on-chain check passes against the rewritten value, not the original.
- "We hash it into `context` before submitting" → Only helpful if `context` itself is bound inside the circuit. Otherwise the attacker rewrites `context` to any value.
- "The compiler would warn us" → circom emits no warning for unconstrained public signals. Compilation succeeds; proofs generate; verification accepts the mutated slot.
- "It's too deep in a sub-component for the bug to apply" → Depth is irrelevant. If a public signal's coefficient vectors across the full compiled circuit are all zero, its IC element is zero.
- "We added `sigSquared <== sig * sig` somewhere" → Confirm it lives in the compiled constraint set, not behind a dead `if` or an uninstantiated sub-component. Read the `.r1cs` to verify.
- "This is a `<--` so it's fine" → `<--` is the opposite of fine. It assigns the witness without emitting a constraint — the cause of the bug, not a protection.

## Applicability beyond circom

The same failure mode exists in other proving backends:

- **Plonk / Halo2 backends** — public signals must appear in constraints; lookup-only references sometimes do not bind.
- **Halo2 instance columns** — a cell declared public but unused in constraints is similarly malleable.
- **Noir** — public witnesses bound only via `constrain` statements; declarations alone do not constrain.

Anywhere the language separates "declare public input" from "use in a constraint," apply the same check. See `{baseDir}/references/attack-scenarios.md` for framework-by-framework guidance and example fixes.

## Additional resources

### Reference files

- **`references/groth16-mechanism.md`** — R1CS, witness vector, trusted setup, pairing-equation derivation, and the deterministic `.r1cs`-inspection check. Read when explaining *why* the bug exists in a finding writeup, when defending a severity rating, or when discussing fixes with circuit authors who dispute the mechanism.
- **`references/attack-scenarios.md`** — Full exploit catalog: context-rewrite front-running, ASP replay, admin spoofing, receipt binding, chain-id stripping, reserved-signal upgrade bypass, and cross-framework variants in Plonk / Halo2 / Noir. Includes a PoC template.
- **`references/review-patterns.md`** — Before/after circom snippets for the common shapes of this bug: binding `context`, chain-id anchoring, `<--` vs `<==` on re-exposed sub-component outputs, reserved/forward-compatible signals, and output-signal wiring through conditional sub-components.
