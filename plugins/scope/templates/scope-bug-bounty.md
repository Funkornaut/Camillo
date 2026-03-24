# Audit Scope — Bug Bounty

## Review Type
**Bug Bounty** — Hunting for vulnerabilities in a live/deployed protocol's bug bounty program.

## Bounty Program Info
- **Platform:** [Immunefi / HackerOne / Bugcrowd / direct program]
- **Project Name:** [project-name]
- **Program URL:** [link to bounty page]
- **Repository:** [repo-url]
- **Branch/Commit:** [branch or commit hash — match deployed version]
- **Max Payout:** [e.g., $100k for Critical]

## Output Directory
`audit-output/[project-name]/`

## Payout Structure
<!-- Understanding payouts helps prioritize which severity to focus on -->
| Severity | Payout Range | Requirements |
|----------|-------------|--------------|
| Critical | $XX - $XX | [e.g., PoC required, funds at risk] |
| High | $XX - $XX | [e.g., PoC required] |
| Medium | $XX - $XX | [e.g., description sufficient] |
| Low | $XX - $XX | [e.g., if accepted at all] |

## Deployed Contract Addresses
<!-- Bug bounties target LIVE contracts — need addresses for fork testing -->
| Contract | Chain | Address | Verified Source |
|----------|-------|---------|----------------|
| [name] | [chain] | `0x...` | [etherscan link] |

## In-Scope Files

| File | Contract(s) | nSLOC | Deployed Address |
|------|------------|-------|------------------|
| `src/Example.sol` | ExampleContract | ~XX | `0x...` on [chain] |

**Total in-scope files:** X
**Total nSLOC:** ~X

## Out of Scope

Everything not listed above is out of scope. Agents should NOT review, flag findings in, or run static analysis on files outside this scope.

Explicitly excluded:
- `test/` — Test files
- `script/` — Deployment scripts
- Third-party contracts not deployed by the protocol
- [list any specific exclusions from the bounty program]

## Bounty Program Exclusions
<!-- Most bounty programs have specific exclusion lists — CRITICAL to avoid wasting time on invalid submissions -->
- [ ] Centralization risks (usually excluded)
- [ ] Known issues from previous audits (usually excluded)
- [ ] Theoretical attacks without PoC (often excluded for high/critical)
- [ ] Attacks requiring compromised admin keys (often excluded)
- [ ] Front-running/MEV that doesn't lead to direct fund loss (varies)
- [ ] Gas optimization (always excluded)
- [ ] Best practices / informational (always excluded)
- [paste any additional exclusions from the program page]

## Token Interactions
- **Deposit/Stake Token:** [exact tokens the deployed contracts interact with]
- **Reward Token(s):** [list]
- **Receipt/Share Token:** [list]
- **Fee-on-transfer tokens in scope?** [yes/no — check program page]
- **Rebasing tokens in scope?** [yes/no]
- **TVL:** [current TVL — higher TVL = higher impact = higher payout]

## External Dependencies (Live)
<!-- For bug bounties, we care about LIVE integrations and their current state -->
| Dependency | Live Address | Chain | Notes |
|------------|-------------|-------|-------|
| [e.g., Chainlink ETH/USD] | `0x...` | Ethereum | [staleness threshold?] |
| [e.g., Uniswap V3 Pool] | `0x...` | Ethereum | [liquidity depth?] |

## Known Issues / Previous Audits
<!-- Duplicating known issues wastes time and gets rejected -->
| Source | Date | Link | Key Findings |
|--------|------|------|--------------|
| [e.g., Trail of Bits audit] | [date] | [link] | [summary of findings] |
| [e.g., Previous bounty payouts] | [date] | [link] | [what was already found] |

## Protocol Context
- **Protocol Type:** [AMM / Lending / Staking / Vault / Bridge / other]
- **Key Mechanisms:** [list]
- **Chain(s):** [which chains are deployed]
- **Upgrade Pattern:** [immutable / proxy type — can they patch?]
- **Admin/Governance:** [multisig? timelock? governance?]
- **Current State:** [is the protocol live with real TVL? in beta?]

## Fork Testing Setup
<!-- For bounty PoCs, fork testing against live state is essential -->
```bash
# RPC endpoints for fork testing
# Ethereum: $ETH_RPC_URL
# Arbitrum: $ARB_RPC_URL
# Base: $BASE_RPC_URL

# Example fork test command
forge test --fork-url $ETH_RPC_URL --fork-block-number [recent-block] --match-test test_PoCExploit -vvvv
```

## Impact Definitions
<!-- From the bounty program — what counts as Critical vs High vs Medium -->
- **Critical:** [e.g., "Direct theft of user funds, permanent freezing of funds > $1M"]
- **High:** [e.g., "Theft of unclaimed yield, temporary freezing of funds"]
- **Medium:** [e.g., "Smart contract unable to operate, griefing with no fund loss"]

## Review Priority — Bug Bounty Strategy
<!-- Bug bounties reward ONLY valid, unique, impactful findings -->
1. [ ] **Critical fund-loss vectors** — direct theft, permanent freeze, oracle manipulation leading to insolvency
2. [ ] **High-impact state corruption** — accounting errors that accumulate, share price manipulation
3. [ ] **Cross-contract attack paths** — composability issues, flash loan vectors, callback exploits
4. [ ] **Edge cases in live state** — what happens with current TVL, current token balances, current parameters?
5. [ ] **Recent code changes** — if the protocol recently upgraded, focus on the diff

## PoC Requirements
<!-- Bug bounties almost always require a PoC for high/critical -->
- **Critical submissions:** PoC required — must demonstrate fund loss on fork
- **High submissions:** PoC required — must demonstrate impact
- **Medium submissions:** [PoC required / detailed description sufficient]
- **PoC format:** [Foundry fork test / Hardhat script / other]

## Notes
- [any additional context from the bounty program]
- [e.g., "Protocol team is responsive on Immunefi, avg 48h first response"]
- [e.g., "Program has paid $X in total bounties — active and well-funded"]
