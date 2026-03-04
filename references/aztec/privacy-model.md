# Aztec Privacy Model

## What Aztec Can Keep Private

| Capability | How |
|---|---|
| Private persistent state | State variables stored encrypted; only holders of the decryption key can read them |
| Private events and messages | Encrypted event/message emission from private functions |
| Private function execution | Which function was executed is hidden from observers |
| Private bytecode | Private function bytecode does not need to be published |

**None of this is guaranteed without care.** The tools exist, but information leaks easily through the patterns described below.

---

## Privacy Boundary Leakage

### Private to Public Boundary

Any time a private function calls a public function, information is leaked. These are the specific leaky patterns:

1. **Public function call visibility** — the public function execution itself is publicly visible
2. **msg_sender exposure** — if the private function reveals the `msg_sender`, that caller address becomes public. **Currently, `msg_sender` is always leaked on private→public calls** (this is a known limitation, not just a risk)
3. **Argument passing** — all arguments passed from a private function to a public function are publicly visible
4. **Internal public function calls** — calling an internal public function from a private function trivially reveals which contract the private call originated from
5. **Unencrypted events** — emitting unencrypted events from a private function exposes the event name and all arguments
6. **L2→L1 messages** — the entire message content and the resulting L1 function execution are publicly visible

**Audit heuristic:** Any private function that calls a public function, emits unencrypted logs, or sends L2→L1 messages should be flagged for privacy review. Check whether the leaked information (arguments, msg_sender, contract address) reveals anything the user would expect to remain private.

### Public to Private Boundary

If a public function sends a message to be consumed by a private function, the act of consuming that message can be leaked if the consumption pattern is not carefully designed.

**Audit heuristic:** Check whether the timing or pattern of message consumption reveals the consumer's identity or intent.

---

## Transaction Fingerprinting

### Timing Analysis

Transaction timing can leak information about the transactor:
- **Geographic inference** — an 8am GMT transaction is less likely to originate from the USA
- **Behavioral patterns** — monthly spikes might indicate salary payments
- **Correlated reactions** — if Alice sends Bob a private token and Bob always submits a transaction 1 minute later with a recognizable fingerprint, Alice can deduce the correlation

**Audit heuristic:** Consider whether the contract's expected usage pattern creates timing correlations that could de-anonymize users.

### Function and Transaction Fingerprints

A "Function Fingerprint" is all data a function exposes to the outside world. A "Tx Fingerprint" is the aggregate of all function fingerprints in a transaction. For private functions, the following are visible:

| Visible Data | Notes |
|---|---|
| All calls to public functions | Including arguments |
| Contract address (if internal public call) | Could be the account contract address, identifying the transactor |
| All L2→L1 messages and their contents | |
| All public/unencrypted logs (topics + arguments) | |
| Tree roots read from | Leaks which historical snapshot was used |
| Number of new note hashes | |
| Number of new nullifiers | |
| Bytes of encrypted logs | |
| Number of public function calls | |
| Number of L2→L1 messages | |
| Number of nonzero roots | |

**The side-effect counts are currently intentionally leaky** so that the team can gauge appropriate privacy set sizes. Privacy sets (where transactions are padded to look identical) are planned for mainnet but not yet implemented.

**Audit heuristic:** If a private function has a unique combination of side-effect counts (e.g., exactly 3 note hashes, 2 nullifiers, 1 public call), it may be distinguishable from all other functions on the network, defeating privacy. Check whether the function's fingerprint is likely to be shared by enough other functions to provide meaningful anonymity.

### Privacy Sets (Not Yet Implemented)

Standards are planned to group functions and transactions into "privacy sets" — for example, requiring that side-effect counts always equal a power of two. Within a privacy set, all transactions would be indistinguishable. Until these standards exist, every contract's fingerprint is potentially unique.

---

## Data Query Leakage

### The Problem

Users who don't run their own nodes must query third-party infrastructure providers. Every query leaks information.

### Sibling Path Queries

Reading private state requires proving note existence in the note hash tree, which requires the note's sibling path. Key issues:

- **Leaf index exposure** — to request a sibling path, you must provide the leaf index, which reveals exactly which note you're reading
- **Transaction linking** — since notes were created in prior transactions, the third-party node can link your current transaction to the note's creation transaction
- **Historical root leakage** — using an old tree snapshot exposes that your note was created before the snapshot date, shrinking your privacy set

**Audit heuristic:** For maximum privacy, contracts should be designed so that users read from the latest tree snapshot. Check whether the contract's read patterns force or encourage use of stale snapshots.

### General Query Risk

Any query to a node (not just sibling paths) leaks information to that node operator. There are no privacy-preserving query mechanisms yet.

---

## Summary: What Agents Should Check

When reviewing an Aztec contract for privacy issues:

1. **Map all private→public calls** — what arguments, msg_sender, and contract address are exposed?
2. **Check for unencrypted emissions** — any unencrypted logs or L2→L1 messages from private functions?
3. **Analyze the fingerprint** — is this function's side-effect pattern unique or shared with many others?
4. **Consider timing** — does the contract's usage pattern create timing correlations?
5. **Check message consumption** — can public→private message consumption be observed and correlated?
6. **Evaluate data freshness** — does the contract read from the latest snapshot or older ones?
