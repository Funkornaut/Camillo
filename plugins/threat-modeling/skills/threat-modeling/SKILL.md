---
name: threat-modeling
description:
  Build a systematic threat model of a smart contract system before hunting specific bugs. Works through assets (what is
  worth stealing or breaking), actors and their privilege tiers, trust boundaries (where control or data crosses between
  parties), and the attack surface (state-changing entry points mapped to who can reach them). Produces a
  threat-model.md artifact that later review steps consume. Use at the start of an audit, after scope is set, before or
  alongside first-pass bug brainstorming — especially when you want to reason about who can attack what, rather than
  jump straight to known bug patterns.
---

# Threat Modeling

Most reviews jump straight to pattern-matching known bug classes. This skill does the step before that: it builds a map
of **what is worth attacking, who can attack it, and where the boundaries are** — so that bug hunting is aimed, not
random. The output is a standalone `threat-model.md` that the first-pass, deep-reviewer, domain-mechanics, and invariant
steps all read.

A threat model is a description of the system's security-relevant structure, not a list of findings. You are not proving
bugs here. You are producing the frame that makes the later bug hunt targeted: every asset is something a finding could
compromise, every trust boundary is where a finding could live, every privilege tier is an attacker profile.

## Applicability

Run this for any non-trivial contract system with value at stake, multiple actors, or external integrations. Skip it (or
keep it to a paragraph) for a single stateless library, a pure math helper, or a throwaway script — there is no
meaningful trust structure to map.

## Output

Follow the shared agent protocol at `references/conventions/agent-protocol.md` for output-directory discovery and file
rules. Write to `threat-model.md` in the audit output directory. Read `audit-scope.md`, `project-overview.md`, and
`architecture-map.md` first if they exist; they tell you scope, build layout, and component relationships. Write
incrementally — one section at a time.

Never modify project source files. Create only `threat-model.md` (and note any supporting scratch in the output dir, not
the repo root).

## The four passes

Work these in order. Each feeds the next: assets tell you what privilege matters, privilege tiers tell you which
boundaries are dangerous, boundaries tell you which entry points are the attack surface.

### Pass 1 — Assets

Enumerate what an attacker would want to steal, break, or freeze. Be concrete and tie each to the code.

- **Funds:** tokens/ETH held or controlled by the contracts; who can move them and under what conditions.
- **Protocol state:** accounting a corruption of which causes loss or insolvency (supplies, shares, debt, reserves,
  collateral ratios).
- **Access & control:** ownership, roles, upgrade rights, pause switches — control _is_ an asset.
- **Data / privacy:** anything whose confidentiality or integrity matters (commitments, off-chain-signed data, oracle
  inputs).
- **Availability:** functions whose being blocked causes harm (withdrawals, liquidations, redemptions).

For each asset: where it lives (`file:L##`), and what "compromise" means for it.

### Pass 2 — Actors and privilege tiers

Enumerate every actor that can interact with the system and rank them by privilege. This absorbs access-control review —
see `references/actor-privilege-map.md` for the extraction method (Ownable/AccessControl patterns, inline `msg.sender`
checks, role-name conventions, upgrade/init privilege, the gotchas around initializers/proxies/multicall/permit).

Produce a tiered list, most-privileged first:

- **Owner / admin / governance / timelock** — what each can do, and the worst thing they can do (rug vectors, unchecked
  upgrades, parameter abuse).
- **Operational roles** — keeper, strategist, relayer, minter, pauser, liquidator, oracle updater — their exact powers.
- **Users** — the permissionless actors; the default attacker.
- **External contracts** — integrated protocols, callback callers, flash-loan providers.
- **The chain itself** — miners/sequencers (ordering, timestamp), and MEV searchers.

For each actor, state the assets (Pass 1) they can touch and the trust the system places in them. An over-trusted role
is a finding waiting to happen; note it.

### Pass 3 — Trust boundaries

A trust boundary is any point where control or data crosses between actors of different privilege, or between this
system and something outside it. These are where bugs concentrate. Identify:

- **User → contract:** every permissionless entry point (the raw attack surface, mapped in Pass 4).
- **Contract → external contract:** calls out to tokens, oracles, integrated protocols — where returned data or control
  is trusted.
- **On-chain → off-chain:** signatures, oracle feeds, anything the contract accepts as attested by another party.
- **Privilege escalation edges:** where a lower tier could reach a higher tier's power (unguarded function,
  delegatecall, init, self-role-grant).
- **Cross-chain / bridge:** message passing where the other side's honesty is assumed.

For each boundary: what is trusted across it, and what happens if that trust is violated.

### Pass 4 — Attack surface (entry points)

Map every **state-changing** externally reachable function to the privilege tier that can call it. This absorbs
entry-point analysis — see `references/entry-point-extraction.md` for the mechanical method (Slither
`--print entry-points` first if available, else the visibility/mutability matrix, callback detection, and access
classification). Exclude `view`/`pure`.

Classify each entry point as: Public (unrestricted), Role-restricted (which role), Restricted-review-required
(inline/dynamic checks), or Contract-only (callbacks). The **public** set is the primary attack surface — the functions
an arbitrary attacker can call — and gets priority in the later hunt.

## Verification gate

Before finishing, check each pass against the code — a threat model built from names and assumptions is worse than none:

- Every asset cites a `file:L##`. Drop anything you can't locate.
- Every privileged action is confirmed by an actual modifier/check, not an assumed one. Verify the modifier's
  _implementation_, not just its name.
- Every entry point in the surface map was confirmed by grep/Slither, not recalled.
- Every trust boundary names what is trusted and the consequence of betrayal.

Uncited or unconfirmed rows come out. This is a factual artifact.

## What is NOT a threat-model entry

- A `view`/`pure` function (no state change — not attack surface).
- A boundary where both sides are the same trust level with no privilege change.
- "The admin could be malicious" stated generically — only include it where a _specific_ admin power exceeds what the
  design should allow (name the function).
- A restated bug pattern ("possible reentrancy in withdraw") — that belongs in `bug-ideas.md`, not here. This artifact
  frames where to look; it does not find.

## Output Format — threat-model.md

Begin with YAML frontmatter (schema in `references/conventions/agent-protocol.md`).

```markdown
# Threat Model

**Project:** [name] **Scope:** [files] **Protocol type:** [DeFi / staking / bridge / governance / NFT / …]

## Assets

| Asset          | Type  | Location        | What compromise means |
| -------------- | ----- | --------------- | --------------------- |
| Vault deposits | Funds | `Vault.sol:L##` | Direct depositor loss |

## Actors & Privilege Tiers

| Actor | Tier           | Powers            | Assets reachable | Worst case                     |
| ----- | -------------- | ----------------- | ---------------- | ------------------------------ |
| Owner | Admin          | setFee, upgrade   | all              | Unchecked upgrade → full drain |
| User  | Permissionless | deposit, withdraw | own shares       | (default attacker)             |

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

## Priority Attack Scenarios

Short list: given the above, the [N] most promising directions for the bug hunt — each as "actor X reaches asset Y
across boundary Z". These seed `bug-ideas.md`.
```

## Handoff

The `## Priority Attack Scenarios` section is the bridge to bug hunting: each line is a candidate for `bug-ideas.md` and
a starting point for `deep-reviewer` and `domain-mechanics-reviewer`. Over-trusted roles and unconfirmed trust
assumptions are also candidates for the `invariant-identifier` (they often correspond to invariants that _should_ hold
but aren't enforced).
