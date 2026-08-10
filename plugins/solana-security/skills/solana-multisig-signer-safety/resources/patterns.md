# Multisig Signer Compromise Safety — Code Patterns

Derived from: `knowledge/solana/multisig-signer-compromise-safety.md`

## Vulnerable Pattern — Durable Nonce with Unverified Fee-Payer

An attacker controls both the fee-payer and the nonce account authority. Signatures collected against this nonce can be accumulated silently and replayed at any future time. The multisig threshold is reached off-screen before the victim has broadcast anything.

```rust
// DANGER: attacker controls fee_payer and the nonce account
// Signatures collected here can be replayed at any future time
let nonce_account = attacker_controlled_nonce_pubkey;
let fee_payer = attacker_controlled_keypair.pubkey();

let tx = Transaction::new_signed_with_payer(
    &instructions,
    Some(&fee_payer),
    &[&attacker_controlled_keypair, &signer_keypair],
    nonce_blockhash, // derived from attacker's nonce account
);
// Attacker stores this tx and submits it months later
```

**What to look for when auditing:**
- `nonce_blockhash` or `NonceAccount` in transaction construction paths
- Fee-payer resolved from an external or user-supplied source without allowlist validation
- No pre-signing check that queries nonce accounts for each signer

---

## Secure Pattern — Fee-Payer Verification Before Signing

Before collecting any signature, verify that the fee-payer is trusted and that no signer controls a durable nonce account.

```rust
// Before signing, verify:
// 1. fee_payer is a known trusted account
// 2. No durable nonce accounts are associated with any signer

fn is_safe_to_sign(
    rpc: &RpcClient,
    fee_payer: &Pubkey,
    trusted_fee_payers: &[Pubkey],
    signers: &[Pubkey],
) -> Result<bool, Error> {
    // Check fee-payer is trusted
    if !trusted_fee_payers.contains(fee_payer) {
        return Ok(false);
    }

    // Check no signer has durable nonce accounts
    for signer in signers {
        let nonce_accounts = rpc.get_nonce_accounts_by_authority(signer)?;
        if !nonce_accounts.is_empty() {
            return Ok(false); // Signer controls a nonce account — unsafe
        }
    }

    Ok(true)
}
```

**What to look for when auditing:**
- Presence of `is_safe_to_sign` or equivalent pre-signing guard
- Allowlist (`trusted_fee_payers`) is hardcoded or controlled by a trusted config, not user input
- `get_nonce_accounts_by_authority` called for every signer, not just the initiator

---

## Detection Pattern — Monitor for Unexpected Signer Submissions

During the 2-minute wait window between sequential signers, poll for unexpected transactions from any signer address. Any unexpected submission should halt the ceremony.

```rust
// During the 2-minute wait between sequential signers,
// poll for unexpected transactions from any signer address.
fn detect_unexpected_submission(
    rpc: &RpcClient,
    signers: &[Pubkey],
    expected_tx_sig: &Signature,
) -> bool {
    for signer in signers {
        let sigs = rpc.get_signatures_for_address(signer).unwrap_or_default();
        for sig_info in sigs {
            if sig_info.signature != expected_tx_sig.to_string() {
                // An unexpected transaction was submitted — halt and investigate
                return true;
            }
        }
    }
    false
}
```

**What to look for when auditing:**
- Presence of a monitoring loop during the wait window
- Check covers all signer addresses, not just the most recent signer
- Unexpected detection causes ceremony halt, not just a log warning

---

## Search Queries for Auditors

When using Grep to locate relevant code in a target codebase:

```
# Find durable nonce usage
nonce_blockhash
NonceAccount
AdvanceNonceAccount
get_nonce_account_data
get_nonce_accounts_by_authority

# Find fee-payer resolution
new_signed_with_payer
VersionedTransaction
fee_payer

# Find signature collection loops (potential multi-round signing)
collect_signatures
threshold
signers.iter()
```
