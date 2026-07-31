---
name: ctf-challenge
description:
  Turn a protocol invariant into a self-contained CTF challenge and try to win it. Takes a property that should always
  hold (from invariants.md, the threat model, or a stated concern), formalizes it as a concrete machine-checkable win
  condition (isSolved() — e.g. "vault lost >5% of deposits", "an address minted shares it never paid for"), scaffolds a
  minimal Foundry harness that deploys the target in a realistic starting state, then runs an adversarial solve loop
  that attempts call sequences to make isSolved() return true. Reports BROKEN with the winning transaction sequence, or
  HOLDS with what was tried. Use to stress-test a specific high-value invariant with a concrete, falsifiable goal.
---

# CTF Challenge

Agents are far better at breaking a system when the win condition is explicit and checkable than at open-ended "find a
bug." This skill exploits that: it reframes a protocol invariant as a capture-the-flag challenge with a concrete
`isSolved()` flag, builds the smallest harness that can hold the flag, and then actually tries to capture it. A captured
flag is a proof-carrying finding; a flag that resists a genuine attempt is evidence (not proof) the invariant holds.

This skill **does** generate runnable Foundry code — that is the point, and it is the intended exception to the
"analysis only" posture of the rest of the free-tier review set. It produces a one-shot adversarial challenge, not a
permanent regression suite.

## Applicability gates

Proceed only if all hold:

- There is a **specific property** to target — an entry from `invariants.md`, an over-trusted boundary from
  `threat-model.md`, or a concern the user names. ("Make the vault insolvent," not "audit this.")
- The property can be expressed as a **boolean over on-chain state** you can read after a sequence of calls. If you
  cannot write `isSolved()` as a concrete check, stop — the property is too vague; sharpen it with
  `invariant-identifier` first.
- The target **compiles and can be deployed** in a test (Foundry project, or one you can stand up). If it cannot be
  built, say so and stop.

Do not invent a flag just to have one. A weak flag ("some balance changed") produces noise. One precise flag per
challenge.

## Phase 1 — Formalize the flag

Turn the property into a win condition an attacker wants to reach, and pin the starting state that makes "winning"
meaningful.

- **Win condition (`isSolved`)**: the negation of the invariant, as a concrete predicate. Examples:
  - Vault solvency → `isSolved = token.balanceOf(vault) < initialDeposits * 95 / 100` (attacker extracted >5%).
  - No free shares → `isSolved = vault.balanceOf(attacker) > 0 && totalPaidBy[attacker] == 0`.
  - Supply conservation → `isSolved = token.totalSupply() != sumOfTrackedBalances()`.
  - Access control → `isSolved = onlyOwnerFlagFlipped && msg.sender != owner`.
- **Initial state**: deploy the target and seed a realistic world — honest users have deposited, roles are assigned as
  in production, the attacker starts with ordinary resources (some tokens, the ability to flash-borrow if the chain
  supports it). The flag must be **false at setup** — assert that. If it is already true, the challenge is
  mis-specified.
- **Attacker budget**: state what the attacker is allowed (starting balance, external protocols, one transaction vs
  many). Keep it realistic; a win that requires admin keys is not a win unless the challenge is explicitly about a
  malicious admin.

Write the flag, the starting state, and the budget into the challenge file before writing any solver code.

## Phase 2 — Scaffold the harness

Build the smallest Foundry harness that deploys the target, establishes the initial state, and exposes `isSolved()`.
**Lean on the project's existing tests** for deployment and setup wiring rather than reconstructing it from scratch —
reuse their `setUp()`, fixtures, and mock tokens where they exist. Use the template at
`resources/ctf-harness-template.sol` as the skeleton.

The harness has three parts:

1. `setUp()` — deploy + seed the realistic world; assert `!isSolved()`.
2. `isSolved()` — the flag predicate from Phase 1, reading only real contract state.
3. `test_solve()` — the attacker's move sequence (filled in Phase 3), ending with `assertTrue(isSolved())`.

Keep the target contracts unmodified — the harness imports them; it never edits source. If a needed hook isn't
reachable, note the limitation rather than patching the target.

## Phase 3 — Solve loop

Now try to capture the flag. Reason like an attacker with the challenge's budget, write a candidate `test_solve()` body,
run it, read the failure, and iterate:

- Draw attack directions from the invariant's own hints and from `threat-model.md` (which actors reach which assets) and
  the EVM vulnerability library for the relevant class.
- Each iteration: implement the sequence, `forge test`, and inspect state deltas (`-vvvv` traces) to see how close the
  flag is.
- Converge on the flag or exhaust your ideas. Bound the effort — a fixed number of distinct strategies, not an infinite
  loop — and **log what you tried** so a HOLDS result is credible, not silent.

## Phase 4 — Report

Report exactly one of:

- **BROKEN** — `isSolved()` reached. Include the passing `test_solve()`, the transaction sequence in plain English
  (calls, order, actor), the preconditions, and the quantified impact. This is a confirmed finding; add it to
  `bug-ideas.md` and the audit findings.
- **HOLDS** — the flag resisted every attempt. Include the challenge (flag + setup), the distinct strategies you tried
  and why each failed, and the residual risk you could not rule out. HOLDS is not a safety proof — say so. It means
  "this concrete flag was not captured by these attempts."

## What NOT to do

- Do not weaken the flag mid-solve to force a BROKEN. If the real flag holds, that is the result.
- Do not modify the target contracts to make the challenge winnable.
- Do not build a permanent invariant/fuzz suite here — that is a separate, out-of-scope deliverable. This is one
  challenge, one flag, one attempt log.
- Do not claim HOLDS proves the invariant; claim only what the attempt showed.

## Output files

- `ctf/<invariant-id>-challenge.md` — the flag, setup, budget, and BROKEN/HOLDS report.
- `ctf/<invariant-id>.t.sol` — the harness and `test_solve()` (passing if BROKEN).

Follow the shared agent protocol at `references/conventions/agent-protocol.md` for output-directory discovery. Write
challenge artifacts under a `ctf/` subdirectory of the audit output dir, never the repo root.
