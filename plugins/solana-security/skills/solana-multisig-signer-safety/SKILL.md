---
name: solana-multisig-signer-safety
description: >
  Audits Solana multisig configurations and signing procedures for signer compromise safety issues,
  including durable nonce exposure and blind signing attack vectors.
  Use when reviewing Solana programs, tooling, or operational procedures that involve multisig
  transaction signing, durable nonces, or threshold signature workflows.
allowed-tools: Read, Grep, Glob, Bash, Write
---

# Solana Multisig Signer Compromise Safety Audit

Analyze the Solana codebase, configuration, or operational documentation at `$ARGUMENTS` for vulnerabilities related to multisig signer compromise, durable nonce misuse, and unsafe blind signing practices.

This skill examines both onchain program code and off-chain tooling/scripts to surface conditions under which an attacker could accumulate threshold signatures for a malicious transaction and replay them at an arbitrary future time.

Refer to `resources/checklist.md` for the full security checklist and `resources/patterns.md` for vulnerable and secure code patterns to match against.

## Analysis Areas

### 1. Transaction Expiry Model

Determine whether the codebase uses recent blockhash transactions or durable nonces. These represent categorically different threat surfaces:

- Search for use of `AdvanceNonceAccount` system instruction, `NonceAccount`, `nonce_blockhash`, or durable nonce RPC calls (`get_nonce_account_data`, `get_nonce_accounts_by_authority`).
- Search for any hardcoded or dynamically resolved nonce account public keys in multisig paths.
- If durable nonces are used, flag immediately — trace whether the nonce account authority is trusted and whether any signer key has authority over a nonce account.

### 2. Fee-Payer Verification

The fee-payer identity is the minimal trust anchor for blind-signing scenarios:

- Search for how the fee-payer is resolved in transaction construction (e.g., `Transaction::new_signed_with_payer`, `VersionedTransaction`).
- Check whether the fee-payer is hardcoded to a known trusted key or resolved dynamically.
- Check whether there is any validation that the fee-payer is not an unknown or attacker-controlled account before collecting signatures.
- Flag any signing path where fee-payer verification is absent or skipped.

### 3. Signer Nonce Account Association

Even with a trusted fee-payer, a signer who controls a nonce account can be exploited:

- Search for any pre-signing check that queries `get_nonce_accounts_by_authority` for each signer pubkey.
- Check whether signing tooling or scripts enforce that all signers have zero associated durable nonce accounts before proceeding.
- Flag any signing code that proceeds without confirming signer nonce account status.

### 4. Sequential Signing Protocol (Blind Signing)

If signers cannot inspect transaction content, a sequential broadcast-and-wait protocol is the required mitigation:

- Review signing scripts or documentation for a broadcast-then-wait pattern between signature rounds.
- Verify the wait window is at least 2 minutes (~60–90 second natural expiry plus margin).
- Verify that unexpected transaction activity from any signer address is monitored during the wait.
- Flag any multi-round signing workflow that collects all signatures before broadcasting.

### 5. Monitoring and Detection

Post-signature monitoring limits attacker replay windows:

- Search for any polling of `get_signatures_for_address` (or equivalent) across signer addresses during the signing ceremony.
- Check whether unexpected submissions cause the signing ceremony to halt.
- Flag signing ceremonies that have no monitoring step.

### 6. Operational Runbook Coverage

Operational documentation and tooling conventions affect security under stress:

- Check for documented signing procedures (runbooks, READMEs, inline comments) that specify the safe sequential protocol.
- Note if documentation is absent — omission is a finding at Info/Low severity.

## Step 7 — Save Report

After presenting the report, ask:

> Save this report to a file? (yes / no)
> Default path: `audits/[program-name]-[YYYY-MM-DD].md`

If yes, create the `audits/` directory if needed and write the file.

## Output Format

```markdown
# Multisig Signer Compromise Safety Report

**Target**: $ARGUMENTS
**Date**: [date]
**Auditor**: Camillo / solana-multisig-signer-safety

---

## Summary

[Brief description of what was reviewed, overall risk posture, and highest-severity issues found.]

---

## Findings (ordered by severity)

### [S-01] [Finding Title]

- **Severity**: Critical / High / Medium / Low / Info
- **Location**: `file:line`
- **Description**: [What the issue is and why it is exploitable.]
- **Recommendation**: [Specific remediation step.]

---

## Checklist Results

| Check                                        | Status            | Notes |
| -------------------------------------------- | ----------------- | ----- |
| Durable nonce usage identified and scoped    | Pass / Fail / N/A |       |
| Fee-payer verified as trusted before signing | Pass / Fail / N/A |       |
| Signer nonce account check enforced          | Pass / Fail / N/A |       |
| Sequential broadcast-and-wait protocol used  | Pass / Fail / N/A |       |
| Chain monitoring during signing ceremony     | Pass / Fail / N/A |       |
| Operational runbook documents safe procedure | Pass / Fail / N/A |       |

---

## References

- [Solana Multisig Security — OtterSec Blog](https://osec.io/blog/2025-02-22-multisig-camillo/)
- `resources/checklist.md`
- `resources/patterns.md`
```
