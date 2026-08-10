---
name: threat-modeling
description: >
  Build a systematic threat model of a smart contract system before hunting specific bugs.
  Works through engagement outcomes, assets, actors and privilege tiers, trust boundaries,
  attack surface (state-changing entry points), deployment/config surfaces, and explicit
  non-goals (known/by-design/out-of-scope). Produces threat-model.md for later review steps
  and for goal-prompt writers that turn smells into outcome-shaped hunts. Use at the start
  of an audit or bounty after scope is set, before or alongside first-pass bug brainstorming,
  or whenever you need a durable "who can attack what / what counts / what does not" frame.
---

# Threat Modeling

Most reviews jump straight to pattern-matching known bug classes. This skill does the step before
that: it builds a map of **what is worth attacking, who can attack it, where the boundaries are,
what already does not count, and which deployment knobs change reachability** — so bug hunting
(and later `/goal` drafting) is aimed, not random.

The output is a standalone `threat-model.md`. First-pass, deep-reviewer, domain-mechanics,
invariant steps, and any goal-prompt writer should all read it.

A threat model is a description of the system's security-relevant structure, **not a list of
findings**. You are not proving bugs here. You are producing the frame that makes the later hunt
targeted.

## Applicability

Run this for any non-trivial contract system with value at stake, multiple actors, or external
integrations. Skip it (or keep it to a paragraph) for a single stateless library, a pure math
helper, or a throwaway script — there is no meaningful trust structure to map.

## Output

Follow the shared agent protocol at `references/conventions/agent-protocol.md` for
output-directory discovery and file rules. Write to `threat-model.md` in the audit output
directory. Write incrementally — one section at a time.

Never modify project source files. Create only `threat-model.md` (scratch notes, if any, stay in
the output dir — not the repo root).

## Context to read first

Read these if they exist (parse frontmatter first; deep-read only what you need):

| File | Why |
| ---- | --- |
| `audit-scope.md` | In-scope files, engagement type, known issues, output dir |
| `project-overview.md` | Build env, fork baseline, component inventory |
| `architecture-map.md` | Inheritance, proxies, ACL sketch, external deps |
| `notes/prior-audits.md` or audit PDFs/markdown in scope | Already-reported / by-design kills |
| `notes/leads.md` | Live tracker — dead leads, open config-gated questions |
| `notes/upstream-diff.md` | Fork delta vs inherited surface |
| `invariants.md` | Properties that should hold; often mirror trust assumptions |
| `bug-ideas.md` | Optional — use for Priority Scenarios cross-check, do not paste as findings |

If recon artifacts are missing, still produce a threat model from scope + code. Note the gap.

## The passes

Work in order. Each feeds the next.

### Pass 0 — Engagement outcomes & default attacker

Before naming assets, fix what "done" means for **this** engagement. See
`references/engagement-framing.md`.

Record:

1. **Engagement type** — bug bounty / contest / internal review (from `audit-scope.md` or ask).
2. **In-scope impact that pays or matters** — e.g. direct theft, permanent freeze of funds,
   unauthorized mint, critical privilege escalation under normal config. Be concrete for *this*
   program; do not invent severity ladders the program does not use.
3. **Default attacker** — usually an unprivileged remote/user who can call public entry points,
   hold/transfer tokens the protocol accepts, and control contracts they deploy. State explicitly
   what they do **not** control (admin keys, local kubeconfig-equivalents, source, privileged
   roles) unless the engagement says otherwise.
4. **Trusted operators** — admin/governance/oracle/keeper powers that are *assumed honest* for
   bounty purposes vs powers that are still in-scope abuse if unbounded.

This pass prevents later goals from optimizing for "any bug" or for admin-rugged-by-design noise.

### Pass 1 — Assets

Enumerate what an attacker would want to steal, break, or freeze. Be concrete and tie each to code.

- **Funds:** tokens/ETH held or controlled; who can move them and under what conditions.
- **Protocol state:** accounting whose corruption causes loss or insolvency (supplies, shares,
  debt, reserves, collateral ratios, exchange rates).
- **Access & control:** ownership, roles, upgrade rights, pause, whitelist wiring — control *is*
  an asset.
- **Data / integrity:** oracle inputs, signed payloads, commitments.
- **Availability:** functions whose blockage causes harm (withdrawals, liquidations, claims).

For each asset: where it lives (`file:L##`), and what "compromise" means for it.

### Pass 2 — Actors and privilege tiers

Enumerate every actor that can interact with the system and rank them by privilege. Method:
`references/actor-privilege-map.md` (Ownable/AccessControl, inline `msg.sender` checks, upgrade/init
privilege, multicall/permit/proxy gotchas).

Produce a tiered list, most-privileged first:

- **Owner / admin / governance / timelock**
- **Operational roles** — keeper, strategist, relayer, minter, pauser, liquidator, oracle updater
- **Users** — permissionless; usually the default attacker from Pass 0
- **External contracts** — tokens, AMMs, callbacks, flash-loan providers
- **The chain** — ordering, timestamp, MEV

For each actor: assets they can touch, trust the system places in them, and whether that trust is
in-scope to challenge under Pass 0.

### Pass 3 — Trust boundaries

A trust boundary is where control or data crosses between actors of different privilege, or between
this system and something outside it. Identify:

- **User → contract** — permissionless entry points
- **Contract → external contract** — tokens, oracles, integrations; returned data/control trusted
- **On-chain → off-chain** — signatures, feeds, attested data
- **Privilege escalation edges** — unguarded init, delegatecall, self-role-grant
- **Cross-chain / bridge** — if in scope

For each boundary: what is trusted across it, and what happens if that trust is violated.

### Pass 4 — Attack surface (entry points)

Map every **state-changing** externally reachable function to the privilege tier that can call it.
Method: `references/entry-point-extraction.md` (Slither `--print entry-points` if available, else
visibility/mutability matrix + callbacks). Exclude `view`/`pure`.

Classify: Public | Role-restricted | Restricted-review-required | Contract-only.
The **public** set is the primary surface for the default attacker.

### Pass 5 — Deployment & configuration surface

Code-only review misses bugs whose reachability is set at deploy/config time. Enumerate knobs that
change who can attack what:

- Market/listing parameters (collateral factors, caps, pause, rewards speeds)
- Oracle wiring (feed vs fixed price, staleness, which asset)
- Whitelist / allowlist / gate addresses (including `address(0)` = disabled)
- Upgrade / implementation addresses vs verified source
- Role membership and timelock wiring
- Markets or modules that **post-date** prior audits (unreviewed deploy surface)

For each knob: where it is read in code (`file:L##`), safe vs dangerous shapes, and whether current
deployed state is known or **BLOCKED-ONCHAIN**.

If `notes/leads.md` already tracks config-gated opens, cite those lead IDs rather than reinventing
them.

### Pass 6 — Non-goals (known, by-design, out-of-scope, dead)

A threat model that omits exclusions causes duplicate hunts and wasted `/goal` runs. Build an
explicit **does not count** list from:

- `audit-scope.md` out-of-scope / known issues
- Prior audit reports and `notes/prior-audits.md` (by-design and already-reported)
- Dead / invalid entries in `notes/leads.md` and marked-dead rows in `bug-ideas.md`
- Inherited-upstream issues that the engagement will reject **unless** exploitability depends on
  *this* deployment's config (say that distinction explicitly)

Each non-goal: one line, reason, and citation (report section, lead ID, or `file:L##`).

## Verification gate

Before finishing, check against the code — a threat model from names alone is worse than none:

- Every asset cites a `file:L##`. Drop anything you can't locate.
- Every privileged action is confirmed by an actual modifier/check; verify the modifier
  *implementation*, not just its name.
- Every entry point was confirmed by grep/Slither, not recalled.
- Every trust boundary names what is trusted and the consequence of betrayal.
- Every non-goal has a citation; do not mark something "known" from vibes.
- Deployment knobs that matter to open leads are listed or explicitly marked unknown.

Uncited or unconfirmed rows come out. This is a factual artifact.

## What is NOT a threat-model entry

- A `view`/`pure` function (no state change — not attack surface).
- A boundary where both sides are the same trust level with no privilege change.
- "The admin could be malicious" stated generically — only where a *specific* admin power exceeds
  what the engagement treats as in-scope abuse (name the function).
- A restated bug pattern ("possible reentrancy in withdraw") — that belongs in `bug-ideas.md`.
  This artifact frames where to look; it does not find.
- Re-opening a Pass 6 non-goal as a Priority Scenario.

## Output Format — threat-model.md

Begin with YAML frontmatter. Required keys: `file`, `generated`, `agent`, `project`, `status`.
Threat-model extras: `scope`, `protocol_type`, `engagement`, `default_attacker`, `asset_count`,
`public_entrypoint_count`, `priority_scenarios` (list), `non_goals_count`.

```markdown
# Threat Model

**Project:** [name]
**Scope:** [files or scope ref]
**Protocol type:** [lending / AMM / vault / …]
**Engagement:** [bounty | contest | internal]
**Default attacker:** [one sentence]

## Engagement Outcomes

- In-scope impacts that matter: …
- Explicitly out of impact / below bar: …
- Admin/oracle honesty assumptions: …

## Assets

| Asset | Type | Location | What compromise means |
| ----- | ---- | -------- | --------------------- |

## Actors & Privilege Tiers

| Actor | Tier | Powers | Assets reachable | In-scope to abuse? | Worst case |
| ----- | ---- | ------ | ---------------- | ------------------ | ---------- |

## Trust Boundaries

- **[boundary]** — trusts: [what]; if violated: [consequence] — `file:L##`

## Attack Surface (state-changing entry points)

### Public (unrestricted) — primary surface

| Function | File | Notes |
| -------- | ---- | ----- |

### Role-restricted

| Function | File | Role | Restriction |

### Restricted (review required)

| Function | File | Pattern | Why |

### Contract-only (callbacks)

| Function | File | Expected caller |

## Deployment & Configuration Surface

| Knob | Read site | Dangerous shape | Current state | Lead ref |
| ---- | --------- | --------------- | ------------- | -------- |

## Non-Goals (do not hunt / do not draft goals for)

| Item | Reason | Citation |
| ---- | ------ | -------- |

## Priority Attack Scenarios

Short list (typically 5–12): given the above, the most promising directions for the bug hunt /
goal drafting — each as **"actor X reaches asset Y across boundary Z"** (or via config knob K),
with a one-line why. Exclude anything in Non-Goals.
```

## Handoff

- **`## Priority Attack Scenarios`** seeds `bug-ideas.md` and aim for `deep-reviewer` /
  `domain-mechanics-reviewer`.
- **`## Non-Goals`** is mandatory input for any goal-prompt writer — skip dead angles; zoom or
  reframe only when a seed is still live.
- **`## Deployment & Configuration Surface`** gates on-chain verification before deep PoC time.
- Over-trusted roles and unconfirmed trust assumptions are candidates for `invariant-identifier`.
