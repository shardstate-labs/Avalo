# @cec/indexer

Ponder indexer for the Cuotas en Cripto protocol. Listens to `EscrowFactory.EscrowCreated`
and uses Ponder's child-factory pattern to follow every escrow deployed by the factory.
Tracks state transitions and emits a REST API.

## Tables

- `operation` — one row per escrow (state, totals, parties).
- `installment` — one row per paid installment (gross, fee, net).
- `operation_event` — append-only timeline of every state change.

## API

- `GET /health`
- `GET /operations?buyer=0x…&seller=0x…&limit=50`
- `GET /operations/:id` — full operation with installments and events.

## Run

```bash
cp .env.example .env
# set PONDER_RPC_URL_84532, FACTORY_ADDRESS_BASE_SEPOLIA, FACTORY_START_BLOCK_BASE_SEPOLIA
npm install
npm run dev
```

## TODO

- WebSocket subscriptions to push updates to the web app.
- Pagination + indexing on `(buyer, state)`, `(seller, state)`.
- Multi-network (Arbitrum Sepolia, Base mainnet) once deployed.
- Webhook delivery for B2B partners.
