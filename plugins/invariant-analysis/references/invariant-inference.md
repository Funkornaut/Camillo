# Inferring Invariants from Code

A protocol's invariants are rarely written down. Most are _implied_ by how state variables move together. This reference
gives a mechanical way to surface those implied relationships so you can name them, then check whether any function
breaks them. It is the "how do I find the invariants in the first place" companion to the `invariant-identifier` agent's
category checklist.

Use it when a contract has non-trivial accounting — multiple state variables that must stay in agreement (supplies,
balances, reserves, debt, shares, locked/free splits). Skip it for stateless or single-variable logic; there is nothing
to correlate.

## Step 1 — Cluster state variables that move together

Two state variables are probably bound by an invariant if the same functions tend to write both. Measure
co-modification:

```
For each pair of state variables (A, B):
  fnsA = functions that write A
  fnsB = functions that write B
  CoMod(A, B) = |fnsA ∩ fnsB| / |fnsA ∪ fnsB|
  If CoMod(A, B) > ~0.6  →  A and B are candidates for a shared invariant
```

Worked example — an ERC20:

```
mint()      writes totalSupply AND balances   → both
burn()      writes totalSupply AND balances   → both
transfer()  writes balances only              → one
CoMod(totalSupply, balances) = 2/3 ≈ 0.67  →  cluster (totalSupply, balances)
```

The threshold is a heuristic, not a law. A pair that co-moves in every function _except one_ is often the most
interesting case — that one function is where the invariant may break.

## Step 2 — Infer the relationship from the deltas

For each clustered pair, look at how each function changes both variables and match the pattern:

| Delta pattern across all functions                              | Inferred invariant            | Class                      |
| --------------------------------------------------------------- | ----------------------------- | -------------------------- |
| `Δtotal = +x`, `Δbalance = +x` on writes; net-zero on transfers | `total == sum(balances)`      | Aggregation (sum)          |
| `ΔA = −ΔB` always                                               | `A + B == constant`           | Conservation (difference)  |
| `ΔA × c = ΔB` always                                            | `A / B == c` (ratio)          | Ratio                      |
| `A` never decreases                                             | `Aₙ₊₁ >= Aₙ`                  | Monotonic                  |
| `ΔB` occurs whenever `ΔA` occurs                                | "if A changes, B must change" | Synchronization (coupling) |

The five classes map to `invariant-types.md`. Assign a confidence:

| Confidence | Meaning                                                          |
| ---------- | ---------------------------------------------------------------- |
| ≥ 90%      | Holds in every write site you examined — STRONG                  |
| 70–89%     | Holds in most, one or two unclear — MODERATE, worth manual check |
| < 70%      | Coincidental co-movement — WEAK, likely not a real invariant     |

## Step 3 — Find the function that breaks it

Once you have named an invariant `I(A, B)`, walk every function that writes `A` or `B` and ask whether it preserves `I`:

```
For each inferred invariant I(A, B):
  For each function F that writes A or B:
    Reason about state before F and after F.
    If I held before but can fail to hold after  →  F is a candidate violation.
```

A function that writes one side of a clustered pair but not the other is the classic signature of a broken invariant:
unauthorized mint (balances up, totalSupply not — or vice versa), a rebase that forgets an aggregate, an admin "fix"
that moves `locked` without touching `free`.

## Rationalizations to reject

When you find a function that appears to break an inferred invariant, do not talk yourself out of it with any of these:

- _"totalSupply is just for display."_ Protocols price shares, weight votes, and compute market cap off it. Drift is
  exploitable.
- _"Admin functions are allowed to bypass accounting."_ An admin function that breaks accounting creates permanent
  insolvency — that is worse, not exempt.
- _"The difference is tiny."_ Small accounting errors compound across transactions and can be amplified with flash
  loans.
- _"It's an emergency function."_ Emergency functions that corrupt state invariants create the next emergency.
- _"transfer doesn't update totalSupply, so the invariant is wrong."_ Correct that it shouldn't — but verify the _net_
  change to `sum(balances)` is zero. That is the invariant, still holding.

## Where this feeds

Every invariant you infer and name here becomes a row in `invariants.md` (via the `invariant-identifier` agent) and a
candidate flag for the CTF challenge skill, which turns the highest-value ones into concrete, machine-checkable win
conditions an attacker agent then tries to trip.
