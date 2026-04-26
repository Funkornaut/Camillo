# ZK / Circom resources

Shared reference for every skill and agent in `circom-security` (and any other zk-aware plugin). Cite from here instead of duplicating link lists across SKILL.md / agent files / per-skill `references/`.

## Canonical write-ups (bug-class precedents)

- **Trail of Bits — "It pays to be Circomspect"** — Tornado Cash MiMC `<--` vs `<==` post-mortem; original Circomspect release announcement. https://blog.trailofbits.com/2022/09/15/it-pays-to-be-circomspect/
- **Trail of Bits — "Circomspect has more passes!"** — BN254-specific, `LessThan`, division detectors; Dark Forest example. https://blog.trailofbits.com/2023/03/21/circomspect-static-analyzer-circom-more-passes/
- **Veridise — "Circom Pairing: a million-dollar ZK bug caught early"** — `Num2Bits` strict-binary / range-check failure in circom-pairing. https://medium.com/veridise/circom-pairing-a-million-dollar-zk-bug-caught-early-c5624b278f25
- **Veridise — Unirep audit (Unconstrained Public Signals)**. https://developer.unirep.io/assets/files/VAR_Unirep-fd2248829d28ad53c4c2a01ef87d9015.pdf

## Bug catalogs / vulnerability databases

- **0xPARC ZK Bug Tracker** — community-maintained catalog of ZK bug classes, including "unconstrained signals," range-check omissions, aliased signals, trusted-setup misuses. https://github.com/0xPARC/zk-bug-tracker

## Tooling

- **Circomspect** — Trail of Bits' Rust static analyzer for Circom (14 analysis passes, SARIF output). https://github.com/trailofbits/circomspect
- **Circomspect — analysis passes documentation** — full list of detectors with examples. https://github.com/trailofbits/circomspect/blob/main/doc/analysis_passes.md
- **iden3 / circom compiler** — upstream parser; Circomspect lifts its AST. https://github.com/iden3/circom
- **snarkjs** — proof generation, verification, vkey / r1cs / sym artifact tooling. https://github.com/iden3/snarkjs
- **circomlib** — standard template library (Poseidon, Pedersen, Num2Bits, LessThan, etc.). Many Circomspect findings reference these templates by name. https://github.com/iden3/circomlib

## Reference circuits worth reading

- **Semaphore** — `signal dummySquare <== message * message` is the canonical self-bind anchor pattern; useful precedent when defending fix recommendations. https://github.com/semaphore-protocol/semaphore/blob/main/packages/circuits/src/semaphore.circom
- **Tornado Cash withdraw circuit** — historical reference; the post-fix version shows the binding constraints for `recipient`, `relayer`, `fee`, `refund` (the "binding signals" pattern). https://github.com/tornadocash/tornado-core/blob/master/circuits/withdraw.circom

## Learning materials

- **RareSkills ZK Book** — comprehensive zk-SNARK / Groth16 / circom reference: R1CS construction, trusted setup, pairing math, and circom soundness pitfalls. https://rareskills.io/zk-book
- **0xParti — Minimizing Trust** — technical guide covering ZK proof architectures from polynomial commitments through Groth16, PLONK, and STARKs. https://github.com/0xParti/MinimizingTrust
- **Groth16 (Groth, EUROCRYPT 2016)** — original paper. "On the Size of Pairing-Based Non-interactive Arguments." https://eprint.iacr.org/2016/260
- **0xPARC ZK Learning** — common circom mistakes, learning paths. https://learn.0xparc.org/

## Cross-framework references (when a finding has analogues outside circom)

- **halo2 book** — instance columns / advice columns / permutation arguments. https://zcash.github.io/halo2/
- **plonky2** — public-input registration patterns. https://github.com/0xPolygonZero/plonky2
- **gnark** — `frontend.Variable` with `gnark:",public"` tags; constraint-or-bug rule applies. https://github.com/Consensys/gnark
- **Noir** — `pub` witnesses; ACIR-level constraint check. https://noir-lang.org/

## How to cite from a skill / agent

Reference inline as:

```markdown
See `{plugin}/references/zk-resources.md` → "Canonical write-ups" for the Tornado Cash precedent.
```

Or, when surfacing a single resource in a finding writeup, copy the link directly (do not require the reader to open this file).
