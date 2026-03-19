---
name: build
description: Process the Camillo development backlog — triage notes, plan complex items, and build improvements
argument-hint: "[--auto] [--triage-only] [--item <description>]"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Write
  - Edit
  - Bash
  - Skill
  - WebFetch
  - WebSearch
  - Agent
---

# /build — Camillo Builder

Process the development backlog in `note.md`.

## Arguments

- **No arguments** (default): Interactive mode — triage all items, present the plan, build on user approval.
- `--auto`: Automated mode — pick up the next actionable `[simple]` item and build it without prompting.
- `--triage-only`: Only classify untagged items and update note.md. Don't build anything.
- `--item <description>`: Build a specific item matching the given description.

## Execution

1. Find `note.md` in the Camillo repository root (search upward from current directory or use the known path).
2. Verify you are on the `dev` branch. If not, ask the user before switching.
3. Launch the `camillo-builder` agent with the appropriate mode:
   - Pass the arguments through so the agent knows what mode to operate in.
   - For `--auto` mode: the agent should pick the first unchecked `[simple]` item and build it.
   - For `--triage-only`: the agent should only classify and update, then report.
   - For `--item`: the agent should find and build that specific item.
   - For interactive (no args): the agent should triage, present options, and ask what to build.
4. After the agent completes, display the summary of what was done and what branches were created.

## Notes

- The builder creates `build/<slug>` branches — it never merges to `dev`.
- After building, the builder returns to the `dev` branch.
- Review branches with `git diff dev...build/<slug>` before merging.
- For automated/cron usage, `--auto` processes one item per invocation. Chain multiple runs to process more.
