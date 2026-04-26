# Attack scenarios — unbound public signals

Concrete exploit walkthroughs for the unbound-public-signal bug class, plus applicability to non-circom proving frameworks. Read when drafting a finding, writing a PoC, or arguing severity.

## Scenario 1 — Context rewrite (front-running)

**Setup.** A transact circuit declares `context` as a public input whose purpose is to bind calldata (recipient, fees, referrer) to the proof:

```solidity
// On-chain
function transact(Proof calldata p, Params calldata params, Notes calldata notes) external {
    require(p.context() == keccak256(abi.encode(params, notes)));
    verifier.verifyProof(p);
    _execute(params, notes);
}
```

The circuit never constrains `context` — `IC_context = O`.

**Exploit.**
1. Alice constructs a proof with `context = H_A = keccak256(paramsA, notesA)` and broadcasts `transact(p, paramsA, notesA)`.
2. Bob sees the pending tx. He crafts `paramsB` / `notesB` that redirect value to himself, computes `H_B = keccak256(paramsB, notesB)`, and front-runs with `transact(p, paramsB, notesB)`, swapping the `context` slot in `p.pubSignals` to `H_B`.
3. On-chain: `p.context() == H_B` ✓ (Bob controls the value he submitted).
4. Groth16 verifier: `context · IC_context = context · O = O`. The pairing equation is unchanged — it returns `true`.
5. Bob's `paramsB` / `notesB` execute against Alice's proof, draining value to Bob's recipient.

**Severity.** CRITICAL. Direct loss of funds; no privileges required; front-running is the standard MEV gateway.

## Scenario 2 — ASP (Association Set Provider) replay

**Setup.** A privacy pool binds an ASP root hash as a public signal so the circuit can prove the user's note is included in a curated set. The circuit uses the ASP root in a Merkle-inclusion proof — but a new, optional `aspChainId` field is added in a later revision to prevent cross-chain replay. The author forgets to constrain `aspChainId`.

**Exploit.**
1. Alice generates a valid proof on chain A with `aspChainId = 1` (Ethereum mainnet).
2. The attacker replays Alice's proof on chain B (L2 fork) by submitting the same proof with `aspChainId = 10` (Optimism).
3. The L2's on-chain `require(aspChainId == block.chainid)` passes because the attacker controls the submitted value.
4. Groth16 pairing: `aspChainId · IC_aspChainId = 0`. Verifier returns `true`.
5. Alice's withdrawal is replayed on the L2, extracting value from a fork she never intended to touch.

**Severity.** HIGH. Cross-chain replay; loss of privacy (proofs become fungible across chains).

## Scenario 3 — Admin spoofing via unbound role signal

**Setup.** A governance circuit exposes `adminFlag` as a public output — "did this proof assert admin privileges?" — meant to be computed inside the circuit from private witness values. The refactor that moved the `adminFlag` computation to a sub-component left the output signal declared but never bound in the parent template.

**Exploit.**
1. Anyone generates a valid proof for a non-admin operation.
2. At submission, the attacker rewrites `adminFlag = 1` in the pubSignals array.
3. On-chain admin check: `require(proof.adminFlag() == 1)` passes.
4. Groth16 pairing insensitive to `adminFlag`. Verifier returns `true`.
5. Attacker invokes admin-only functions with a proof generated for non-admin context.

**Severity.** CRITICAL. Privilege escalation on the entire governance surface.

## Scenario 4 — Receipt binding bypass

**Setup.** A confidential transfer circuit produces `receiptHash` as a public output, intended to commit the sender-visible receipt (recipient, amount, memo) for off-chain delivery. The circuit computes it via Poseidon inside a sub-component. The sub-component instantiation was moved behind a feature flag during a refactor, leaving the top-level `receiptHash` signal unbound when the flag is off.

**Exploit.**
1. Attacker generates a valid transfer proof with the feature flag off.
2. Attacker submits with a `receiptHash` of their choosing — any digest.
3. Off-chain delivery system indexes the chosen digest, routing the "receipt" to an attacker-controlled destination.
4. Recipient never receives notification; attacker claims the "receipt" was misrouted and disputes the transfer.

**Severity.** MEDIUM-HIGH. Off-chain coordination failure; depending on dispute resolution, may block legitimate withdrawals.

## Scenario 5 — Sub-component output re-exposed via `<--`

**Setup.** A new public output `foo` is added to `component main` to "surface a sub-computation for the on-chain contract." The author writes:

```circom
signal output foo;
foo <-- subComp.foo;
```

`<--` is witness-only — no constraint is emitted. The output is public but unbound.

**Exploit.** Same attack pattern as Scenarios 1–4. Attacker rewrites `foo` in the pubSignals array; the pairing equation is insensitive; on-chain checks against `foo` pass against the attacker-chosen value.

**Severity.** Depends on the on-chain semantics of `foo`. If `foo` controls fund routing — CRITICAL. If it only affects logs — LOW.

## Scenario 6 — Unused-but-declared reserved signals

**Setup.** A v1 circuit declares `version`, `flags`, `reservedA`, `reservedB` as public inputs for forward compatibility. The v1 circuit does not yet consume them inside any constraint. A v2 contract upgrade reads `reservedA` to decide whether to apply a fee discount.

**Exploit.** Users paying the new v2 fee submit proofs generated by the v1 circuit (still accepted by the unchanged verifier key), rewriting `reservedA` to always trigger the discount. Groth16 pairing is insensitive. Fee revenue drains.

**Severity.** HIGH. Long-lived; the contract-upgrade path made a silent assumption about constraint presence that the circuit never guaranteed.

## Cross-framework applicability

The same mechanism — "declared public, but does not appear in a constraint" — exists in every ZK language with separate public-input declaration syntax.

### Plonk-family backends (halo2 / plonky2 / gnark)

Public inputs are typically assigned to specific **instance** or **public-input** columns/wires. A cell declared public but never referenced by a gate is similarly malleable — the verifier's public-input commitment does not constrain it.

The concrete API differs per framework:

- **halo2** — instance column cells must be `copy_advice`'d into an advice column used by a selector-gated gate, or referenced directly in a custom gate. Raw instance cells not tied to a gate are malleable.
- **plonky2** — register public inputs via `builder.register_public_inputs(&[target])`; any `Target` registered without subsequent constraint use is malleable.
- **gnark** — public variables declared via `frontend.Variable` with `gnark:",public"` struct tags must be referenced by `api.AssertIsEqual` or another constraint call in `Define`.

Example — halo2 anchor pattern:

```rust
// Ensure every instance cell appears in at least one constraint
layouter.assign_region(|| "bind_public", |mut region| {
    let val = region.assign_advice_from_instance(
        || "pub", instance_col, 0, advice_col, 0,
    )?;
    // copy_advice forces a permutation constraint into the circuit
    val.copy_advice(|| "anchor", &mut region, anchor_advice_col, 0)?;
    Ok(())
})?;
```

### Halo2 instance columns

Halo2's "instance columns" expose cells directly to the verifier. A cell whose value is never copied into an advice column or used in a selector-gated constraint is unbound. The standard fix is an explicit `copy_advice` or a gate referencing the instance cell.

### Noir

Public witnesses are declared via `pub` in function signatures:

```rust
fn main(x: Field, y: pub Field) {
    // if y is never used in a `constrain` / `assert`, it is unbound
}
```

Noir's compiler emits warnings for fully unused variables, but a `pub` input used only in a `println!` or passed through to a return without a `constrain` is still unbound. Verify via the compiled ACIR / R1CS.

### Groth16 via snarkjs (the original class)

Exactly the class described in SKILL.md. The fix is the `sigSquared <== sig * sig` pattern or any equivalent anchor constraint.

### Key rule across frameworks

*Declaring a signal/witness as public is not the same as using it in a constraint.* Every public input must appear on at least one side of at least one constraint that the prover's witness actually executes at proving time (not a dead branch). Verify via the compiled artifact, not the source.

## PoC template for a finding

A reviewer submitting a finding should include a PoC with this shape:

```js
// pseudocode — snarkjs-flavored
const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    validInputs, wasmPath, zkeyPath
);

// Confirm the original proof verifies.
assert(await snarkjs.groth16.verify(vkey, publicSignals, proof));

// Mutate the suspected-unbound public signal.
const idx = publicSignals.indexOf(originalValue); // or use the .sym index
publicSignals[idx] = "999999999999999999";

// The mutated proof still verifies — this is the bug.
assert(await snarkjs.groth16.verify(vkey, publicSignals, proof));
```

If the final assert passes, the finding is confirmed and the PoC doubles as the exploit.

## Resources For Other Issues

- **0xPARC ZK Bug Tracker** — category "unconstrained signals". https://github.com/0xPARC/zk-bug-tracker
- **Veridise — Unirep audit (Unconstrained Public Signals)**. https://developer.unirep.io/assets/files/VAR_Unirep-fd2248829d28ad53c4c2a01ef87d9015.pdf
- **Trail of Bits — "It pays to be Circomspect"** (Tornado Cash `<--` vs `<==` MiMC bug, October 2019). https://blog.trailofbits.com/2022/09/15/it-pays-to-be-circomspect/
- **Semaphore — `signal dummySquare <== message * message`** anchor pattern (canonical self-bind for a public input the circuit otherwise does not consume). https://github.com/semaphore-protocol/semaphore/blob/main/packages/circuits/src/semaphore.circom
- **RareSkills ZK Book** — comprehensive zk-SNARK / Groth16 / circom reference, including R1CS construction, trusted setup, and circom soundness pitfalls. https://rareskills.io/zk-book

When triaging similar patterns, lean on these precedents for severity framing.
