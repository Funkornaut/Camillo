# Aztec Token & Vault Audit — Extracted Patterns

Patterns extracted from an internal audit of an Aztec ERC-20 token and ERC-4626-like vault contract (aztec-standards). These combine EVM-familiar patterns that carry over to Aztec with new Aztec-specific attack surfaces. Each pattern is tagged with its generalizability.

---

## TV-01: Vault Inflation Attack Despite Virtual Shares

**ID:** AZTEC-VAULT-001 | **Severity:** High | **Generalizability:** High (universal)

**Essence:** Using virtual shares/assets (dead shares) as the sole defense against donation attacks can still allow share-price manipulation that mints victims 0 shares and strands their assets, especially across multiple deposits or via Aztec functions that accept both `assets` and `shares` parameters.

**Aztec-Specific Twist:** On Aztec, `deposit_public_to_private` allows specifying both `shares` and `assets`, enabling a single-step inflation attack. The attacker specifies `shares=1` and `assets=x+1` (where `x` is the victim's deposit), simultaneously minting minimal shares and donating — no separate deposit+donation steps needed.

**Signals:**
- ERC4626-like convert functions use `totalAssets = underlying.balanceOf(vault)` without internal accounting
- Virtual shares/assets offset presented as complete donation mitigation
- Deposit functions accept both `assets` and `shares` without enforcing tight equality
- Rounding can produce 0 shares for small deposits without reverting

**Detection Heuristic:**
1. Check if `totalAssets` is derived from `balanceOf` (manipulable via direct transfers)
2. Check if any deposit path allows specifying shares independently of assets
3. Test: can a deposit of value `x` result in 0 shares after an attacker inflates the price?
4. Check if 0-share mints revert or silently succeed

**Attack Flow:**
1. Attacker front-runs early deposit of size `x`
2. Attacker deposits via path allowing `shares=1, assets=x+1` — mints 1 share, donates the rest
3. Victim deposits `x` assets, mints 0 shares (rounding), assets stranded in vault
4. More victims deposit, same result
5. Attacker redeems 1 share for all accumulated assets

**Remediation:**
- Don't rely solely on virtual shares; document limitations clearly
- Use internal accounting (track received assets via deltas, not `balanceOf`)
- Increase offset magnitude or mint initial dead shares to a burn address
- Revert if computed shares == 0
- Enforce tight consistency between provided assets and shares

---

## TV-02: CEI Violations Enable Reentrancy via Token Hooks

**ID:** AZTEC-VAULT-002 | **Severity:** Critical | **Generalizability:** High (universal)

**Essence:** Performing external token transfers before updating vault accounting (burn/mint/totalSupply) enables hook-based reentrancy. If the underlying token has callbacks (ERC-777 style), an attacker can reenter the vault at an inconsistent state and drain assets.

**Aztec-Specific Context:** Aztec public functions execute on the sequencer and are vulnerable to reentrancy in the same way as EVM. The question is whether hook tokens will exist on Aztec — ERC-777 equivalents may emerge, and Aztec's own authwit pattern is noted in their docs as potentially reentrant in certain cases.

**Signals:**
- Withdraw/redeem: compute shares → transfer assets → burn shares (external call before effects)
- Deposit: mint shares → transfer assets (mint before receiving)
- No reentrancy guard
- State variables (totalSupply, totalAssets) updated after external calls

**Detection Heuristic:**
For every function that interacts with an external token contract:
1. Map the order: when does the external call happen relative to state updates?
2. If external call is before state update, can reentry read stale state?
3. Check the CEI/rounding/privacy table below for a systematic overview

**Attack Flow (withdraw example):**
1. Vault: assets=1000, shares=1000, rate=1:1
2. Attacker calls `withdraw_public_to_public(1000 assets)` to a malicious receiver
3. Vault transfers 1000 assets before burning shares — totalAssets drops to 0 while totalSupply stays 1000
4. Token hook fires on receiver, receiver reenters `deposit(1 asset)`
5. Vault computes: `1 * 1001 / 1 = 1001 shares` (totalAssets is 0 + 1 virtual)
6. Attacker gets 1001 shares for 1 asset, original withdraw burns from those shares
7. Attacker profits ~999 assets

**CEI Compliance Table (from audit):**

| Function | Follows CEI | Notes |
|---|---|---|
| deposit_public_to_public | No | |
| deposit_public_to_private | Yes | |
| deposit_private_to_private | Yes | |
| deposit_private_to_public | Yes | Supply increased before external call |
| issue_public_to_public | No | Mints after external call |
| issue_public_to_private | No | Mints after external call |
| withdraw_public_to_public | No | Burns after external call |
| withdraw_public_to_private | Yes | Burns before external call |
| withdraw_private_to_private | Yes | Burns before external call |
| redeem_public_to_public | No | Burns after external call |
| redeem_private_to_public | No | Burns after external call |
| redeem_private_to_private_exact | No | Burns after external call |
| redeem_public_to_private_exact | No | Burns after external call |

**Remediation:**
- Follow CEI: update/burn/mint internal accounting before external token transfers
- Add reentrancy guards on public functions
- If incompatible with hook tokens, enforce it and document clearly

---

## TV-03: Nonce Reuse Leaks Private Fields via Nullifier Brute-Force

**ID:** AZTEC-VAULT-003 | **Severity:** Medium | **Generalizability:** Medium (Aztec-specific)

**Essence:** When the same nonce is reused across public and private components of a hybrid function, and most arguments are publicly observable, an attacker can brute-force the hidden field(s) by computing candidate authwit nullifiers and checking their existence in the nullifier tree.

**Aztec-Specific Context:** This is entirely Aztec-specific. Private authwit nullifiers are computed from `poseidon2(on_behalf_of, inner_hash)` where `inner_hash` includes `msg.sender`, function selector, and `args_hash`. If only one argument (e.g., `to`) is private and everything else is observable, the search space for the hidden field is tractable.

**Signals:**
- Hybrid function that enqueues public calls from private context
- Private authwit nullifier computed from mostly-public arguments
- Same `_nonce` used in both public and private components
- Public `nullifier_exists` API available for membership checks
- Only one field is private while the rest are derivable from public observations

**Detection Heuristic:**
For each hybrid (private→public) function:
1. List all arguments. Which are public? Which are private?
2. Can an observer infer the function selector from the public call sequence?
3. If only 1-2 fields are private, is the candidate set small enough to brute-force? (Known addresses, recent interactors, common account contract classes)
4. Can nullifier existence be checked programmatically?

**Affected Functions (from audit):**
- `deposit_public_to_private` — only `to` is private
- `deposit_public_to_private_exact` — only `to` is private
- `issue_public_to_private` — only `to` is private

**Additional Risk:** If contracts use predictable nonces (monotonic, low-entropy PRNG), functions that currently rely on `_nonce` being private for protection also become vulnerable. This could enable reconstruction of larger portions of an account's financial history.

**Remediation:**
- Use a dedicated private nonce (domain-separated from public nonce)
- Include additional entropy/secret material in nullifier preimage
- Document nonce hygiene requirements for integrators
- Limit nullifier existence probing where possible

---

## TV-04: Decimals Mismatch Between Vault and Underlying Asset

**ID:** AZTEC-VAULT-004 | **Severity:** Low | **Generalizability:** Medium

**Essence:** If vault share decimals don't match the underlying asset's decimals (or follow a known offset scheme like OZ's `decimalOffset`), integrations can misprice shares, display incorrect values, and create rounding/precision hazards.

**Signals:**
- Vault `decimals()` is hardcoded or unrelated to underlying token decimals
- No `decimalOffset`-style mechanism
- Convert/preview functions exist but decimals don't align with ERC4626 expectations

**Detection Heuristic:**
Compare the vault's `decimals()` return value with the underlying asset's `decimals()`. Check whether any offset is documented and whether it follows a standard pattern (OZ, etc.).

**Remediation:**
- Match underlying asset decimals or implement a well-documented `decimalOffset`
- Provide preview/max functions that operate in base units
- Add integration tests with varying decimal configurations

---

## TV-05: Internal Donations via Non-Exact Functions

**ID:** AZTEC-VAULT-005 | **Severity:** Medium | **Generalizability:** Medium

**Essence:** Functions that accept both `assets` and `shares` parameters but don't refund surplus assets effectively allow "internal donations" to the vault. Unlike rounding dust, these can be large amounts driven by user-specified slippage buffers, benefiting existing shareholders at the depositor's expense.

**Signals:**
- Pairs of functions: `deposit` and `deposit_exact` (or withdraw variants)
- Non-exact variant keeps excess assets without refund
- Documentation frames non-exact as "convenience" rather than value transfer
- Rounding favors the vault and can be significant depending on parameters

**Detection Heuristic:**
For each deposit/withdraw function that accepts both assets and shares:
1. What happens if `assets` implies more shares than `shares` parameter?
2. Is the surplus refunded, kept, or does the function revert?
3. How large can the surplus be? (rounding dust vs user-specified slippage)

**Aztec-Specific Note:** In composed Aztec systems, internal donations bypass "ignore external donations" defenses that use internal accounting. A protocol that tracks received assets via state variables (not `balanceOf`) would still be affected by these internal donations.

**Remediation:**
- Prefer exact-in/exact-out APIs; refund surplus or revert if mismatch exceeds dust
- Cap allowable surplus if non-exact variants are retained
- Emit explicit events for any donation
- Document donation semantics prominently

---

## TV-06: Note Poisoning Denial of Service

**ID:** AZTEC-VAULT-006 | **Severity:** Medium | **Generalizability:** Medium (Aztec-specific)

**Essence:** If an attacker sends many tiny-value notes to a victim, the victim's private transfers can fail because note selection must iterate/recurse through notes and can exceed gas or circuit limits.

**Aztec-Specific Context:** Private balances in Aztec are the sum of notes, not a single storage slot. Spending requires selecting and consuming notes until the target amount is reached. The token implementation uses `INITIAL_TRANSFER_CALL_MAX_NOTES: 2` then recurses with `RECURSIVE_TRANSFER_CALL_MAX_NOTES: 8`. If all notes are tiny, the recursion may exceed transaction limits.

**Signals:**
- Private balance subtraction loops/recurses over notes until amount satisfied
- Hard caps on notes per call with recursion for overflow
- Third parties can send notes to any address without consent
- Failure mode is hitting circuit/mana limits (silent or revert)

**Detection Heuristic:**
1. Can a third party create notes for a target at low cost?
2. What's the note consumption pattern? (iteration count, recursion depth)
3. What happens when the note set is large? (revert? unprovable? gas exhaustion?)
4. Is there a note consolidation mechanism?

**Remediation:**
- Order notes by descending value (consume large notes first)
- Provide note consolidation via self-transfers
- Consider minimum note value enforcement
- Rate-limit inbound note creation or require opt-in for dust
- Expose consolidation tooling in wallets/SDKs

---

## TV-07: Weird Token Behavior (Fee-on-Transfer, Rebasing, Hooks)

**ID:** AZTEC-VAULT-007 | **Severity:** High | **Generalizability:** High (universal)

**Essence:** If a vault mints/burns shares based on requested amounts rather than actual received/sent amounts, tokens with non-standard transfer behavior (fees, rebasing, hooks) cause accounting mismatches — over-minting shares, incorrect refunds, or undercollateralization.

**Signals:**
- Shares calculated from `assets` parameter before performing transfer
- No balance-delta check around transfers (preBalance vs postBalance)
- `totalAssets` derived from `balanceOf` without reconciling transfer shortfalls
- Refund/change logic computed before transfer finalizes
- No explicit restrictions on supported token behaviors

**Detection Heuristic:**
For each function that transfers tokens and then mints/burns shares:
1. Is the share calculation based on the requested amount or the actually received amount?
2. Is there a `balanceBefore` / `balanceAfter` delta check?
3. Does the function document which token behaviors are supported?

**Remediation:**
- Compute shares from actual received assets using balance deltas
- Burn shares first on withdrawals, transfer based on actual available
- Restrict/validate underlying token class and document constraints
- Add invariant tests with fee-on-transfer and hook token mocks
