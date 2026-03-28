# Aztec Gas Model — How Gas is Calculated and Charged

Understanding the gas model is essential for reviewing any FPC or contract that interacts with fee payment.

---

## Fee Juice — Aztec's Native Gas Token

Fee Juice is the native token that pays for transaction fees on Aztec L2. It has two properties that are critical for auditors:

1. **Fee Juice is non-transferable on L2.** There is no mechanism to transfer fee juice between accounts on Aztec. Each account's fee juice balance can only be increased via bridging from L1 and decreased by paying transaction fees. Any contract logic that assumes fee juice can be moved between L2 accounts is incorrect.

2. **Fee Juice is obtained exclusively by bridging from L1 (Ethereum).** Users deposit ETH (or the designated asset) on L1 into the Aztec Fee Juice portal, which credits fee juice to their L2 account. There is no native L2 minting, no faucet, and no alternative acquisition path.

### Audit Implications

- **FPC funding model:** Because fee juice cannot be transferred between accounts, an FPC cannot receive fee juice from users. FPCs must maintain their own fee juice balance (funded via L1 bridging) and sponsor fees on behalf of users. The FPC's business model relies on collecting payment in some other token (e.g., a bridged ERC-20) in exchange for spending its own fee juice. If an FPC's fee juice balance is depleted, it cannot pay fees and all sponsored transactions fail.

- **No fee juice "top-up" from other L2 accounts:** A protocol that assumes one L2 contract can fund another L2 contract's fee juice balance is wrong. The only path is L1 -> bridge -> L2 account.

- **Gas sponsorship patterns:** Any design where users pay for gas indirectly (meta-transactions, account abstraction, fee delegation) must route through an FPC that holds its own bridged fee juice. Check that the FPC has a sustainable refill mechanism via L1 bridging.

- **Balance depletion risk:** Since the only refill path crosses L1->L2 (which has finality delays), an FPC can be temporarily DoS'd by draining its fee juice balance faster than it can be replenished from L1.

---

## GasSettings — The User's Budget

Every Aztec transaction carries a `GasSettings` struct set by the user (or SDK) before submission:

```
GasSettings {
  gas_limits:              Gas { da_gas: u32, l2_gas: u32 },   // total tx budget
  teardown_gas_limits:     Gas { da_gas: u32, l2_gas: u32 },   // sub-limit reserved for teardown
  max_fees_per_gas:        GasFees { fee_per_da_gas, fee_per_l2_gas },
  max_priority_fees_per_gas: GasFees { ... },
}
```

**Critical:** `teardown_gas_limits` is a **sub-limit** of `gas_limits`, NOT additive. The total tx budget is `gas_limits`, and `teardown_gas_limits` carves out a portion of that budget for teardown execution. Source: Aztec team confirmed — "gas limit already covers teardown, teardown limits are a sub limit, not separate from global."

## Gas Metering — What the Protocol Actually Charges

The kernel computes gas used via `meter_gas_used()` (`gas_meter.nr`):

```
gas_used = Gas::tx_overhead()
         + Gas::new(metered_da_gas, metered_l2_gas)
         + teardown_gas
```

Where:
- **tx_overhead** = `FIXED_DA_GAS` (96 = 3 fields x 32 bytes) + `FIXED_L2_GAS` (512). Every tx pays this for emitting tx_start_marker, tx_hash, and tx_fee.
- **metered_da_gas** = DA cost of note hashes, nullifiers, logs, L2→L1 messages, public call requests. Each item costs `DA_GAS_PER_FIELD` (32 gas).
- **metered_l2_gas** = L2 cost of log lengths + `FIXED_AVM_STARTUP_L2_GAS` (20,000) per public call request.
- **teardown_gas** = `teardown_gas_limits` if a teardown callback is registered AND the tx has public components. **Zero** otherwise.

The teardown gas condition is:
```noir
let teardown_gas = if !is_for_public | public_teardown_call_request.is_empty() {
    Gas::empty()     // no teardown callback or private-only tx
} else {
    gas_settings.teardown_gas_limits    // full budget reserved
};
```

## Gas Allocation — How the Budget is Split

When a tx transitions from private to public, the sequencer allocates gas:

```
gasUsedByPrivate = meter_gas_used()       // includes overhead + teardown reservation
gasAllocatedToPublic = gas_limits - gasUsedByPrivate
gasAllocatedToTeardown = teardown_gas_limits   // separate allocation
```

This means `gas_limits` must be large enough to cover `overhead + private_metered + teardown_gas_limits + public_execution`. If it's not, the tx fails in simulation (PXE) before ever reaching the network.

## Transaction Fee Computation

```
effective_fees = min(base_fee + priority_fee, max_fees_per_gas)
transaction_fee = gas_used * effective_fees
```

The fee is computed using `getTotalGasUsed()` which equals `gasUsedByPrivate + gasUsedByPublic`. Since both components are bounded by `gas_limits`, the maximum possible fee is:

```
max possible transaction_fee = gas_limits * max_fees_per_gas
```

NOT `(gas_limits + teardown_gas_limits) * max_fees_per_gas`.

## Simulation as Safety Net

The PXE simulates privately on the user's machine before generating proofs. If gas_limits is too low (e.g., doesn't cover overhead), simulation fails locally — no proof generated, no tx sent, no fees paid. This protects both users and FPCs from impossible gas configurations.

## Common Gas Mistakes in FPCs

1. **Double-counting teardown**: Computing max cost as `(gas_limits + teardown_gas_limits) * max_fees` when teardown is already inside gas_limits. Results in over-deduction (safe but wasteful, problematic if no refund path).
2. **Ignoring overhead**: Computing max cost without accounting for the 96 DA + 512 L2 fixed overhead. Not a vulnerability because overhead is inside gas_limits, but reviewers should understand why.
3. **Unconditional teardown inclusion**: Including teardown costs for payment methods that don't register a teardown callback. Protocol zeros out teardown when no callback exists, so the FPC deduction exceeds the actual charge.
4. **Using max_fees vs effective_fees**: FPCs deduct using `max_fees_per_gas` but the protocol charges `effective_fees` (which is <= max_fees). The difference should be refunded. If there's no refund path, the user overpays by `gas_used * (max_fees - effective_fees)`.
