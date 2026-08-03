# References

Resources for `solana-safe-builder-audit`.

---

## Primary Source

- **Safe Solana Builder** — https://github.com/Frankcastleauditor/safe-solana-builder/tree/main
  Multi-file Claude Code skill by Frank Castle (@0xcastle_chain) enforcing security-first Solana program scaffolding across Anchor, Native Rust, and Pinocchio frameworks.

- **Author**: [@0xcastle_chain](https://x.com/0xcastle_chain) — Frank Castle, Solana security researcher
- **Public audits**: https://github.com/Frankcastleauditor/public-audits

---

## Framework Documentation

- **Anchor Framework** — https://www.anchor-lang.com/
  Macro-driven Solana framework with automatic discriminators and typed account wrappers.

- **Pinocchio (Anza)** — https://github.com/anza-xyz/pinocchio
  Zero-dependency, zero-copy framework. 88-95% CU reduction vs. Anchor. Unaudited — treat all Pinocchio programs as requiring heightened manual review.

- **Solana Program Library (Native)** — https://docs.solana.com/developing/on-chain-programs/developing-rust
  Reference for native Rust program development without frameworks.

---

## Token Standards

- **SPL Token-2022 Extensions** — https://spl.solana.com/token-2022
  Extended token standard. Programs using legacy `token::transfer` will fail silently with Token-2022 mints. Always use `transfer_checked` + `token_interface`.

---

## NFT / Metaplex

- **Metaplex Token Metadata Program** — https://developers.metaplex.com/token-metadata
  Reference for Metaplex CPI calls. Program ID must be verified via `require_keys_eq!` before any invoke.

---

## Security Vulnerability Classes (for cross-reference)

| Vulnerability | Checklist Section | Pattern Reference |
|---------------|-------------------|-------------------|
| Missing signer check | Shared Base — Account Validation | — |
| Missing owner check | Shared Base — Account Validation | — |
| PDA collision / user-supplied bump | Shared Base — PDA Safety | patterns.md §1 |
| Reinitialization attack | Shared Base — Account Validation | patterns.md §5 |
| Stale post-CPI state | Shared Base — CPI Hygiene | patterns.md §2 |
| Account revival on close | Shared Base — Account Lifecycle | patterns.md §7 |
| Arithmetic overflow | Shared Base — Arithmetic | — |
| Arbitrary CPI | Shared Base — CPI Hygiene | — |
| Token-2022 incompatibility | Shared Base — Token Handling | patterns.md §10 |
| Metaplex program ID spoofing | NFT / Metaplex CPI | patterns.md §6 |
| Unexpected SOL drain | SOL Balance Guard | patterns.md §4 |
| Missing discriminator (native) | Native Rust-Specific | patterns.md §8 |
| Alignment / padding (Pinocchio) | Pinocchio-Specific | patterns.md §9 |
