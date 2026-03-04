# Audit Scope — Internal Review

## Review Type
**Internal Review** — Team-led security review of own codebase before deployment or external audit.

## Project Info
- **Project Name:** [project-name]
- **Repository:** [repo-url]
- **Branch/Commit:** [branch or commit hash]
- **Date:** [date]
- **Reviewer(s):** [names or handles]

## Output Directory
`audit-output/[project-name]/`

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
- `src/mocks/` — Mock contracts

## Token Interactions
<!-- What tokens does this protocol interact with? This prevents agents from flagging OOS token edge cases -->
- **Deposit/Stake Token:** [e.g., WETH, USDC — specify if only specific tokens, or any ERC20]
- **Reward Token(s):** [e.g., protocol governance token]
- **Receipt/Share Token:** [e.g., stToken, vault shares]
- **Fee-on-transfer tokens in scope?** [yes/no]
- **Rebasing tokens in scope?** [yes/no]

## External Dependencies
<!-- Contracts/protocols this code integrates with -->
| Dependency | Address/Version | Trust Level |
|------------|----------------|-------------|
| [e.g., OpenZeppelin] | [v4.9.0] | Trusted — audited library |
| [e.g., Chainlink Oracle] | [feed address] | Trusted — verify staleness |
| [e.g., Uniswap V3 Router] | [address] | Semi-trusted — verify return values |

## Known Issues / Accepted Risks
<!-- Things the team already knows about and has accepted — agents should not re-flag these -->
- [e.g., "Owner can pause and upgrade — accepted risk with timelock"]
- [e.g., "Rounding in reward distribution favors protocol by design"]

## Review Focus Areas
<!-- What the team is most concerned about -->
- [ ] [e.g., "New reward distribution logic in StakingRewards.sol"]
- [ ] [e.g., "Migration path from v1 to v2 contracts"]
- [ ] [e.g., "Access control after ownership transfer"]

## Deployment Context
- **Chain(s):** [e.g., Ethereum mainnet, Arbitrum, Base]
- **Upgrade Pattern:** [e.g., UUPS proxy, transparent proxy, immutable]
- **Admin/Governance:** [e.g., multisig address, timelock duration, governance contract]

## Notes
- [any additional context for reviewers]
