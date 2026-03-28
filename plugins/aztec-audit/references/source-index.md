# Aztec Source Index

Maps security-relevant protocol internals to exact file locations in aztec-packages.
When auditing, read this index first, then use targeted `Read` calls for the specific files you need.

**Version:** aztec-packages v4.0.0-devnet.2-patch.1
**Local path prefix:** Determined at audit time. Typically `~/.nargo/` or project-local. Search for the aztec-packages version directory if the path below doesn't resolve.

## How to Use

1. Identify which concept is relevant to your current analysis
2. Read the file at the listed path (adjust prefix for local installation)
3. Focus on the listed line range — the surrounding context has useful inline docs
4. If paths don't resolve, the version may have changed — fall back to Grep for the function/struct name

---

## Authwit (Authorization Witness) System

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| Inner hash computation | `aztec-nr/aztec/src/authwit/auth.nr` | `compute_inner_authwit_hash` | `poseidon2_hash_with_separator(args, DOM_SEP__AUTHWIT_INNER)` |
| Outer hash (message hash) | `aztec-nr/aztec/src/authwit/auth.nr` | `compute_authwit_message_hash` | Includes consumer (contract) address, chain_id, version |
| Nullifier computation | `aztec-nr/aztec/src/authwit/auth.nr` | `compute_authwit_nullifier` | `H(on_behalf_of, inner_hash)` — siloed by authorizer, NOT consumer |
| Verification + nullifier push | `aztec-nr/aztec/src/authwit/auth.nr` | `assert_inner_hash_valid_authwit` | Static call to account contract, then pushes nullifier |
| Domain separators | `aztec-nr/aztec/src/authwit/auth.nr` | Top of file | `DOM_SEP__AUTHWIT_INNER`, `DOM_SEP__AUTHWIT_OUTER`, `DOM_SEP__AUTHWIT_NULLIFIER` |
| Public authwit verification | `aztec-nr/aztec/src/authwit/auth.nr` | `assert_inner_hash_valid_authwit_public` | Public variant — checks storage instead of signature |

**Nonce reuse asymmetry:** Private authwit consumption pushes a nullifier (line: `assert_inner_hash_valid_authwit`), making that authorization permanently spent. Public authwit consumption only reads a storage flag (`assert_inner_hash_valid_authwit_public`) — the flag can be re-set, so public authwits are replayable unless explicitly revoked after use.

## Gas Model

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| meter_gas_used() | `noir-projects/noir-protocol-circuits/crates/private-kernel-lib/src/gas_meter.nr` | ~L70-95 | Computes total gas: overhead + metered + teardown |
| Teardown gas condition | Same file | ~L84-88 | `if !is_for_public \| public_teardown_call_request.is_empty() { Gas::empty() }` |
| Gas struct | `noir-projects/noir-protocol-circuits/crates/types/src/abis/gas.nr` | Full file | `Gas { da_gas: u32, l2_gas: u32 }`, tx_overhead(), DA/L2 constants |
| GasSettings struct | `noir-projects/noir-protocol-circuits/crates/types/src/abis/gas_settings.nr` | Full file | `gas_limits`, `teardown_gas_limits`, `max_fees_per_gas`, `max_priority_fees_per_gas` |
| GasFees struct | `noir-projects/noir-protocol-circuits/crates/types/src/abis/gas_fees.nr` | Full file | `fee_per_da_gas`, `fee_per_l2_gas` |
| Fixed overhead constants | `noir-projects/noir-protocol-circuits/crates/types/src/constants.nr` | Search `FIXED_DA_GAS`, `FIXED_L2_GAS` | DA=96, L2=512 |
| DA gas per field | Same constants file | Search `DA_GAS_PER_FIELD` | 32 gas per field |
| AVM startup gas | Same constants file | Search `FIXED_AVM_STARTUP_L2_GAS` | 20,000 per public call |

## Transaction Phases & Fee Payment

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| set_as_fee_payer() | `aztec-nr/aztec/src/context/private_context.nr` | Search `set_as_fee_payer` | Commits contract as tx fee payer |
| end_setup() | `aztec-nr/aztec/src/context/private_context.nr` | Search `end_setup` | Transitions setup → app phase |
| set_as_teardown (high-level) | `aztec-nr/aztec/src/context/private_context.nr` | Search `set_as_teardown` | Macro-generated, stores calldata for teardown |
| set_as_teardown_impl | `aztec-nr/aztec/src/context/calls.nr` | ~L164-174 | Underlying implementation — stores selector + args |
| Phase validation | `noir-projects/noir-protocol-circuits/crates/private-kernel-lib/` | Search `phase` | Kernel enforces phase transition rules |

## Notes & Partial Notes

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| UintNote | Project-specific — check the contract's dependencies | — | Note with u128 value field |
| Partial note pattern | `aztec-nr/aztec/src/note/` | Search `partial` | Note created with unknown value, completed later in public |
| Note hash computation | `aztec-nr/aztec/src/note/note_hash.nr` | Full file | How note commitments are computed |
| Nullifier derivation | `aztec-nr/aztec/src/note/` | Search `compute_nullifier` | Per-note type nullifier computation |

## State Variables

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| DelayedPublicMutable | `aztec-nr/aztec/src/state_vars/delayed_public_mutable.nr` | Full file (~300 lines) | Rich inline docs on delay semantics, cancellation, cost |
| schedule_value_change | Same file | ~L160+ | Overwrite/cancel semantics documented in comments |
| schedule_delay_change | Same file | ~L200+ | Increase = immediate, decrease = delayed by delta |
| BalanceSet / private balances | Project-specific or `aztec-nr/aztec/src/state_vars/` | — | Note-based private balance with try_sub pattern |

## Privacy & Encryption

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| Encrypted log emission | `aztec-nr/aztec/src/encrypted_logs/` | — | How encrypted logs work |
| Unencrypted logs | `aztec-nr/aztec/src/context/` | Search `emit_unencrypted_log` | Public visibility — privacy risk |
| Poseidon2 hash | `aztec-nr/aztec/src/hash.nr` | Search `poseidon2` | Used for note commitments, nullifiers, authwits |

## Kernel & Circuit Limits

| Concept | File | Key Lines | Notes |
|---------|------|-----------|-------|
| Per-call limits | `noir-projects/noir-protocol-circuits/crates/types/src/constants.nr` | Search `MAX_` | Note hashes, nullifiers, logs per call |
| Per-tx limits | Same file | Search `MAX_` | Aggregate limits across all calls in a tx |
| Call stack depth | Same file | Search `CALL_STACK` | Private call stack depth limits |
