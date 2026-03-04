# Audit Scope — Audit Competition

## Review Type
**Audit Competition** — Competitive audit on a platform (Code4rena, Sherlock, Hats, CodeHawks, etc.).

## Competition Info
- **Platform:** [Code4rena / Sherlock / Hats / CodeHawks / other]
- **Project Name:** [project-name]
- **Competition URL:** [link to contest page]
- **Start Date:** [date]
- **End Date:** [date]
- **Repository:** [repo-url]
- **Branch/Commit:** [branch or commit hash]

## Output Directory
`audit-output/[project-name]/`

## Prize & Severity Info
<!-- Understanding the payout structure helps prioritize -->
- **Total Prize Pool:** [amount]
- **Severity Definitions:** [link to platform's severity guide or paste below]
- **High/Medium Split:** [e.g., "Highs get 60%, Mediums get 30%"]
- **Known Issue Policy:** [e.g., "Known issues in README are invalid"]

## In-Scope Files

| File | Contract(s) | nSLOC | Notes |
|------|------------|-------|-------|
| `src/Example.sol` | ExampleContract | ~XX | [core/peripheral/library] |

**Total in-scope files:** X
**Total nSLOC:** ~X

## Out of Scope

Everything not listed above is out of scope. Agents should NOT review, flag findings in, or run static analysis on files outside this scope.

Explicitly excluded:
- `test/` — Test files
- `script/` — Deployment scripts
- Files not listed in the contest scope

## Token Interactions
- **Deposit/Stake Token:** [specify exact tokens — critical for filtering false positives]
- **Reward Token(s):** [list]
- **Receipt/Share Token:** [list]
- **Fee-on-transfer tokens in scope?** [yes/no — check contest README]
- **Rebasing tokens in scope?** [yes/no — check contest README]
- **ERC-777 tokens in scope?** [yes/no]
- **Weird ERC-20s in scope?** [yes/no — e.g., USDT no-return, low-decimal tokens]

## External Dependencies
| Dependency | Address/Version | Trust Level |
|------------|----------------|-------------|
| [e.g., OpenZeppelin] | [version] | Trusted |
| [e.g., Chainlink] | [feed] | Semi-trusted |

## Known Issues / Accepted Risks
<!-- From the contest README — findings that duplicate these are INVALID -->
- [paste known issues from contest page]
- [e.g., "Centralization risk of admin is known and accepted"]
- [e.g., "Protocol only supports standard ERC20 tokens"]

## Previous Audits
<!-- Findings from previous audits are usually invalid if already fixed -->
| Auditor | Date | Report Link | Status |
|---------|------|-------------|--------|
| [e.g., Trail of Bits] | [date] | [link] | [Fixed / Acknowledged / Disputed] |

## Contest-Specific Rules
<!-- Platform-specific judging criteria that affect what's valid -->
- **Duplicate Policy:** [e.g., "Duplicates of the same root cause are grouped"]
- **QA Report:** [e.g., "Low/Informational findings should be submitted as QA report"]
- **Gas Report:** [e.g., "Gas optimizations go in a separate gas report"]
- **Minimum Severity for Submission:** [e.g., "Only Medium and above"]
- **PoC Required:** [yes/no — for which severities?]

## Protocol Context
<!-- From the contest README — helps agents understand intended behavior -->
- **Protocol Type:** [AMM / Lending / Staking / Vault / Bridge / other]
- **Key Mechanisms:** [list the core mechanics]
- **Invariants:** [any invariants stated by the protocol team]
- **Chain(s):** [e.g., Ethereum, Arbitrum, multi-chain]
- **Upgrade Pattern:** [immutable / proxy type]

## Review Priority
<!-- What to focus on for maximum competition impact -->
1. [ ] High-severity exploits with PoC (highest payout)
2. [ ] Medium-severity logic errors
3. [ ] Issues unique to this protocol's design (less likely to be duplicated)
4. [ ] Edge cases in token handling and external integrations

## Notes
- [any additional context from the contest page]
- [e.g., "The team has stated X about their design decisions in Discord"]
