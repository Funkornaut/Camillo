# Aztec Limitations & Circuit Constraints

This documents known insecurities and hard design constraints in the Aztec stack. Separated into two categories: things that will be fixed (known insecurities) and things that are inherent to the architecture (design constraints).

---

## Known Insecurities

These are acknowledged issues with plans to resolve. An auditor should be aware of them but should not treat them as novel findings — they are known. However, contracts that _depend_ on these being fixed are vulnerable until they are.

### msg_sender Leaked on Private→Public Calls

**Status:** Known, mitigation patterns exist but are not default behavior.

When a private function calls a public function, `msg_sender` is set to the private caller's address and is publicly visible. There is no way to make a private→public call without leaking the caller.

**Audit relevance:** Any contract that makes private→public calls and expects caller anonymity is broken by design today. Check whether the contract's security model depends on msg_sender being hidden.

**Additional quirk:** The initial `msg_sender` is `-1`, which can cause issues for contracts that use msg_sender in access control or accounting without checking for this sentinel value.

### Under-Constrained Circuits

**Status:** In development. Complex circuits are not yet fully constrained.

Sound proofs require fully constrained circuits. Under-constrained circuits mean a malicious prover could generate valid proofs for invalid state transitions.

**Audit relevance:** Do not assume that "proven by a ZK circuit" means "correctly constrained." If a contract's security depends on the correctness of a circuit that is still under development, flag it.

### No Private Data Authentication

**Status:** Authorization layer planned.

Any app can request and receive any private user data relating to any other private app. There is no access control on private data queries.

**Audit relevance:** Contracts cannot assume their private state is only readable by authorized parties at the app/PXE level. A malicious app running in the same PXE could read another contract's private notes.

### No Bytecode Validation

**Status:** Planned for implementation.

The PXE does not validate that executed bytecode matches the user's intended function signature and contract address.

**Audit relevance:** Malicious bytecode could read private data from another contract and emit it publicly. Any security model that assumes "only my contract's bytecode touches my private state" is not yet enforceable.

### Insecure Hashes

**Status:** Full assessment planned with rigorous domain separation.

Hash functions used in the protocol may lack proper domain separation.

**Audit relevance:** Hash collision attacks and cross-domain hash confusion may be possible. Flag any security-critical logic that depends on hash uniqueness or domain separation.

### No Privacy-Preserving Node Queries

**Status:** Research underway.

All queries to third-party nodes leak information. There is no mechanism for private data retrieval.

**Audit relevance:** Any contract design that assumes users run their own nodes is impractical. Designs that require frequent node queries (e.g., polling for state changes) leak more information than designs with infrequent queries.

---

## Design Constraints: Circuit Limits

Due to the rigidity of zk-SNARK circuits, there are hard upper bounds on computation and data per function call and per transaction. These are not bugs — they are architectural limits, similar to Ethereum's gas limits.

### Per-Call Limits

| Resource | Limit |
|---|---|
| Note hashes (new notes created) | 16 |
| Nullifiers (notes consumed) | 16 |
| Private call stack depth | 8 |
| Enqueued public calls | 32 |
| L2→L1 messages | 8 |
| Private logs | 16 (= note hashes) |
| Contract class logs | 1 |
| Note hash read requests | 16 |
| Nullifier read requests | 16 |
| Key validation requests | 16 (= private logs) |

### Per-Transaction Limits

| Resource | Limit |
|---|---|
| Note hashes | 64 (2^6) |
| Nullifiers | 64 (2^6) |
| Private call stack depth | 16 |
| Enqueued public calls | 32 |
| Public data update requests | 63 (64 total minus 1 protocol fee update) |
| Public data reads | 64 |
| L2→L1 messages | 8 |
| Private logs | 64 (= note hashes) |
| Contract class logs | 1 |
| Note hash read requests | 64 |
| Nullifier read requests | 64 |

### Tree Heights (Capacity Limits)

| Tree | Height | Implications |
|---|---|---|
| Note hash tree | 42 | ~64 notes/tx, 15 tps, for 100 years |
| Public data tree | 40 | ~16 updates/tx, 15 tps, 100 years |
| Nullifier tree | 42 | Same as note hash tree |
| L1→L2 message tree | 36 | 1024 messages per checkpoint, 72s per checkpoint, 100 years |
| Archive tree | 30 | 4-second blocks for 100 years |
| Function tree | 7 | Max 128 private functions per contract |

### Audit Relevance of Circuit Limits

**Call stack overflow:** Deeply nested private function calls can accumulate side-effects that exceed per-transaction limits. The transaction becomes unprovable (silently fails at proof generation, not at runtime).

**What to check:**
- Functions with dynamic-length loops that create notes or nullifiers — could they exceed the 16 per-call or 64 per-tx limit?
- Deeply nested call chains — does the total side-effect count across all nested calls stay within tx limits?
- Contracts with many state transitions per operation — are they close to the per-tx ceiling?
- Functions that enqueue many public calls — the 32 per-tx limit applies to the total across all private functions in the tx

**Key difference from EVM:** On Ethereum, exceeding gas limits reverts the transaction visibly. On Aztec, exceeding circuit limits makes the transaction unprovable — the user's PXE simply cannot generate a proof. This is a silent failure mode that may not be caught during development if test cases don't exercise worst-case paths.

---

## Transaction Phase Model

Aztec transactions execute in three sequential phases, enforced by the kernel:

1. **Setup (non-revertible)** — Fee payment / paymaster logic. If this fails, tx is never included in a block.
2. **App (revertible)** — User's application call. Failures revert but fee is still paid.
3. **Teardown (revertible)** — Cleanup callbacks (refunds, etc.). Runs on the sequencer (public).

**Key attributes:**
- `#[allow_phase_change]` — Opts out of automatic kernel validation that prevents phase transitions. Required on any function that calls `end_setup()`. Renamed from the older `#[nophasecheck]`.
- `set_as_teardown(fn)` — Registers a callback for the teardown phase. Does NOT execute the function — just registers it. The registered function runs after the app phase completes.
- `set_as_fee_payer()` — Commits the contract as the transaction's fee payer.
- `end_setup()` — Transitions from setup to app phase.

**Audit relevance:** Functions with `#[allow_phase_change]` are security-critical — they control fee commitment and phase transitions. Review the order of operations carefully: balance deductions, nullifier pushes, and fee commitments should happen before `end_setup()`.

---

## Noir Overflow/Underflow Behavior

Noir reverts on integer overflow and underflow by default — there is no silent wrapping like in unchecked Solidity. Both unsigned and signed integer arithmetic (add, subtract, multiply) will produce an error if the result exceeds the type's range.

**Key difference from Solidity:** No `unchecked` block equivalent. All arithmetic is checked unless explicitly using wrapping methods: `wrapping_add()`, `wrapping_sub()`, `wrapping_mul()`.

**Audit relevance:** Subtraction in public teardown functions (e.g., `max_gas_cost - transaction_fee`) will revert if the result would underflow. Unlike Solidity where you might check for unchecked blocks, in Noir the risk is that a revert in the wrong place (like teardown) has worse consequences than a silent zero.

---

## DelayedPublicMutable Gotchas

Aztec's `DelayedPublicMutable<T, INITIAL_DELAY>` state variable enforces time-delayed value changes for privacy and security. Key audit-relevant behaviors:

- **Overwrite/cancel:** Only one value change can be pending. A new `schedule_value_change()` call replaces any prior pending change. This means the current owner can always cancel a pending ownership transfer by calling `schedule_value_change(self)`.
- **Delay changes:** `schedule_delay_change()` applies increases immediately but delays decreases by the delta. Setting initial delay to 0 and increasing in the constructor is a valid pattern for avoiding deployment-time lockout.
- **Time source:** Uses `self.context.timestamp()` (seconds), not block numbers.
- **Storage cost:** `SSTORE` invoked `2 * N + 2` times where N is the packed length of T.

---

## Source

Constants defined in: `noir-projects/noir-protocol-circuits/crates/types/src/constants.nr`

These constants are not finalized and may change before mainnet. However, they will not be increased dramatically — the circuit constraint system imposes real upper bounds.
