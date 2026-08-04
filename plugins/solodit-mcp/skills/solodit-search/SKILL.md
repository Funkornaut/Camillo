---
name: solodit-search
description:
  Search Solodit's database of real-world audit findings (Code4rena, Sherlock, Cyfrin, Spearbit, Trail of Bits, etc.)
  for prior art on a suspected bug, a protocol category, or a vulnerability class. Use when validating a bug idea
  against known precedent, checking whether a pattern has a history of real findings before spending review time on it,
  or grounding a domain-mechanics review (staking/AMM/lending/vault) in what auditors have actually found in that
  category before. Not a substitute for reading the code — a precedent lookup, not a detector.
---

# Solodit Search

Query the Solodit findings database (`solodit-mcp`) for prior art from real audits. Four tools, one budget: **20
requests / 60 seconds**, shared across the whole session.

## When to Use

- **Validating a bug idea** — before writing up a suspected finding, check `find_similar_vulnerabilities` for whether
  this exact pattern has precedent. A hit doesn't prove the bug is real here; it does tell you what to check to confirm
  or kill it fast.
- **Domain-mechanics grounding** — before reviewing a staking/AMM/lending/vault contract, pull HIGH/MEDIUM findings
  tagged for that `protocolCategory` to calibrate what actually goes wrong in that category, not just what's
  theoretically possible.
- **Post-hoc reference** — after a `deep-reviewer` finding is confirmed, `get_finding` on a close match to cite as
  precedent in the report (`sourceLink`), strengthening the write-up.
- **New/unfamiliar pattern** — a bug idea that doesn't fit the EVM vuln-library categories in
  `plugins/evm-security/references/vuln-library/`. Check if it's a known class before treating it as novel.

## When NOT to Use

- As a first-pass bug finder. Solodit returns findings from _other_ protocols — it never tells you whether _this_
  codebase has the bug. `recon`, `evm-security`, `domain-reviewers` do that job; this only supplies precedent.
- To bulk-download findings "just in case." Every call spends rate-limit budget shared by the rest of the session —
  query when a specific question needs an answer, not speculatively.
- As a citation source for the reader's benefit alone. Only pull a finding in if it changes your confidence or gives the
  reader a concrete "this class of bug has drained real funds before" anchor — don't pad reports with links.

## Setup

Requires `SOLODIT_API_KEY` in the environment the MCP server launches in (get one at solodit.cyfrin.io → account
dropdown → API Keys). Without it every call fails with 401 — check `check_rate_limit` or the first tool call's error
before assuming the database has no results for a query.

## The Tools

| Tool                           | Use for                                                                                                                                                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `find_similar_vulnerabilities` | **Default starting point.** Describe the suspected bug in plain English; defaults to HIGH/MEDIUM, sorted by quality.                                                                                                              |
| `search_findings`              | Full filter control — firm, protocol, tags, language, date range, quality/rarity thresholds. Use when `find_similar_vulnerabilities` is too broad or you need a specific slice (e.g. only Sherlock contests in the last 90 days). |
| `get_finding`                  | Pull the full markdown write-up for one finding by slug, once search has narrowed to a specific candidate. Don't call this speculatively across a result set — read the summaries from search first.                              |
| `check_rate_limit`             | Call before a multi-query investigation (e.g. checking several bug ideas back to back) so you don't burn the budget mid-task and stall the audit.                                                                                 |

`firms`, `tags`, `protocolCategory`, and `languages` all take **plain string arrays** at the tool-call layer — e.g.
`firms: ["Pashov Audit Group", "Cyfrin"]`, not `[{"value": "Pashov Audit Group"}]`. The `{value, label}` wrapper is the
underlying Solodit HTTP API's request shape; `search_findings` converts to it for you internally. Passing the wrapped
shape to the tool fails validation.

## Query Construction

- **Describe the mechanism, not the label.** `"first depositor inflation attack on empty ERC4626 vault"` beats
  `"inflation"` — the API searches title+content, and specific mechanism language matches better than a bug-class
  buzzword.
- **Narrow before you paginate.** A 100-result page you skim is worse than a 10-result page that's already relevant. Add
  `tags`, `protocolCategory`, or `impact` before reaching for a second page.
- **`qualityScore` filters write-up quality, not the bug's severity** — raise it (3+) when you want well-explained
  precedent to reason from, not a firehose of terse one-liners.
- **`rarityScore` (the API's `general_score`) signals how unusual the finding is** — low-rarity, high-frequency findings
  (e.g. missing zero-address checks) are weak precedent for "is this exploitable," since they get flagged reflexively;
  high-rarity findings are stronger signal that a real exploit path existed.
- Default `impact: ["HIGH", "MEDIUM"]` unless the question is specifically about a LOW/GAS pattern — most audit-time
  questions care about exploitability, not style findings.

## Where This Fits in the Pipeline

```
recon / domain-mechanics-reviewer
  → protocolCategory search for calibration before deep review
deep-reviewer (validating a bug idea)
  → find_similar_vulnerabilities to check precedent, cite in report if confirmed
invariant-analysis
  → search for prior findings that broke the same invariant class elsewhere
```

Findings pulled in here are **supporting evidence in a report already grounded in this codebase's code** — follow
`references/conventions/agent-protocol.md`'s report-writing rules: cite with `sourceLink`, one sentence of relevance, no
re-explaining what the referenced bug class is.

## Rationalizations to Reject

- "No similar findings came back, so this isn't a real bug" — Solodit's coverage is competitive-audit and firm-report
  findings; absence of precedent means nothing about a novel or protocol-specific pattern. Never use a null result to
  close a bug idea.
- "This finding matched, so ours is confirmed" — a title/keyword match is a lead, not proof. Still verify against this
  codebase's actual state and control flow.
- "I'll just pull the top 50 and skim" — burns most of the per-minute budget on one query; narrow the filter instead.
- "Quality score is low, so I'll ignore it" — a low quality (write-up clarity) score with a high rarity score can still
  be the single most relevant precedent; don't conflate the two scores.

## Output Format

When surfacing precedent in a report or to the user, use a compact table, not raw JSON:

```markdown
### Known Precedent

| Finding             | Firm | Impact | Why It's Relevant                                  |
| ------------------- | ---- | ------ | -------------------------------------------------- |
| [Title](sourceLink) | Firm | HIGH   | One sentence tying it to the bug idea under review |
```
