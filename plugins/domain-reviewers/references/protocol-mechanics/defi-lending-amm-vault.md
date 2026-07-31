# DeFi Mechanics — Reference (AMM / Lending / Vault / Yield)

Reach for this when the target is a DeFi protocol built on pricing, collateral, shares, or liquidity. It maps the
recurring failure shapes of these mechanisms. Use the sections that match what the code actually does; reason about the
protocol's economic promise and find where a sequence of transactions breaks it.

## Token economics

- Mint/burn: can supply be inflated unexpectedly?
- Fee-on-transfer and rebasing tokens: are balance assumptions safe?
- Decimals: are calculations correct across mixed-decimal tokens?
- ERC-4626 first-depositor / inflation attack.

## Oracle security

- Which oracle (Chainlink / Uniswap TWAP / custom)? Staleness check on Chainlink?
- Can TWAP be moved with a large trade? Is the window long enough?
- Fallback oracle; oracle decimals; L2 sequencer-uptime check.

## Flash-loan vectors

- Any function exploitable with borrowed capital?
- Share price / exchange rate manipulable within one tx?
- Donation attack on vault share math.
- Governance capture with flash-borrowed voting power.

## Liquidity & AMM logic

- Slippage / min-output checks; sandwich exposure.
- LP-token pricing accuracy; reserve-ratio manipulation.
- Constant-product / curve invariant preserved across every path (including fees, skim, sync).

## Lending logic

- Collateralization-ratio correctness; liquidation threshold and incentive math.
- Bad-debt scenarios; interest-rate model edges; borrow/supply cap enforcement.

## Cross-protocol composability

- Reentrancy callbacks from integrated protocols handled?
- Safe when used as collateral elsewhere?
- Unstated assumptions about external-protocol behavior.

## Cross-references

- Oracle/flash-loan mechanics in depth → `../../../../evm-security/references/vuln-library/oracle-flashloan/`
- Precision/rounding/share-inflation → `../../../../evm-security/references/vuln-library/input-arithmetic/`
- Weird ERC20 handling → `../../../../evm-security/references/vuln-library/external-calls/weird-erc20.md`
- Pricing/accounting invariants → `invariant-analysis` inference method
