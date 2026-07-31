# Actor & Privilege Extraction — Reference

Method for Pass 2 of the threat model (actors and privilege tiers). This absorbs the old access-control review: instead
of producing a separate access-control report, you extract the same information as one layer of the threat model.
Findings about _misconfigured_ access control are surfaced here as over-trusted roles and privilege-escalation
boundaries, then handed to the bug hunt.

## What to extract

For every state-changing entry point (from `entry-point-extraction.md`), determine who can call it and record the
privilege required. Build the tiered actor list from the union of all those restrictions.

## Ownership patterns

- `Ownable` / `Ownable2Step`: used correctly? Can ownership be renounced accidentally? Single owner = single point of
  failure?
- Timelock on critical owner actions?

## Role-based access control

- Roles properly defined and separated? `DEFAULT_ADMIN_ROLE` separation?
- Can the admin grant/revoke any role (and thereby reach any power)?
- Are role checks applied _consistently_ across all functions that need them? (An inconsistency is a `semantic-guard`
  lead.)

## Modifier analysis

- Map every `onlyOwner`, `onlyRole(...)`, and custom modifier to the functions it guards.
- Missing modifiers on state-changing functions that peers guard.
- Verify each modifier's _implementation_ — a correct-looking name with broken require logic is the bug.
- Modifier ordering issues.

## Privilege escalation (the dangerous boundaries)

- Can any role grant itself higher privileges?
- Functions that bypass access control entirely.
- `initialize()` callable more than once on upgradeable contracts.
- Hidden/undocumented admin functions.
- `delegatecall` reaching privileged state.

## External trust

- Which external contracts are trusted, and can the admin swap them?
- Approval patterns granting excessive/unbounded allowance.

## Modifier-name → tier conventions

| Modifier pattern                                                                | Tier                      |
| ------------------------------------------------------------------------------- | ------------------------- |
| `onlyOwner`, `onlyAdmin`, `onlyRole(ADMIN_ROLE)`                                | Admin/Owner               |
| `onlyGovernance`, `onlyRole(GOVERNANCE_ROLE)`                                   | Governance                |
| `onlyGuardian`, `onlyPauser`, `whenNotPaused`                                   | Guardian/Pauser           |
| `onlyMinter` / `onlyOperator` / `onlyKeeper` / `onlyRelayer` / `onlyStrategist` | Operational role          |
| `onlyVault`, `msg.sender == address(pool)`                                      | Contract-only             |
| `require(msg.sender == X)`, `authorized[msg.sender]`, `whitelist[...]`          | Review required (dynamic) |

## Common roles by protocol type

| Protocol    | Common roles                            |
| ----------- | --------------------------------------- |
| DEX         | owner, feeManager, pairCreator          |
| Lending     | admin, guardian, liquidator, oracle     |
| Governance  | proposer, executor, canceller, timelock |
| NFT         | minter, admin, royaltyReceiver          |
| Bridge      | relayer, guardian, validator, operator  |
| Vault/Yield | strategist, keeper, harvester, manager  |

## Gotchas

- Initializers: `initializer` modifier but possibly unrestricted on first call.
- Proxy vs implementation: different access patterns; implementation self-init.
- `upgradeTo` / `upgradeToAndCall`: highest privilege — always call out.
- `multicall(bytes[])`: check what it can batch-reach.
- `permit()`: gasless approval — verify EIP-2612 compliance and replay safety.

## Rationalizations to reject

- "Looks standard" → still classify; standard functions get non-standard access.
- "The modifier name is clear" → verify the implementation.
- "Obviously admin-only" → trace the actual restriction; obvious assumptions miss bypasses.
- "I'll skip callbacks" → callbacks are trust boundaries; always include.
