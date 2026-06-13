import { onchainTable, relations } from "@ponder/core";

export const operation = onchainTable("operation", (t) => ({
  id: t.hex().primaryKey(),       // escrow address
  buyer: t.hex().notNull(),
  seller: t.hex().notNull(),
  token: t.hex().notNull(),
  principal: t.bigint().notNull(),
  numInstallments: t.integer().notNull(),
  installmentsPaid: t.integer().notNull().default(0),
  totalPaidGross: t.bigint().notNull().default(0n),
  collateralAmount: t.bigint(),
  scheduleStart: t.bigint(),
  state: t.text().notNull().default("Pending"), // Pending | Active | Completed | Defaulted | Cancelled
  createdBlock: t.bigint().notNull(),
  createdAt: t.bigint().notNull(),
  updatedAt: t.bigint().notNull(),
}));

export const installment = onchainTable("installment", (t) => ({
  id: t.text().primaryKey(),                 // `${operationId}-${index}`
  operationId: t.hex().notNull(),
  index: t.integer().notNull(),
  grossAmount: t.bigint().notNull(),
  feeAmount: t.bigint().notNull(),
  sellerAmount: t.bigint().notNull(),
  paidAt: t.bigint().notNull(),
  txHash: t.hex().notNull(),
}));

export const operationEvent = onchainTable("operation_event", (t) => ({
  id: t.text().primaryKey(),                 // `${txHash}-${logIndex}`
  operationId: t.hex().notNull(),
  kind: t.text().notNull(),                  // Created | Deposited | InstallmentPaid | Completed | Defaulted | Settled | Cancelled
  actor: t.hex(),                            // who triggered (when known)
  blockNumber: t.bigint().notNull(),
  timestamp: t.bigint().notNull(),
  txHash: t.hex().notNull(),
  data: t.json(),                            // payload-specific extras
}));

export const operationRelations = relations(operation, ({ many }) => ({
  installments: many(installment),
  events: many(operationEvent),
}));

export const installmentRelations = relations(installment, ({ one }) => ({
  operation: one(operation, { fields: [installment.operationId], references: [operation.id] }),
}));

export const operationEventRelations = relations(operationEvent, ({ one }) => ({
  operation: one(operation, { fields: [operationEvent.operationId], references: [operation.id] }),
}));
