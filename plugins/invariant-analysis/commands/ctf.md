---
name: ctf
description: Turn a specific invariant into a CTF challenge with a concrete win condition and try to capture the flag
argument-hint: "[invariant id or property to target]"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash
  - Write
---

# CTF Challenge

**Arguments:** $ARGUMENTS

Identify the property to target from arguments — an `[INV-##]` from `invariants.md`, an over-trusted boundary from
`threat-model.md`, or a property the user describes. If none is given and `invariants.md` exists, pick the
highest-priority (P0) invariant; otherwise ask what to target.

Invoke the `ctf-challenge` skill: formalize the flag (`isSolved()`), scaffold a minimal Foundry harness reusing the
project's existing test setup, run the adversarial solve loop, and report BROKEN (with the passing solver) or HOLDS
(with the attempt log).
