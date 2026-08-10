# Engagement Framing — Reference

Method for Pass 0 of the threat model: fix what counts as a valid outcome for *this* engagement
before enumerating assets and surfaces. Without this pass, later hunters and `/goal` writers
optimize for "any interesting bug" and burn time on admin-rugged-by-design or out-of-scope paths.

## Engagement types

| Type | Default attacker bias | Admin abuse |
| ---- | --------------------- | ----------- |
| Bug bounty | Unprivileged user / remote caller under normal config | Usually out unless program lists privileged roles as in-scope |
| Audit contest | Same, plus judge rubric / severity definitions in scope | Follow contest docs |
| Internal review | Often includes privileged-role misuse and operational failure | In scope unless client says otherwise |

Read `audit-scope.md` first. If the engagement type is unclear, state the assumption explicitly in
`threat-model.md` rather than guessing silently.

## What to record

1. **Impacts that matter** — theft, permanent freeze, unauthorized mint/burn, critical auth bypass,
   insolvency of the pool, etc. Prefer the program's own severity language when available.
2. **Impacts that do not** — griefing below bar, gas grief only, issues requiring already-compromised
   admin keys, issues in out-of-scope peripherals (UI, off-chain keepers) unless they feed on-chain
   trust.
3. **Default attacker capabilities**
   - Can: call public/external entry points; deploy contracts; hold/transfer accepted tokens; choose
     calldata; sometimes be a liquidator or another user.
   - Cannot (unless engagement says otherwise): steal admin keys; rewrite source; set env/CLI of
     operators; control honest oracle operators; presuppose prior code execution on victim machines.
4. **Trusted-but-powerful roles** — list admin/gov/oracle powers that are *assumed honest* for
   scoring. Still document the power in Pass 2 (Actors); mark "in-scope to abuse?" = no when the
   engagement excludes it.

## Bounty-specific traps

- **By-design gates** documented in prior audits (e.g. whitelist on mint only) are Non-Goals, not
  Priority Scenarios — unless a *different* boundary (e.g. borrow) was never enumerated.
- **Inherited upstream code** is not automatically "already reported." Prefer: low prior for novel
  *code-only* bugs; stay live when exploitability depends on *this deployment's* config.
- **Post-audit deployments** (new markets, new modules) are first-class Priority Scenario seeds even
  when the bytecode matches an old pattern.
- **Config-gated severity** (reward speeds zero, collateral factor zero, whitelist unset) must appear
  in Pass 5 so goals do not claim Critical without the on-chain read.

## Feeding goal-prompt writers

Pass 0 + Non-Goals (Pass 6) are the difference between:

- bad goal: "find bugs in the whitelist"
- good goal: "find one in-scope, previously unreported loss path reachable by the default attacker
  under normal market config; exclude OZ/Coinspect by-design mint-only whitelist behavior; prefer
  unaudited markets and config-dependent inherited paths"

The threat model states the frame; the goal writer turns one live seed into one outcome.
