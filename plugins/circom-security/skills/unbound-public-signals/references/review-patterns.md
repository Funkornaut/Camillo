# Review patterns — before/after circom snippets

Concrete code shapes that show the unbound-public-signal bug and the fix. Use these to (a) recognize the bug in context during review, (b) paste into findings as a minimal repro, and (c) suggest a fix in language the circuit author will accept.

Each pattern lists a **bug form** and one or more **fix forms**. The fix is never the only option — anything that forces the signal into at least one R1CS constraint works. The examples below favor the idioms circom authors are most likely to accept in review.

## Pattern 1 — Binding signal that only exists to commit calldata

**Shape.** A public signal like `context` / `contextHash` / `externalCommitment` is declared for the sole purpose of binding off-chain calldata. The circuit itself never consumes the value in any check.

### Bug form

```circom
pragma circom 2.1.0;

template Transact() {
    signal input context;        // binds keccak256(params, notes) off-chain
    signal input merkleRoot;
    // ... private inputs (witness), merkle proof, etc.

    // merkleRoot is used in constraints to verify inclusion.
    // context is NEVER referenced anywhere in the body.
}

component main {public [context, merkleRoot]} = Transact();
```

The compiler accepts this. The verification key has `IC_context = O`. Any value can be submitted in the `context` slot at verification time.

### Fix form (self-bind idiom)

```circom
template Transact() {
    signal input context;
    signal input merkleRoot;

    // ... inclusion proof, note checks, etc.

    // Force context into at least one R1CS constraint.
    signal contextSquared;
    contextSquared <== context * context;
}

component main {public [context, merkleRoot]} = Transact();
```

`contextSquared` is otherwise unused — it exists only to make `IC_context ≠ O`. An inline comment explaining the reason prevents a future refactor from deleting it as "dead code."

## Pattern 2 — Output signal assigned via `<--` instead of `<==`

**Shape.** A sub-component computes a value that should be exposed to the verifier. The main template declares a `signal output` and copies the sub-component's output into it.

### Bug form

```circom
template HashingCircuit() {
    signal input preimage;
    signal output digest;

    component h = Poseidon(1);
    h.inputs[0] <== preimage;

    digest <-- h.out;    // witness-only assignment, emits NO constraint
}

component main = HashingCircuit();
```

`digest` is public (outputs are automatically public), the prover fills it correctly when building the witness, but no constraint ties `digest` to `h.out`. The verifier's `IC_digest = O`. An attacker can rewrite `digest` to any value.

### Fix form

```circom
    digest <== h.out;    // <== emits the constraint `1 · h.out = digest`
```

The only change is `<--` → `<==`. If the original author used `<--` to bypass a compilation error, that error itself is the signal that the constraint structure was wrong — fix the upstream issue, do not mask it with `<--`.

## Pattern 3 — Reserved / forward-compatible public inputs

**Shape.** A v1 circuit declares public inputs meant for future contract features — `version`, `flags`, `reservedA`, `reservedB`. The v1 circuit does not yet use them in any constraint.

### Bug form

```circom
template V1() {
    signal input version;        // for future on-chain feature gating
    signal input flags;          // reserved
    signal input reservedA;
    signal input reservedB;
    signal input amount;

    // ... v1 constraints reference `amount` only.
}

component main {public [version, flags, reservedA, reservedB, amount]} = V1();
```

Every reserved slot is an unbound public signal. If any future contract upgrade ever reads these values from the public-signals array, the attacker controls every read.

### Fix form

Anchor each reserved signal, even though its semantic use is deferred:

```circom
template V1() {
    signal input version;
    signal input flags;
    signal input reservedA;
    signal input reservedB;
    signal input amount;

    // v1 constraints on amount...

    // Anchors so every declared public input is bound in the verification key.
    signal vSq;  vSq  <== version   * version;
    signal fSq;  fSq  <== flags     * flags;
    signal rASq; rASq <== reservedA * reservedA;
    signal rBSq; rBSq <== reservedB * reservedB;
}
```

Alternative: drop the reserved signals from v1 and add them in v2 *with the constraints*, keeping the verification key sealed per version. This is usually the better architecture — forward-compat via "I'll constrain it later" invites exactly this bug class.

## Pattern 4 — Sub-component output forwarded behind a conditional

**Shape.** A public output is computed by a sub-component instantiated inside a conditional branch or a parameterized template. If the parameterization used by `component main` takes the dead branch, the output is declared but never bound.

### Bug form

```circom
template Withdraw(useReceipt) {
    signal input amount;
    signal output receiptHash;

    if (useReceipt == 1) {
        component h = Poseidon(2);
        h.inputs[0] <== amount;
        h.inputs[1] <== 42;
        receiptHash <== h.out;
    }
    // else branch: receiptHash is declared but never assigned/bound
}

component main = Withdraw(0);   // uses the else branch → receiptHash unbound
```

If downstream on-chain code reads `receiptHash` and the `main` is parameterized with `useReceipt = 0`, the attacker chooses `receiptHash` freely.

**Note on reproducing this exact snippet.** Circom's witness generator will fail (not produce a proof) for an unassigned `signal output` — so this form of the bug cannot actually be exploited as-is; the prover cannot generate any proof at all. The shape that *does* ship is: the `else` branch assigns `receiptHash` via `<--` instead of `<==`, or the branch assigns from a sub-component output that itself is unbound. See Pattern 6 for a variant that is actually exploitable end-to-end. Keep this pattern in the review checklist as "outputs declared in every reachable branch? every branch use `<==`?" rather than a standalone exploit.

### Fix form

Either bind in every branch, or remove the output when it is not produced:

```circom
template Withdraw(useReceipt) {
    signal input amount;
    signal output receiptHash;

    if (useReceipt == 1) {
        component h = Poseidon(2);
        h.inputs[0] <== amount;
        h.inputs[1] <== 42;
        receiptHash <== h.out;
    } else {
        receiptHash <== 0;   // explicit zero, constrained
    }
}
```

Or, if the output is not meaningful in the `useReceipt = 0` configuration, produce a separate template variant without the `signal output`. The audit rule: every branch of every `if` / template parameterization that is reachable from `main` must assign every `signal output` and every public `signal input` at least once via `<==` or `===`.

## Pattern 5 — Chain-id / domain-separator binding

**Shape.** A cross-chain-aware circuit exposes `chainId` as a public input so the on-chain contract can verify the proof was generated for the current chain. The circuit declares it but does not use it in any constraint.

### Bug form

```circom
template CrossChainClaim() {
    signal input chainId;
    signal input claimRoot;
    signal input amount;
    // ... constraints on claimRoot, amount; chainId untouched.
}

component main {public [chainId, claimRoot, amount]} = CrossChainClaim();
```

```solidity
// On-chain
require(proof.pubSignals[0] == block.chainid);   // passes against attacker-chosen value
```

A proof generated on chain A with `chainId = 1` is submitted on chain B with the `chainId` slot rewritten to `block.chainid` of B. The verifier ignores the slot; the `require` passes. Cross-chain replay is trivial.

### Fix form

Anchor `chainId` into the constraint set. If the circuit has any hash over tx data, fold `chainId` into it:

```circom
    component domainHash = Poseidon(3);
    domainHash.inputs[0] <== chainId;
    domainHash.inputs[1] <== claimRoot;
    domainHash.inputs[2] <== amount;

    signal expectedDomain;
    expectedDomain <== domainHash.out;
    // Then require that the on-chain contract checks expectedDomain.
```

Or, if there is no existing hash to extend, the self-bind idiom `chainIdSquared <== chainId * chainId` plus the on-chain `require(proof.chainId() == block.chainid)` is the minimum viable fix.

## Pattern 6 — Sub-component inputs that never land in a reachable instance

**Shape.** A signal is "used" by being passed to a sub-component input, but the sub-component is only instantiated when `component main` is parameterized a way that is never used in practice.

### Bug form

```circom
template Deposit(hasFee) {
    signal input amount;
    signal input feeContext;

    component noteHasher = Poseidon(1);
    noteHasher.inputs[0] <== amount;

    if (hasFee == 1) {
        component feeHasher = Poseidon(1);
        feeHasher.inputs[0] <== feeContext;   // the only reference to feeContext
    }
}

component main {public [amount, feeContext]} = Deposit(0);  // hasFee = 0 → feeHasher never instantiated
```

`feeContext` is passed to `feeHasher.inputs[0]`, which would emit a constraint — but only if the instance exists. With `hasFee = 0`, the constraint is never created, and `feeContext` has `IC = O`.

### Fix form

Either always instantiate the hasher (and feed zero to its result if the fee path is off), or anchor `feeContext` at the top level so the reachable main instantiation always binds it:

```circom
template Deposit(hasFee) {
    signal input amount;
    signal input feeContext;

    component noteHasher = Poseidon(1);
    noteHasher.inputs[0] <== amount;

    // Anchor feeContext unconditionally.
    signal feeContextSq;
    feeContextSq <== feeContext * feeContext;

    if (hasFee == 1) {
        component feeHasher = Poseidon(1);
        feeHasher.inputs[0] <== feeContext;
    }
}

component main {public [amount, feeContext]} = Deposit(0);
```

## Pattern 7 — `<==` that gets optimized away by the compiler

**Shape.** A signal is assigned via `<==` to a sub-component input, but the sub-component itself never constrains that input (e.g., an empty template or a template parameterized into no constraints). Rare, but has shipped in the wild.

### Bug form

```circom
template Noop(n) {
    signal input x;
    // template body is empty for n == 0
}

template Wrap() {
    signal input sig;
    component n = Noop(0);
    n.x <== sig;     // looks like a constraint, but Noop(0) never uses x
}

component main {public [sig]} = Wrap();
```

Whether circom's optimizer reduces this to zero-weight is implementation-dependent. To confirm, read the compiled `.r1cs`.

### Fix form

Add an explicit anchor at the calling template level:

```circom
template Wrap() {
    signal input sig;
    component n = Noop(0);
    n.x <== sig;

    signal sigSq;
    sigSq <== sig * sig;
}
```

## Summary — the anchor rule

Every public signal must appear on either side of `<==` or `===` in at least one constraint that the trusted setup actually sees. "Sees" is determined by the compiled `.r1cs`, not the source text. When in doubt:

1. Read the `.r1cs`.
2. If the signal's `A_i`, `B_i`, `C_i` are all zero → the signal is unbound, regardless of what the source looks like.
3. Fix with `sigSquared <== sig * sig` or any other single-constraint reference.
