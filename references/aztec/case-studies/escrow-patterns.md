# Aztec Escrow Audit — Extracted Patterns

Patterns extracted from an internal audit of an Aztec linear vesting escrow contract (aztec-escrow-extensions). These patterns are specific to Aztec's note-based private state model and are likely to recur in any contract that manages private state through note lifecycle operations.

---

## ES-01: Note Destruction Without Recreation Strands Funds

**Severity:** Low

**Essence:** When a function pops (destroys) a note to read its value but only partially consumes the value, failing to recreate the note with the remaining value leaves that state permanently inaccessible. Subsequent operations that depend on finding that note will fail.

**Root Cause:** In the escrow's `clawback` function, the `released_amount_note` is popped and destroyed to read how much the reclaimer can take. If the reclaimer specifies less than the full reclaimable amount, the remaining value has no note to represent it. A second clawback attempt fails because the note no longer exists.

**Aztec-Specific Context:** In EVM, storage is mutable — you read and update a slot. In Aztec private state, reading a value requires consuming (nullifying) the note, then creating a new note with the updated value. Forgetting the "recreate" step is a class of bug unique to UTXO/note-based state.

**Signals:**
- Function pops a note with `pop_notes` or similar
- Function uses only part of the note's value
- No `create_note` call follows with the remainder
- Subsequent calls to the same function or related functions will fail

**Detection Heuristic:**
For every `pop_notes` call, trace whether the full value is consumed. If partial consumption is possible (user-specified amount, conditional logic), verify a new note is created with the remainder. Check all code paths, including early returns.

**Remediation:**
After any partial consumption of a note's value, recreate the note with `value - consumed_amount`. This mirrors the UTXO "change output" pattern.

---

## ES-02: Race Conditions at the Private→Public Boundary

**Severity:** Informational (with design suggestions)

**Essence:** When a private function's proof is generated client-side but validated by the sequencer later, the proven execution path may become stale if another transaction changes state between proof generation and sequencing. This can cause users to accidentally execute "final" operations when they intended non-final ones.

**Root Cause:** In the escrow, if a reclaimer calls `stop_vesting` right before a recipient submits a `claim`, the recipient's proof was computed for the "normal claim" branch. But by the time the sequencer processes it, the vesting is stopped, and the `claim` executes as a final claim (the last one allowed). If the recipient claimed a small amount intending to claim more later, the remaining vested tokens are now locked until the reclaimer calls `clawback`.

**Aztec-Specific Context:** In EVM, the state at execution time is always current. In Aztec, private proofs are generated against a snapshot. The "proven path vs actual path" divergence is a unique class of race condition. Aztec's nullifier system helps prevent some races, but branch selection within a function can still become stale.

**Signals:**
- A function has multiple code paths (if/else branches) with different finality implications
- The branch taken depends on state that can be modified by another party between proof generation and sequencing
- One branch is irreversible (destroys a note, finalizes a claim)

**Detection Heuristic:**
For each function with conditional branches, ask: can another transaction change which branch executes between proof generation and sequencing? If yes, what's the worst case for the user who submitted the proof?

**Remediation:**
Separate irreversible operations into distinct functions (e.g., `claim` vs `final_claim`) so that the user's intent is unambiguous regardless of state changes. The proof for a non-final claim cannot accidentally execute as a final claim.

---

## ES-03: Note Griefing via Dust Notes

**Severity:** Informational

**Essence:** If an attacker can send many tiny-value notes to a contract or user, the accumulation of notes can increase proving costs, slow down note selection, or in extreme cases approach circuit limits for note processing.

**Root Cause:** In the escrow context, if the escrow's token balance is composed of many small notes, proving operations that iterate over them becomes more expensive. The escrow mitigates this by allowing users to specify claim/clawback amounts (so they can select favorable notes) and by the token ordering notes in descending value.

**Aztec-Specific Context:** This is the Aztec analog of EVM storage bloat attacks, but with a twist: note accumulation affects proof generation cost (client-side computation), not just gas. And Aztec has hard circuit limits on how many notes can be processed per call/transaction.

**Signals:**
- Any address can send notes to the target without consent
- Note consumption loops with bounded iteration counts
- No minimum note value enforcement
- Proof generation cost scales with note count

**Detection Heuristic:**
Check whether third parties can create notes for a target address at low cost. Assess the note consumption pattern — does it iterate/recurse? What happens at the circuit limit boundary?

**Remediation:**
- Allow users to control which notes they consume (amount-based selection)
- Order notes by descending value so large notes are consumed first
- Consider minimum note value enforcement
- Provide note consolidation tooling

---

## ES-04: One-Time Setup Misconfiguration

**Severity:** Informational

**Essence:** When contract setup is a one-time operation protected by a nullifier (preventing re-initialization), misconfigured parameters become permanent. Edge case values (zero amounts, zero durations, overflowing timestamps) can lock funds or create degenerate behavior.

**Root Cause:** The escrow's setup is nullifier-protected — once called, it cannot be called again for the same instance. If `total_amount` is 0, critical functions revert in the math library. If `start + duration` overflows, all time-dependent functions break. If `duration` is 0, the contract acts as a timelock instead of a vesting contract.

**Aztec-Specific Context:** In EVM, you can sometimes upgrade or redeploy. In Aztec, nullifier-protected setup means the instance is permanently configured. The private nature of setup also means the funder may not be able to easily verify the parameters before funding.

**Signals:**
- Setup function protected by nullifier (can only be called once)
- No validation of edge case inputs (zero values, overflow potential)
- Funder is expected to verify setup parameters but may not have easy visibility into private state

**Detection Heuristic:**
For every setup/initialization function, enumerate: what happens if each parameter is 0? What happens at max values? Can arithmetic overflow? Is there a way for the funder to verify the configuration before committing funds?

**Remediation:**
- Add explicit validation in setup: non-zero amounts, non-zero duration, overflow checks on `start + duration`
- Document edge case behavior (duration=0 as timelock, etc.)
- Provide view/utility functions to verify setup parameters before funding

---

## ES-05: Constraint Safety in Noir Arithmetic

**Severity:** Informational (safe in this case — documented as a positive pattern)

**Essence:** In Noir/ZK circuits, division operations use unconstrained `__udiv_mod` and then verify correctness via assertions. The safety of such functions depends on proving that only one valid (quotient, remainder) pair satisfies the constraints. If multiple solutions exist, an attacker controlling the witness can choose a favorable one.

**Root Cause:** The escrow's `u256_muldiv` function computes `(a * b) / c` using unconstrained division followed by the assertion `quotient * divisor + remainder == numerator` with bounds `0 <= remainder < divisor` and `0 <= quotient < total_amount`. The proof that this yields a unique solution is: if `Q' != Q`, then `(Q' - Q) * D = R - R'`, but `|R - R'| < D`, so the left side can only be 0, forcing `Q' = Q` and `R' = R`.

**Aztec-Specific Context:** This pattern is unique to ZK circuits. In EVM, the EVM itself computes division deterministically. In Noir, division is done "unconstrained" (outside the circuit) and then the result is verified inside the circuit. If the verification constraints are insufficient, a malicious prover can supply a different quotient/remainder.

**Signals:**
- `__udiv_mod` or similar unconstrained division operations
- Assertions that reconstruct the original equation from quotient and remainder
- Missing or incomplete bounds on quotient and remainder
- Functions that could be copy-pasted into other contexts where bounds assumptions don't hold

**Detection Heuristic:**
For every unconstrained arithmetic operation followed by constraint assertions:
1. Write out the constraint equations
2. Prove uniqueness: given the constraints, can two different (quotient, remainder) pairs satisfy them?
3. Check whether the bounds assumptions are enforced by the calling context or only hold implicitly

**Remediation:**
- Always constrain both quotient and remainder bounds explicitly
- Document assumptions so copy-pasters understand the required invariants
- Consider renaming utility functions to reflect their constraints (e.g., `muldiv_bounded` instead of generic `u256_muldiv`)

---

## ES-06: Privacy Analysis Checklist for Escrow-Type Contracts

**Severity:** N/A (audit methodology)

**Essence:** A systematic approach to checking privacy in Aztec escrow/vesting contracts, extracted from the audit's positive findings.

**What Was Checked and Why:**

| Area | Check | Why It Matters |
|---|---|---|
| Key sharing | Uses `emit_event_in_private` for encrypted log emission | Keys shared in plaintext would leak to blob observers |
| Event recipients | Only shared with intended `recipient` and `reclaimer` | Over-sharing keys gives unauthorized parties access |
| Public vs private flow | Only timestamp checks go through public Router | Every public call is a potential privacy leak |
| Reclaimer observability | Reclaimer can infer when recipient claimed by observing `released_amount` note updates | Privacy tradeoff inherent to the design |
| Token interaction | All token operations done in private | Public token transfers would reveal amounts and parties |
| Authwit absence | No authorization keys means no authwit-based impersonation | Escrow contract can't be impersonated via authwit |

**Detection Heuristic:**
For escrow-type contracts, walk through this checklist:
1. How are keys/secrets shared? (must be encrypted)
2. Who receives the encrypted events? (must be only authorized parties)
3. What goes through the public Router? (minimize public surface)
4. Can one party observe the other's actions? (document tradeoffs)
5. Are token operations private? (flag any public token transfers)
6. Is authwit/authorization properly scoped? (check for impersonation paths)
