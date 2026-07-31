---
name: threat-model
description: Build a threat model (assets, actors/privilege, trust boundaries, attack surface) before hunting bugs
argument-hint: "[directory-path]"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash
  - Write
---

# Threat Model

**Arguments:** $ARGUMENTS

Parse the target directory/files from arguments. If empty, use the audit scope (`audit-scope.md`) if present, else the
current directory.

Invoke the `threat-modeling` skill to work the four passes (assets → actors & privilege → trust boundaries → attack
surface), verify each against the code, and write `threat-model.md` to the audit output directory.
