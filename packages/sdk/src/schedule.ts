/**
 * Schedule helpers — keep arithmetic identical to the on-chain logic so the SDK can
 * preview/validate operations off-chain before submitting.
 */

/**
 * Compute the installment amount given principal and number of installments using ceiling
 * division so that the sum of all installments >= principal (the last installment absorbs
 * any rounding shortfall).
 *
 * Mirrors the on-chain invariant:
 *   (numInstallments - 1) * installmentAmount < principal <= numInstallments * installmentAmount
 */
export function computeInstallmentAmount(principal: bigint, numInstallments: number): bigint {
  if (principal <= 0n) throw new Error("principal must be > 0");
  if (numInstallments <= 0) throw new Error("numInstallments must be > 0");
  const n = BigInt(numInstallments);
  return (principal + n - 1n) / n; // ceil
}

/**
 * Return the gross amount for installment at index `idx` (0-based). The last installment
 * is `principal - sum(previous)` to absorb rounding.
 */
export function installmentGrossAt(
  principal: bigint,
  numInstallments: number,
  installmentAmount: bigint,
  idx: number
): bigint {
  if (idx < 0 || idx >= numInstallments) throw new Error("idx out of range");
  if (idx + 1 === numInstallments) {
    return principal - installmentAmount * BigInt(numInstallments - 1);
  }
  return installmentAmount;
}

/** Apply platform fee bps; returns [sellerNet, fee]. */
export function applyFeeBps(gross: bigint, feeBps: number): { sellerNet: bigint; fee: bigint } {
  if (feeBps < 0 || feeBps > 10000) throw new Error("feeBps out of range");
  const fee = (gross * BigInt(feeBps)) / 10000n;
  return { sellerNet: gross - fee, fee };
}

/** Validate that a (principal, n, installmentAmount) triple satisfies on-chain invariants. */
export function validateSchedule(principal: bigint, numInstallments: number, installmentAmount: bigint): void {
  if (principal <= 0n) throw new Error("principal must be > 0");
  if (numInstallments <= 0) throw new Error("numInstallments must be > 0");
  if (installmentAmount <= 0n) throw new Error("installmentAmount must be > 0");
  const n = BigInt(numInstallments);
  const total = n * installmentAmount;
  if (total < principal) throw new Error("schedule underfunds principal");
  if ((n - 1n) * installmentAmount >= principal) throw new Error("schedule overfunds principal");
}

/** Compute the full installment schedule (due times relative to schedule start). */
export function buildSchedule(opts: {
  scheduleStart: bigint;
  installmentPeriod: number;
  numInstallments: number;
  principal: bigint;
  installmentAmount: bigint;
}): Array<{ index: number; dueAt: bigint; gross: bigint }> {
  const out: Array<{ index: number; dueAt: bigint; gross: bigint }> = [];
  for (let i = 0; i < opts.numInstallments; i++) {
    out.push({
      index: i,
      dueAt: opts.scheduleStart + BigInt(opts.installmentPeriod) * BigInt(i + 1),
      gross: installmentGrossAt(opts.principal, opts.numInstallments, opts.installmentAmount, i),
    });
  }
  return out;
}
