# Flash Loan References

## Incidents

- **Mango Markets** (Oct 2022): $100M+ exploit. Attacker manipulated Mango's oracle price using flash-loan-like token position manipulation within a single transaction sequence.
- **Solend**: Proactively implemented instruction introspection after identifying flash loan risks in liquidation logic.

## Documentation

- Solana Instructions Sysvar: `solana_program::sysvar::instructions`
- Anchor account constraints: `#[account(address = instructions::ID)]`

## Educational

- Neodyme Solana Security Workshop — covers composability attacks and flash loan patterns
- Sealevel Attacks Repository — reference implementations of common Solana attack vectors
- Coral (Anchor) Security Pitfalls — framework-specific security considerations

## Related Knowledge Entries

- (future) CPI guard patterns
- (future) Solana account ownership validation
- (future) TWAP oracle implementation patterns
