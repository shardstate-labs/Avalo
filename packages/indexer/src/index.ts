import { ponder } from "@/generated";
import { operation, installment, operationEvent } from "../ponder.schema";

ponder.on("EscrowFactory:EscrowCreated", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.args.escrow as `0x${string}`;
  await db.insert(operation).values({
    id: escrow,
    buyer: event.args.buyer as `0x${string}`,
    seller: event.args.seller as `0x${string}`,
    token: event.args.token as `0x${string}`,
    principal: event.args.principal,
    numInstallments: Number(event.args.numInstallments),
    state: "Pending",
    createdBlock: event.block.number,
    createdAt: event.block.timestamp,
    updatedAt: event.block.timestamp,
  });

  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "Created",
    actor: event.transaction.from,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { principal: event.args.principal.toString(), numInstallments: Number(event.args.numInstallments) },
  });
});

ponder.on("InstallmentEscrow:SellerAccepted", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "SellerAccepted",
    actor: event.args.seller as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: {},
  });
});

ponder.on("InstallmentEscrow:Deposited", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db
    .update(operation, { id: escrow })
    .set({
      state: "AwaitingDelivery",
      collateralAmount: event.args.collateralAmount,
      updatedAt: event.block.timestamp,
    });

  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "Deposited",
    actor: event.args.buyer as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: {
      collateralAmount: event.args.collateralAmount.toString(),
      deliveryDeadline: event.args.deliveryDeadline.toString(),
    },
  });
});

ponder.on("InstallmentEscrow:DeliveryConfirmed", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({
    state: "Active",
    scheduleStart: event.args.scheduleStart,
    updatedAt: event.block.timestamp,
  });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "DeliveryConfirmed",
    actor: event.args.buyer as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { scheduleStart: event.args.scheduleStart.toString() },
  });
});

ponder.on("InstallmentEscrow:DeliveryExtended", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "DeliveryExtended",
    actor: event.transaction.from,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { newDeadline: event.args.newDeadline.toString() },
  });
});

ponder.on("InstallmentEscrow:DeliveryCancelled", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({ state: "Cancelled", updatedAt: event.block.timestamp });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "DeliveryCancelled",
    actor: event.args.by as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { refunded: event.args.refunded.toString() },
  });
});

ponder.on("InstallmentEscrow:DisputeOpened", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({ state: "Disputed", updatedAt: event.block.timestamp });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "DisputeOpened",
    actor: event.args.seller as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { proofHash: event.args.proofHash },
  });
});

ponder.on("InstallmentEscrow:DisputeResolved", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({
    state: event.args.sellerWon ? "Settled" : "Cancelled",
    updatedAt: event.block.timestamp,
  });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "DisputeResolved",
    actor: event.args.arbiter as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: {
      sellerWon: event.args.sellerWon,
      sellerPayout: event.args.sellerPayout.toString(),
      buyerRefund: event.args.buyerRefund.toString(),
    },
  });
});

ponder.on("InstallmentEscrow:InstallmentPaid", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  const idx = Number(event.args.index);
  await db.insert(installment).values({
    id: `${escrow}-${idx}`,
    operationId: escrow,
    index: idx,
    grossAmount: event.args.grossAmount,
    feeAmount: event.args.feeAmount,
    sellerAmount: event.args.sellerAmount,
    paidAt: event.block.timestamp,
    txHash: event.transaction.hash,
  });

  // Increment counters
  const op = await db.find(operation, { id: escrow });
  if (op) {
    await db.update(operation, { id: escrow }).set({
      installmentsPaid: op.installmentsPaid + 1,
      totalPaidGross: op.totalPaidGross + event.args.grossAmount,
      updatedAt: event.block.timestamp,
    });
  }

  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "InstallmentPaid",
    actor: event.transaction.from,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: {
      index: idx,
      grossAmount: event.args.grossAmount.toString(),
      feeAmount: event.args.feeAmount.toString(),
      sellerAmount: event.args.sellerAmount.toString(),
    },
  });
});

ponder.on("InstallmentEscrow:Completed", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({ state: "Completed", updatedAt: event.block.timestamp });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "Completed",
    actor: event.args.buyer as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { collateralReturned: event.args.collateralReturned.toString() },
  });
});

ponder.on("InstallmentEscrow:Defaulted", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({ state: "Defaulted", updatedAt: event.block.timestamp });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "Defaulted",
    actor: event.args.by as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: { atInstallmentIndex: Number(event.args.atInstallmentIndex) },
  });
});

ponder.on("InstallmentEscrow:Settled", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({ state: "Settled", updatedAt: event.block.timestamp });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "Settled",
    actor: event.transaction.from,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: {
      sellerPayout: event.args.sellerPayout.toString(),
      buyerRefund: event.args.buyerRefund.toString(),
    },
  });
});

ponder.on("InstallmentEscrow:Cancelled", async ({ event, context }) => {
  const { db } = context;
  const escrow = event.log.address as `0x${string}`;
  await db.update(operation, { id: escrow }).set({ state: "Cancelled", updatedAt: event.block.timestamp });
  await db.insert(operationEvent).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    operationId: escrow,
    kind: "Cancelled",
    actor: event.args.by as `0x${string}`,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    txHash: event.transaction.hash,
    data: {},
  });
});
