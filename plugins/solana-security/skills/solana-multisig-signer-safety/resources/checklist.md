# Multisig Signer Compromise Safety — Security Checklist

Derived from: `knowledge/solana/multisig-signer-compromise-safety.md`

## Transaction Model

- [ ] Determine whether the multisig uses recent blockhash or durable nonce transactions. Treat them as categorically different threat surfaces — durable nonces eliminate the natural expiry window and require additional controls.

## Durable Nonce Controls

- [ ] Audit whether any signer key has associated durable nonce accounts (query `get_nonce_accounts_by_authority` per signer). If any exist, those accounts must be closed or explicitly accounted for before safe signing is possible.
- [ ] Confirm that nonce account authority is held only by explicitly trusted keys, never by unknown or third-party accounts.

## Fee-Payer Verification

- [ ] Confirm the fee-payer for every multisig transaction is a known, trusted account. Never allow an unknown or attacker-controlled fee-payer — this is the minimal trust anchor for blind signing scenarios.
- [ ] Validate fee-payer identity before collecting any signature, not after.

## Sequential Signing Protocol (Blind Signing)

- [ ] If signers cannot verify transaction content (blind signing), enforce the sequential broadcast-and-wait procedure:
  1. Confirm all potential signers have zero associated durable nonce accounts (onchain check).
  2. Verify the fee-payer is a known trusted account.
  3. First signer signs and immediately broadcasts the transaction.
  4. Wait at least 2 minutes for all recent blockhash validity windows to expire.
  5. Monitor all signer-associated transactions during the wait for unexpected submissions.
  6. Repeat steps 3–5 for each remaining signer.
- [ ] Never collect all threshold signatures before broadcasting — this is the unsafe pattern.

## Monitoring During Signing

- [ ] After each signer's broadcast, wait the full blockhash expiry window (~2 minutes) and monitor the chain for unexpected transactions from any signer address.
- [ ] If any unexpected transaction is detected during the wait, halt the signing ceremony and investigate before proceeding.

## Cross-Chain Applicability

- [ ] For non-Solana chains lacking natural transaction expiry, verify signing content directly or monitor resulting onchain activity post-execution. The durable nonce threat model may apply permanently on such chains.
- [ ] Evaluate whether tooling exists for your chain (e.g., multisig hash validation utilities) and integrate it to add transparency.

## Operational Readiness

- [ ] Document the signing procedure in operational runbooks so that under stress (e.g., active incident) the safe protocol is followed mechanically.
- [ ] Ensure runbook covers the sequential broadcast-and-wait steps explicitly, not just "use a multisig."
