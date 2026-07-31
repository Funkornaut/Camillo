# Staking Mechanics — Reference

Reach for this when the target is a staking protocol: reward accumulators, share-based staking, lockups, slashing,
delegation, epochs. It is a map of where staking systems go wrong, not a checklist to fill in. Use the areas that match
the mechanics actually present; ignore the rest. The reviewer's job is to reason about the protocol's promise to stakers
and find where the code breaks it — these notes sharpen that reasoning with the specific failure shapes each mechanism
has.

## Reward distribution & accumulation

- Rewards-per-share scaling (1e18 / 1e36): large enough that small stakers don't round to zero?
- Accumulator formula edges: `rewardPerShare += newRewards * PRECISION / totalStaked` when `totalStaked == 0` or
  `newRewards == 0`.
- Claim math: `pending = userStake * (accRewardPerShare - userRewardDebt) / PRECISION` correct across
  deposits/withdrawals?
- Is `rewardDebt` recomputed on _every_ balance change?
- Rounding direction — does dust favor protocol or user, and can it accumulate?
- Donation attack: can someone push rewards directly to inflate `rewardPerShare` and grief small stakers?

## Share / exchange rate

- Monotonicity: assets-per-share only rises? Can it drop unexpectedly?
- First-depositor inflation: mint 1 share, donate a large amount, later depositors lose to rounding.
- Single-tx manipulation of the rate (flash loan).
- Deposit rounds shares DOWN, withdrawal rounds assets DOWN (favor protocol)?
- `totalAssets()/totalSupply()` when either is zero.

## Lockup & unstaking

- Can lockups be bypassed via transfer/delegation/indirect paths?
- Early-withdrawal penalty math — can penalty exceed stake?
- Cooldown state machine (staked → cooldown → withdrawable → withdrawn) — can states be skipped?
- Withdrawal-queue griefing / FIFO blocking.
- Re-stake during cooldown: does the timer reset correctly?

## Slashing & penalties

- Slash % applied correctly to all affected stakers.
- Front-run a slash by starting unstake — is cooldown long enough?
- Malicious operator triggering slashing to harm delegators.
- Interaction with locked vs unlocked balances, and with pending rewards.

## Delegation

- Atomic balance transfer on delegate/undelegate.
- Redelegation without an unearning gap.
- Reward routing (delegator vs validator) and split correctness.
- Validator total delegated stays in sync with individual records.

## Flow integrity, tokens, epochs, compounding, emergency, fees

- State-transition enforcement; partial amounts; same-block stake+unstake; reentrancy on ETH/callback tokens.
- Reward-token assumptions (fee-on-transfer / rebasing / ERC-777); distribution exceeding balance; multi-token
  accumulator isolation; recovery vs user claims.
- Epoch boundary atomicity; tracking gaps between epochs; `block.timestamp` manipulation; late/past-epoch claims and
  deadlines.
- Compounding formula correctness and precision loss over repeated ops; MEV on the compound action.
- Emergency withdrawal vs reward forfeiture; accumulator correctness across pause/unpause; admin pause-and-drain /
  timelock.
- Fee basis (deposit/withdraw/reward), atomic vs front-runnable collection, treatment of accrued fees when recipient
  changes.

## Cross-references

- Rounding/precision detail → `../../../../evm-security/references/vuln-library/input-arithmetic/`
- Reward-token weirdness → `../../../../evm-security/references/vuln-library/external-calls/weird-erc20.md`
- Accumulator-vs-balance accounting invariants → `invariant-analysis` inference method
