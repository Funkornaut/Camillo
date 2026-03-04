# Noir Reference

Noir language security patterns for auditing Noir smart contracts (Aztec.nr, standalone circuits).

## Key Differences from Solidity

- **Integer arithmetic:** Overflow and underflow revert by default. No silent wrapping. Use `wrapping_add()`, `wrapping_sub()`, `wrapping_mul()` for explicit modular arithmetic.
- **No dynamic arrays in circuits:** Array sizes are fixed at compile time. Loops have fixed bounds.
- **Unconstrained functions:** Execute outside the circuit (no proof generated). Results must be verified by constrained code. Audit target: are unconstrained results fully constrained?
- **Field type:** The native `Field` type is a BN254 scalar (~254 bits). Arithmetic on `Field` wraps modulo the field order. Integer types (`u8`, `u32`, `u64`, `u128`) have range checks.
- **No re-entrancy in private:** Private functions execute client-side in sequence. Re-entrancy is only relevant in public functions (sequencer-executed).

## Audit Patterns

See `references/aztec/vulnerabilities/index.md` for Aztec-specific Noir patterns (NC-01: under-constrained arithmetic).

## Planned Additions
- Standalone Noir circuit vulnerability patterns (non-Aztec)
- Prover/verifier interaction pitfalls
- Witness generation safety
