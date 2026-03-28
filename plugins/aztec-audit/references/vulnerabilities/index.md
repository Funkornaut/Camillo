# Aztec Vulnerability Checklist

Concrete audit checklist for Aztec.nr smart contracts. Each item describes what to look for, why it matters, and how to detect it. Derived from the Aztec docs security considerations, known limitations, and real audit findings. See [case-studies/](../case-studies/index.md) for detailed examples of these patterns in practice.

---

## Privacy Leakage

### PL-01: Private→Public Argument Exposure

**What:** A private function passes sensitive data as arguments to a public function.

**Why it matters:** All arguments to public functions are publicly visible on-chain. Users may not realize that data they consider private is being broadcast.

**Detection:**
- Find all calls from private functions to public functions
- Check each argument: does it contain user balances, addresses, amounts, or other sensitive data?
- Check whether `msg_sender` is used downstream in the public function (it is always leaked)

**Severity guide:** High if the leaked argument directly identifies users or reveals financial information. Medium if it leaks operational metadata. Low if the data was already public.

### PL-02: Unencrypted Event Emission from Private Context

**What:** A private function emits unencrypted logs.

**Why it matters:** Unencrypted log names and arguments are publicly visible, defeating the purpose of private execution.

**Detection:**
- Search for unencrypted log emissions in private functions
- Check whether the log contents reveal information the user expects to be private

### PL-03: L2→L1 Message Content Exposure

**What:** A private function sends an L2→L1 message containing sensitive information.

**Why it matters:** The entire L2→L1 message content and the resulting L1 execution are publicly visible.

**Detection:**
- Find all L2→L1 message sends from private functions
- Audit the message content for sensitive data (amounts, addresses, identifiers)

### PL-04: Internal Public Function Call Leaks Contract Identity

**What:** A private function calls an internal public function on the same contract.

**Why it matters:** The fact that the call originated from a private function of that specific contract is trivially deducible. If the contract is an account contract, this identifies the transactor.

**Detection:**
- Find private functions that call public functions on `self` / the same contract
- Assess whether revealing the contract address compromises user privacy

### PL-05: Unique Transaction Fingerprint

**What:** A private function produces a unique combination of side-effects that distinguishes it from all other functions on the network.

**Why it matters:** If a function always produces exactly N note hashes, M nullifiers, and K public calls, and no other function produces that exact combination, then every invocation is identifiable regardless of encryption.

**Detection:**
- Count the side-effects produced by each private function (note hashes, nullifiers, encrypted log bytes, public calls, L2→L1 messages)
- Compare against common patterns — is this fingerprint likely shared by other functions?
- Flag functions with unusual or highly specific side-effect counts

**Note:** Privacy sets are not yet implemented. This is a real risk today.

### PL-06: Timing Correlation

**What:** The contract's usage pattern creates predictable timing that can correlate transactions.

**Why it matters:** Regular timing patterns (e.g., automated reactions, scheduled operations) allow observers to link transactions to identities or behaviors.

**Detection:**
- Consider the expected usage flow: does the contract design encourage automated or timed responses?
- Check whether a private action is always followed by a predictable public action

### PL-07: Message Consumption Pattern Leakage

**What:** A private function consumes a public→private message in a way that reveals the consumer.

**Why it matters:** The timing and pattern of message consumption can link the consumer to the original public message sender.

**Detection:**
- Find private functions that consume L1→L2 or public→private messages
- Check whether the consumption timing or pattern is predictable

---

## State & Execution Safety

### SE-01: msg_sender Sentinel Value (-1)

**What:** Code uses `msg_sender` without checking for the initial sentinel value of `-1`.

**Why it matters:** The initial `msg_sender` before any call context is established is `-1`. Contracts using `msg_sender` for access control or accounting without handling this value may behave unexpectedly.

**Detection:**
- Find all uses of `msg_sender` in the contract
- Check whether there is validation against the `-1` sentinel value
- Especially critical in access control modifiers and balance accounting

### SE-02: Circuit Limit Overflow

**What:** A function or call chain can exceed per-call or per-transaction circuit limits.

**Why it matters:** Exceeding limits makes the transaction unprovable — a silent failure. The PXE cannot generate a proof, and the user gets no on-chain revert or error message.

**Detection:**
- Count note hashes, nullifiers, and other side-effects produced per function call (limit: 16 each)
- Trace nested call chains and sum total side-effects across all calls (limit: 64 per tx)
- Check for dynamic-length loops that create notes or nullifiers — can they exceed bounds?
- Check total enqueued public calls across all private functions in a tx (limit: 32)

**Key difference from EVM:** This is a silent failure, not a revert. Test cases may not catch it if they don't exercise worst-case inputs.

### SE-03: Deeply Nested Call Stack Exhaustion

**What:** A chain of nested private function calls exceeds the private call stack depth.

**Why it matters:** Per-call stack limit is 8, per-transaction is 16. Complex composable protocols can exceed this.

**Detection:**
- Map the call graph of private functions
- Find the maximum depth of nested private calls from any entry point
- Check whether dynamic dispatch or callbacks can create deeper-than-expected call chains

### SE-04: Private Data Exfiltration via Malicious Bytecode

**What:** A contract's security model assumes its private state is only accessible to its own bytecode.

**Why it matters:** Bytecode validation is not yet implemented. A malicious contract running in the same PXE could read private data from another contract and emit it publicly.

**Detection:**
- Check whether the contract's threat model assumes private state isolation at the bytecode level
- Flag any design that depends on "only my functions can see my notes" — this is not yet enforceable

### SE-05: Hash Collision / Domain Separation Issues

**What:** Security-critical logic depends on hash uniqueness or proper domain separation.

**Why it matters:** The protocol's hash functions do not yet have rigorous domain separation. Collisions or cross-domain confusion may be possible.

**Detection:**
- Find uses of hashing in the contract (note commitments, nullifier derivation, storage slots)
- Check whether any security property depends on hash collision resistance across different domains
- Flag any custom hashing that doesn't follow established patterns

---

## Note Lifecycle Safety

### NL-01: Note Destruction Without Recreation (Stranded Funds)

**What:** A function pops (destroys) a note to read its value, partially consumes the value, but does not create a new note with the remainder.

**Why it matters:** In Aztec, reading private state requires consuming the note. If only part of the value is used and no "change note" is created, the remaining value is permanently inaccessible. Subsequent operations that depend on finding that note will fail.

**Detection:**
- Find every `pop_notes` / note destruction call
- Trace whether the full note value is consumed or only part of it
- If partial consumption is possible (user-specified amount, conditional paths), verify a new note is created with the remainder
- Check all code paths including early returns and error handling

**Severity guide:** High if the stranded value is user funds. Medium if it's metadata that blocks further operations. See [ES-01](../case-studies/escrow-patterns.md#es-01-note-destruction-without-recreation-strands-funds).

### NL-02: Note Poisoning / Dust Note DoS

**What:** An attacker floods a target address with many tiny-value notes, causing the target's private operations to fail when note selection exceeds circuit or gas limits.

**Why it matters:** Private balance operations must iterate over notes until the target amount is satisfied. With many dust notes, the iteration count explodes, potentially exceeding per-call or per-transaction circuit limits. This is a silent failure — the transaction becomes unprovable.

**Detection:**
- Can third parties create notes for a target at low cost and without consent?
- What is the note consumption pattern? (iteration count, recursion depth, per-call caps)
- Are notes ordered by value? (descending order mitigates — large notes consumed first)
- Is there a minimum note value enforcement?
- What happens when the note set exceeds iteration bounds? (revert vs unprovable)

**Severity guide:** Medium if the victim can self-recover via note consolidation. High if recovery is prohibitively expensive or impossible. See [TV-06](../case-studies/token-vault-patterns.md#tv-06-note-poisoning-denial-of-service).

### NL-03: One-Time Setup Misconfiguration (Nullifier-Protected Init)

**What:** A setup function protected by a nullifier (preventing re-initialization) does not validate edge-case inputs, making misconfiguration permanent.

**Why it matters:** Once the nullifier is emitted, the setup cannot be re-run. Zero amounts, zero durations, overflowing timestamps, or incorrect addresses become permanent and may lock funds.

**Detection:**
- Find initialization functions protected by nullifiers
- For each parameter: what happens if it's 0? At max value? Can arithmetic overflow?
- Is there a way for the funder to verify configuration before committing funds?
- Can the contract be abandoned/migrated if misconfigured?

**Severity guide:** Medium-High if misconfiguration locks funds with no recovery path. See [ES-04](../case-studies/escrow-patterns.md#es-04-one-time-setup-misconfiguration).

---

## Private→Public Execution Safety

### PE-01: Nonce Reuse Leaking Private Fields

**What:** A hybrid (private→public) function reuses the same nonce across both domains, allowing an observer to brute-force the hidden field(s) by computing candidate authwit nullifiers and checking existence in the nullifier tree.

**Why it matters:** If only one argument is private (e.g., `to` address) and the rest are publicly observable, the search space for the hidden field is tractable. An attacker can iterate over candidate addresses and check `nullifier_exists` to find a match.

**Detection:**
- Find hybrid functions that enqueue public calls from private context
- List all arguments: which are public? Which are private?
- Is the same `_nonce` used in both public and private components?
- How many fields are private? If only 1-2, is the candidate set feasible to enumerate?
- Can `nullifier_exists` be queried from external contracts?

**Severity guide:** Medium if it leaks a single address. High if predictable nonces enable reconstruction of financial history across multiple transactions. See [TV-03](../case-studies/token-vault-patterns.md#tv-03-nonce-reuse-leaks-private-fields-via-nullifier-brute-force).

### PE-02: CEI Violations in Public Functions

**What:** Public functions perform external calls (token transfers) before updating internal state (burn/mint shares, update supply), enabling reentrancy.

**Why it matters:** Aztec public functions execute on the sequencer and are vulnerable to reentrancy in the same way as EVM. If hook tokens (ERC-777 equivalents) emerge on Aztec, CEI violations become exploitable.

**Detection:**
- For every public function that calls an external contract, map the order of operations
- Is the external call before or after state updates (balance changes, supply changes)?
- Is there a reentrancy guard?
- Can the external contract execute arbitrary code? (token hooks, callbacks, authwit patterns)

**Severity guide:** Critical if exploitable with existing token implementations. High if exploitable only with hook tokens that don't yet exist on Aztec. See [TV-02](../case-studies/token-vault-patterns.md#tv-02-cei-violations-enable-reentrancy-via-token-hooks).

### PE-03: Proof Staleness / Branch Race Conditions

**What:** A private function's proof is generated against a state snapshot, but another transaction changes state between proof generation and sequencing, causing the proven branch to become incorrect.

**Why it matters:** If a function has branches with different finality implications (e.g., "normal claim" vs "final claim"), the user may accidentally execute an irreversible operation.

**Detection:**
- Find private functions with conditional branches where the branch depends on state modifiable by others
- What's the worst case if the "wrong" branch executes?
- Are irreversible operations (note destruction, final claims) in the same function as reversible ones?

**Severity guide:** Low-Medium depending on the consequences of executing the wrong branch. See [ES-02](../case-studies/escrow-patterns.md#es-02-race-conditions-at-the-privatepublic-boundary).

---

## Authorization Witness (Authwit) Safety

### AW-01: Authwit Nonce Reuse Asymmetry Between Public and Private

**What:** Public authwits can be replayed (nonces are reusable) because authorization is checked against a mutable public storage flag. Private authwits cannot be replayed because consumption emits a nullifier that permanently prevents reuse.

**Why it matters:** Code that assumes authwit nonces behave identically in both domains is incorrect. A public authwit approval can be consumed, re-approved, and consumed again -- the on-chain storage flag (`is_valid` mapping) can be toggled freely. A private authwit, once consumed, pushes a nullifier derived from `H(on_behalf_of, inner_hash)` into the nullifier tree, making that exact authorization permanently spent.

This creates two distinct vulnerability classes:

1. **Public authwit replay (by design):** If a contract grants a public authwit and does not revoke it after consumption, any caller who can trigger the consuming code path can replay the authorized action. This is intentional -- the approval persists in public storage until explicitly set to `false`. But contracts that grant public authwits for one-time operations without revoking them after use are vulnerable to replay.

2. **Private authwit assumed reusable:** If a contract's logic depends on re-using a private authwit (e.g., recurring approvals, multi-step flows that call the same authorized action twice), it will fail silently -- the second consumption attempt will fail because the nullifier already exists. The PXE cannot generate a valid proof.

**Detection:**
- Identify all `assert_inner_hash_valid_authwit_public` calls -- is the approval revoked after consumption? If not, can the authorized action be replayed?
- Identify all `assert_inner_hash_valid_authwit` (private) calls -- does any code path attempt to consume the same authorization twice?
- Check for mixed patterns: does the contract grant an authwit in one domain and consume it in the other? The consumption mechanics differ.
- Look for "approve once, use many times" patterns -- valid in public, broken in private.

**Severity guide:** Medium-High if public authwit replay enables unauthorized fund movement or state manipulation. Medium if private authwit non-reuse causes a silent failure (unprovable transaction) in a multi-step flow.

---

## Noir/Circuit Safety

### NC-01: Under-Constrained Unconstrained Arithmetic

**What:** Unconstrained operations (e.g., `__udiv_mod`) produce results that are then verified by circuit assertions, but the assertions may not fully constrain the result to a unique solution.

**Why it matters:** In Noir, division and other complex operations are computed outside the circuit ("unconstrained") and then verified inside it. If the verification allows multiple valid (quotient, remainder) pairs, a malicious prover can choose a favorable one.

**Detection:**
- Find all `__udiv_mod` or similar unconstrained operations
- Write out the constraint equations that verify the result
- Prove uniqueness: given the constraints, can two different result pairs satisfy them?
- Check whether bound assumptions are explicitly enforced or only hold implicitly from calling context

**Severity guide:** Critical if multiple solutions exist and an attacker controls the witness. Informational if uniqueness can be proven. See [ES-05](../case-studies/escrow-patterns.md#es-05-constraint-safety-in-noir-arithmetic).

---

## Data Query Privacy

### DQ-01: Stale Tree Snapshot Reads

**What:** A contract reads from an old historical snapshot of the note hash tree rather than the latest.

**Why it matters:** Using an old root reveals that the note was created before the snapshot date, shrinking the privacy set.

**Detection:**
- Check how note existence proofs are constructed
- Flag any design that encourages or requires reading from historical snapshots rather than the latest state

### DQ-02: Frequent Node Query Patterns

**What:** A contract's design requires users to make frequent queries to third-party nodes.

**Why it matters:** Every query to a node leaks information. High-frequency query patterns leak more than low-frequency ones.

**Detection:**
- Consider the expected user flow: how often must a user query a node?
- Check whether the design could be restructured to require fewer queries

---

## Fee Payment Contract (FPC) Safety

### FPC-01: Phase Transition Order of Operations

**What:** A fee paying contract calls `set_as_fee_payer()` or `end_setup()` before completing all validation and state mutations.

**Why it matters:** Once `set_as_fee_payer()` is called, the FPC is committed to paying the fee. If subsequent validation fails, the FPC loses gas.

**Detection:** Map the order of operations in any function with `#[allow_phase_change]`. Verify all asserts, authwit checks, balance deductions, and nullifier pushes happen before `set_as_fee_payer()`.

### FPC-02: Gas Limit Mismatch Between FPC and Protocol Metering

**What:** An FPC's max gas cost calculation includes `teardown_gas_limits` unconditionally, but the protocol's gas meter only includes teardown gas when a teardown callback is registered via `set_as_teardown()`.

**Why it matters:** If the FPC deducts `gas_limits + teardown_gas_limits` from the user's balance but no teardown callback exists, the protocol charges less than the FPC deducted. Without a refund path, the user permanently loses the difference.

**Detection:** For any FPC, check whether `get_max_gas_cost` (or equivalent) unconditionally includes teardown gas. Then check which payment methods actually register a teardown callback. Flag any method that deducts teardown gas without registering a callback.

**Key protocol insight:** The gas meter checks `public_teardown_call_request.is_empty()`, not `teardown_gas_limits.is_empty()`. A non-zero teardown budget with no callback = wasted user funds.

### FPC-03: Teardown Callback Safety

**What:** A teardown function registered via `set_as_teardown()` can revert, causing the user to lose their full max_gas_cost with no refund.

**Why it matters:** Teardown functions are public and run on the sequencer. If they revert (e.g., arithmetic underflow), the user gets no refund but still pays the full deducted amount.

**Detection:** Review all teardown callbacks for potential revert conditions. Check arithmetic operations for underflow/overflow. Noir reverts on overflow/underflow by default (no silent wrapping), so any arithmetic that can go out of bounds will revert the teardown.

### FPC-04: Fee Juice Non-Transferability Assumption Violation

**What:** Contract logic assumes fee juice can be transferred between L2 accounts, or that one L2 contract can fund another's fee juice balance.

**Why it matters:** Fee juice is Aztec's native gas token and is **non-transferable** on L2. It can only be obtained by bridging from L1. Any logic that attempts to move fee juice between accounts, collect fee juice from users, or "top up" another contract's fee juice balance via L2 transfers will silently fail or produce incorrect accounting.

**Detection:**
- Check whether the FPC or any related contract attempts to receive fee juice from users as payment for gas sponsorship (it cannot -- the FPC must collect payment in a different token)
- Check whether any contract assumes it can transfer fee juice to another L2 address
- Verify that FPC funding relies on L1 bridging, not L2 transfers
- For gas sponsorship designs: confirm the FPC holds its own bridged fee juice and has a sustainable L1 refill path
- Flag any "fee juice balance check" that assumes the balance can increase without an L1 bridge transaction

**Severity guide:** High if the design fundamentally depends on fee juice transferability (broken by design). Medium if the accounting is incorrect but the system still functions. See [Gas Model -- Fee Juice](../gas-model.md#fee-juice--aztecs-native-gas-token) for full context.

---

## Severity Guide for Aztec-Specific Issues

| Category | Typical Severity | Rationale |
|---|---|---|
| Private data leaked to public state | High-Critical | Cannot be unleaked; may compromise user identity or funds |
| Note destruction without recreation | High | Funds permanently stranded with no recovery |
| CEI violations in public functions | Critical-High | Enables reentrancy-based fund extraction |
| Under-constrained arithmetic | Critical (if exploitable) | Malicious prover can forge state transitions |
| Nonce reuse privacy leak | Medium-High | Enables brute-force de-anonymization |
| Note poisoning DoS | Medium | Temporary DoS; victim can self-recover at cost |
| Unique transaction fingerprint | Medium-High | Defeats protocol-level privacy guarantees |
| Circuit limit overflow (silent failure) | Medium-High | Funds may be locked if transactions become unprovable |
| One-time setup misconfiguration | Medium-High | Permanent misconfiguration; may lock funds |
| Proof staleness / branch race | Low-Medium | Wrong branch executes; severity depends on finality |
| msg_sender sentinel mishandling | Medium | Access control bypass or accounting error |
| Timing correlation | Low-Medium | Requires sustained observation; probabilistic |
| Stale snapshot reads | Low-Medium | Reduces anonymity set but doesn't directly leak identity |
| FPC phase transition order error | High | FPC loses gas on every replayed authwit |
| FPC gas limit mismatch | Medium-High | Users permanently lose excess deduction |
| Teardown callback revert | Medium | User loses full max_gas_cost with no refund |
| Fee juice transferability assumption | Medium-High | Broken design if dependent on L2 transfers; incorrect accounting |
| Public authwit replay (not revoked) | Medium-High | Unauthorized replay of one-time authorized actions |
| Private authwit assumed reusable | Medium | Silent failure; multi-step flows break when nullifier exists |
| Node query frequency | Low | Informational; depends on user infrastructure |
