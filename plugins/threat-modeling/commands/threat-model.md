---
name: threat-model
description: Build a threat model (outcomes, assets, actors, boundaries, attack surface, config, non-goals) before hunting bugs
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

Invoke the `threat-modeling` skill. Work the passes in order:

0. Engagement outcomes & default attacker
1. Assets
2. Actors & privilege tiers
3. Trust boundaries
4. Attack surface (state-changing entry points)
5. Deployment & configuration surface
6. Non-goals (known / by-design / out-of-scope / dead)

Verify each against the code (and against prior-audit / leads notes when present), then write `threat-model.md` to the
audit output directory.
