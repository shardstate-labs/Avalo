# @cec/web

Minimal Next.js (App Router) front for the Cuotas en Cripto protocol. Wagmi v2 + viem + @cec/sdk.

## Pages

- `/` — landing.
- `/create` — form to create an operation via factory.
- `/operations` — list every operation deployed by the factory.
- `/operations/[address]` — detail + actions (deposit / pay / trigger default / settle / cancel),
  shown based on the connected wallet's role.

## Run

```bash
cd packages/sdk && npm install && npm run build
cd ../web && cp .env.example .env.local
# set NEXT_PUBLIC_FACTORY_ADDRESS to your deployed factory
npm install
npm run dev
```

## TODO

- WalletConnect / Privy support.
- Pull operation list from the indexer instead of contract calls.
- Token allowance UX (prompt approve before deposit / pay).
- Human units (decimals-aware inputs / displays).
- Form validation against on-chain invariants before submit.
