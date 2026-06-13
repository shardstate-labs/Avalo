import { ponder } from "@/generated";
import { eq } from "@ponder/core";
import { operation, installment, operationEvent } from "../../ponder.schema";

ponder.get("/health", (c) => c.text("ok"));

ponder.get("/operations", async (c) => {
  const { db } = c;
  const buyer = c.req.query("buyer") as `0x${string}` | undefined;
  const seller = c.req.query("seller") as `0x${string}` | undefined;
  const limit = Math.min(parseInt(c.req.query("limit") ?? "50", 10), 200);

  let rows;
  if (buyer) {
    rows = await db.select().from(operation).where(eq(operation.buyer, buyer)).limit(limit);
  } else if (seller) {
    rows = await db.select().from(operation).where(eq(operation.seller, seller)).limit(limit);
  } else {
    rows = await db.select().from(operation).limit(limit);
  }
  return c.json(rows);
});

ponder.get("/operations/:id", async (c) => {
  const { db } = c;
  const id = c.req.param("id") as `0x${string}`;
  const [op] = await db.select().from(operation).where(eq(operation.id, id));
  if (!op) return c.json({ error: "not found" }, 404);
  const installments = await db.select().from(installment).where(eq(installment.operationId, id));
  const events = await db.select().from(operationEvent).where(eq(operationEvent.operationId, id));
  return c.json({ ...op, installments, events });
});
