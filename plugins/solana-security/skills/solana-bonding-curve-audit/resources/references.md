# Bonding Curve Audit — References

---

## Primary Sources

- **Bonding Curve Mathematics: From Theory to Pump Fun (The Accelarated Curve)**
  https://accelaratedcurve.substack.com/p/bonding-curve-mathematics-from-theory
  Explains CPAMM foundations, virtual liquidity rationale, and curve shape parameters.

- **Mini Pump reference implementation (0xnirlin)**
  https://github.com/0xnirlin/mini_pump
  Clean open-source Pump.fun-style launchpad in Anchor. Primary reference for secure patterns.

- **Mini Pump — Buy/Sell trade logic**
  https://github.com/0xnirlin/mini_pump/blob/main/programs/mini_pump/src/instructions/trade_coin.rs
  Direct link to the buy/sell instruction handlers showing correct CPAMM arithmetic.

- **Bonding Curve Visualizer**
  https://bonding-cuve-visualizer.vercel.app/
  Interactive tool for visualizing how virtual liquidity ratios affect curve shape.

---

## Background: Constant Product AMM

The invariant `x * y = k` is the foundation of Uniswap v2 and all CPAMM-based bonding curves.

- Uniswap v2 whitepaper: https://uniswap.org/whitepaper.pdf
- Pump.fun: https://pump.fun (live reference for behavior)

---

## Related Camillo Knowledge Entries

- `knowledge/solana/bonding-curve-mathematics.md` — source knowledge entry for this skill

---

## Known Exploits / Public Vulnerabilities

- **Pump.fun exploit (May 2024)**: A reentrancy attack via a malicious token's transfer hook was used to drain ~$2M. The fix enforced strict CEI ordering. This underscores the importance of Pattern 4 (state updates before external calls) above.

---

## DEX Target Reference

When analyzing migration targets, consult:

- **Raydium CPMM**: Pool creation is gated — only one pool per token pair. Pre-creation DoS is a known attack class.
- **Orca Whirlpools**: Pools are identified by a (tokenA, tokenB, tickSpacing) tuple. Multiple pools per pair are possible at different tick spacings — migration must target a specific tickSpacing.
- **Meteora DLMM**: Similar uniqueness constraints apply.
