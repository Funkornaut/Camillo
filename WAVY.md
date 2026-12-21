# Wavy

Tasks for Wavy's AI crew in this repo. Wavy reads this file only as merged on
`main`. Each task ends in a draft PR, and that PR ticks the task's box.

## Tasks

One line per task, the same format as Wavy's BACKLOG.md, e.g.
`- [ ] Add a validator for plugin manifests  agent:codex-work`, with any details
indented on the lines below it. No `repo:` tag: this repo is implied. Only code
(the default) and `type:research` tasks; optional tags `agent:` and `budget:`.
Wavy picks up every unticked box here once it's merged.

## Notes for agents

- Run `npm run validate` before finishing; it must pass.
- Never delete `note.md` (the owner's dev notes).
- `skills/` is a Trail of Bits submodule: don't edit it.
- Adding or renaming a plugin: update `.claude-plugin/marketplace.json` and the
  plugin tables in `README.md` and `CLAUDE.md` in the same change.
- Shared conventions live in `references/conventions/`; follow them rather than
  copying boilerplate into each agent.
- Research reports go in `docs/research/`, listed in its `README.md`.
