# @cec/contracts

Solidity contracts for the P2P crypto-collateralized installments protocol.

## Contracts

### `InstallmentEscrow.sol`

Per-operation escrow. Deployed once as the implementation; each operation gets a minimal-proxy clone via `EscrowFactory`.

**Flow (real-installments mode):**

1. `EscrowFactory.createEscrow(terms)` — clones + initializes.
2. `buyer.deposit()` — transfers `collateralAmount` of the token in. State → Active. Schedule starts at `block.timestamp`.
3. `payInstallment()` repeated — anyone can call, but funds come from `msg.sender`. Routes `(1 - feeBps) * grossAmount` to seller and `feeBps * grossAmount` to platform.
4. After the last installment: state → Completed; full collateral returns to buyer.
5. If an installment is past due + `gracePeriod`: anyone calls `triggerDefault()`. Then `settle()` pays seller the remaining principal **plus `defaultPenaltyBps` on that remainder** (both capped at the collateral, minus platform fee), refunds buyer the surplus, and moves the escrow to the terminal `Settled` state. The penalty goes to the seller — never the platform — so the platform has no incentive for buyers to default. The buyer can never lose more than the locked collateral. `isOverdue()` exposes the default condition as a view for UIs/keepers.

`Terms.itemHash` (bytes32) optionally commits to off-chain item metadata (e.g. keccak256 of "title\ndescription") so both parties can later prove what the operation was about without storing strings on-chain.
6. If buyer never deposits: `cancel()` is callable by buyer/seller anytime, or by anyone after `activationDeadline`.

**Key invariants:**

- `collateral >= principal` (initialization check).
- `(n - 1) * installmentAmount < principal <= n * installmentAmount` — last installment is computed as `principal - sum(previous)`, so any rounding is absorbed there.
- `feeBps <= 1000` (10%).
- Contract holds at most `collateralAmount` of the token at any time. Installment payments flow directly from `msg.sender` to seller/platform.

**Events:** `Initialized`, `Deposited`, `InstallmentPaid`, `Completed`, `Defaulted`, `Settled`, `Cancelled`.

### `EscrowFactory.sol`

Clones `InstallmentEscrow` per operation (EIP-1167). Owner sets `defaultFeeRecipient` and `defaultFeeBps`. If a caller passes `platformFeeRecipient == address(0)` in the terms, both default fee fields apply. Passing a non-zero recipient with `bps = 0` is the way to express a zero-fee operation explicitly (e.g. for promotional / B2B partners that absorb fees).

Registers every created escrow in `escrows[]` and `isEscrow[addr]`.

### `mocks/MockERC20.sol`

Plain ERC20 with public `mint`. Test-only.

## Run

```bash
npm install
npx hardhat compile
npx hardhat test
npx hardhat coverage   # requires solidity-coverage; not configured yet
```

## TODO (contract v4)

- **Exempt the penalty from the platform fee in `_liquidate`**: today the 1.5% merchant fee is
  taken over `remaining + penalty`, so Avalo skims 1.5% of the penalty (≈0.15% of remaining) in
  direct-mode defaults — a hair against the "we never profit from defaults" rule. Fee should
  apply to `remaining` only.
- Consider routing a share of the penalty to an insurance/guarantee fund (F3) instead of 100%
  to the seller.

## TODO

- Deploy script (`scripts/deploy.ts`) and Base Sepolia config.
- Solidity-coverage + threshold in CI.
- `upgradeImplementation` migration safety (currently no storage versioning; new operations get the new impl, existing clones are pinned).
- Fuzz tests (Foundry) for schedule arithmetic.
- Gas snapshots.
