---
name: poc
description: Build a Forge PoC test for a specific suspected bug. Provide a detailed bug description with file/line references.
argument-hint: "<bug description with file:line references>"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Write
  - Bash
---

# Build PoC

**Arguments:** $ARGUMENTS

Use the `poc-builder` skill to build a Foundry Proof of Concept test for the described bug.

**Critical:** Before writing any PoC code, FIRST search for and read the project's existing test files. Reuse existing base test contracts, setUp() patterns, helpers, deployment scripts, and fork configurations. Never build a PoC from scratch when the project already has test scaffolding you can inherit from.

The user should provide:
- What the vulnerability is
- Which file(s) and line(s) are affected
- What the expected impact is

If the description is too vague (no file references, no concrete behavior described), ask the user to be more specific before proceeding.
