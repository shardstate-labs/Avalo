# Avalo — Tu cripto te avala

P2P crypto-collateralized installments. Smart contract escrow lets a buyer lock crypto collateral ("aval") and pay a seller in installments — no credit card, no marketplace, no fiat intermediary.

> Status: pre-MVP. Real-installments escrow + factory + tests, TypeScript SDK, Ponder indexer, and a branded Next.js app (mock mode) are in place. Upfront-loan mode and affinity scoring are next.
>
> Working name history: "Cuotas en cripto" → "Holdar" → **Avalo** (from Spanish *aval*: a guarantee backed by an asset — which is literally what the protocol does). Internal package scope `@cec/*` kept to avoid churn.

## Why

P2P sales of physical goods (used laptop, car, instrument) between non-merchants don't support credit. Marketplaces (Mercado Libre et al.) charge 15-40% interest on installments. Crypto holders without fiat liquidity can't finance a purchase without selling assets (a taxable event and a loss of exposure).

This protocol lets a buyer lock crypto as collateral, pay the seller installment-by-installment in a stablecoin, keep upside on the locked asset (future: staked), and recover the collateral on full repayment. On default, the seller is paid out from the collateral up to the remaining principal; the buyer keeps the surplus.

See the [whitepaper](packages/web/src/app/whitepaper/page.tsx) (live at `/whitepaper` in the app) for the full architecture and economics.

## Repo layout

```
packages/
  contracts/      Hardhat + Solidity 0.8.27 (InstallmentEscrow + EscrowFactory + LiquidityPool + tests)
  sdk/            TypeScript SDK over the factory/escrow, built on viem
  indexer/        Ponder indexer (child-factory pattern) + REST API (Hono)
  web/            Next.js App Router + wagmi + Tailwind; landing, create/list/detail, docs, whitepaper
.github/
  workflows/ci.yml   contracts + sdk on every push and PR
```

## Quickstart

```bash
cd packages/contracts
npm install
npx hardhat compile
npx hardhat test
```

## Architecture (MVP scope)

- **Mode:** real installments only. Collateral token == payment token (USDC). No DeFi loan, no oracle.
- **Roles:** buyer (deposits collateral, pays installments), seller (receives net), platform (receives fee bps).
- **States:** Pending → Active → (Completed | Defaulted → Settled), plus Cancelled if never activated. Settled is a distinct terminal state (not a Completed sentinel), so indexers and UIs can tell a successful purchase from a liquidated default.
- **Fee:** flat bps per installment, configurable per operation; factory provides defaults.
- **Default:** anyone can call `triggerDefault()` after a missed installment + grace; then `settle()` distributes collateral (seller gets remaining principal, buyer gets surplus, platform gets fee on the seller's chunk).

### Invariants checked in `initialize`
- `collateral >= principal`
- `(n - 1) * installmentAmount < principal <= n * installmentAmount` (last installment absorbs rounding)
- `feeBps <= 1000` (10% hard cap)
- Distinct non-zero buyer / seller / token addresses
- `activationDeadline > now`

### Out of scope for MVP
- Upfront-loan mode (Liquity / Aave integration)
- Affinity / reputation scoring
- Multi-asset collateral with oracle pricing
- Physical-delivery dispute arbitration
- Fiat on/off ramp
- Yield generation on locked collateral

## Roadmap

- [x] Real-installments escrow + factory + tests (17 passing)
- [x] Deploy script + Base Sepolia / Base / Arbitrum Sepolia configs
- [x] TypeScript SDK (`@cec/sdk`) + schedule helpers (5 unit tests)
- [x] Web app skeleton (Next.js + wagmi + Tailwind)
- [x] Indexer skeleton (Ponder, child-factory pattern) + Hono REST API
- [x] CI (GitHub Actions): contracts + SDK
- [ ] Actually deploy to Base Sepolia + fill addresses in indexer/web envs
- [ ] Indexer-backed list (replace contract-call list in web)
- [ ] Token approval UX (auto-approve before deposit / pay)
- [ ] B2B REST API + webhooks
- [ ] Upfront-loan adapter (Liquity v2 or Aave)
- [ ] Affinity registry
- [ ] Multi-collateral + Chainlink oracle
- [ ] Foundry fuzz tests for schedule arithmetic
- [ ] External audit

## License

MIT.
