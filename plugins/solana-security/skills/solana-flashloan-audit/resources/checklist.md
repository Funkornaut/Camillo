# Flash Loan Audit Checklist

## Pre-Audit
- [ ] Identify all entry points (instructions) in the program
- [ ] Map token account reads and balance-dependent logic
- [ ] List all oracle interactions

## Instruction Introspection
- [ ] Program imports `solana_program::sysvar::instructions`
- [ ] Instructions sysvar is a required account (not optional)
- [ ] Account constraint verifies `address = instructions::ID`
- [ ] All instructions in the transaction are iterated and checked
- [ ] Known lending protocol program IDs are denied
- [ ] Instruction data is validated (not just program_id)
- [ ] CPI wrapper evasion is considered

## Attack Surface Coverage
- [ ] Deposit functions protected
- [ ] Withdrawal functions protected
- [ ] Oracle read functions protected
- [ ] Governance/voting functions protected
- [ ] Liquidation functions protected
- [ ] LP mint/burn functions protected

## Alternative Defenses
- [ ] TWAP oracle in use (reduces manipulation window)
- [ ] Multi-block settlement (prevents single-tx exploitation)
- [ ] Access control limits interaction surface
- [ ] Rate limiting on sensitive operations
