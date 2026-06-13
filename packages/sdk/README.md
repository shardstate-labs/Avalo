# @cec/sdk

TypeScript SDK for the Cuotas en Cripto installment escrow contracts. Wraps the factory and
per-operation escrow with viem `PublicClient` / `WalletClient`.

## Install

```bash
npm install @cec/sdk viem
```

## Use

```ts
import { createPublicClient, createWalletClient, http, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { CecClient } from "@cec/sdk";

const publicClient = createPublicClient({ chain: baseSepolia, transport: http() });
const walletClient = createWalletClient({
  chain: baseSepolia,
  transport: http(),
  account: privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`),
});

const cec = new CecClient({
  publicClient,
  walletClient,
  factory: "0xYourFactoryAddress",
});

// Buyer creates an operation
const usdc = "0x..." as `0x${string}`;
const principal = parseUnits("1000", 6);

const { escrow } = await cec.createOperation({
  buyer: walletClient.account.address,
  seller: "0xSeller...",
  token: usdc,
  collateralAmount: principal,
  principal,
  numInstallments: 4,
  installmentPeriod: 30 * 24 * 3600,
  gracePeriod: 2 * 24 * 3600,
  activationDeadlineOffset: 7 * 24 * 3600,
});

// Buyer approves and deposits collateral
await cec.approveToken(usdc, escrow, principal);
await cec.deposit(escrow);

// Pay an installment (buyer must approve the installment amount first)
const snap = await cec.snapshot(escrow);
const idx = snap.installmentsPaid;
// ... approve next installment gross then:
await cec.payInstallment(escrow);
```

## API

- `new CecClient({ publicClient, walletClient?, factory })`
- `getDefaults()`, `listEscrows()`
- `createOperation(input)` → `{ txHash, escrow }`
- `snapshot(escrow)` → state + terms + counters
- `deposit(escrow)`, `payInstallment(escrow)`, `triggerDefault(escrow)`, `settle(escrow)`, `cancel(escrow)`
- `approveToken(token, spender, amount)`, `allowance(token, owner, spender)`, `balanceOf(token, owner)`

Schedule helpers (pure functions) exported separately:
`computeInstallmentAmount`, `installmentGrossAt`, `applyFeeBps`, `validateSchedule`, `buildSchedule`.

## Test

```bash
npm test
```
