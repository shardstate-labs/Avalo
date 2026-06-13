import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  applyFeeBps,
  buildSchedule,
  computeInstallmentAmount,
  installmentGrossAt,
  validateSchedule,
} from "./schedule.js";

describe("schedule helpers", () => {
  it("computeInstallmentAmount uses ceiling division", () => {
    assert.equal(computeInstallmentAmount(1000n, 3), 334n);
    assert.equal(computeInstallmentAmount(1000n, 4), 250n);
    assert.equal(computeInstallmentAmount(1001n, 4), 251n);
  });

  it("installmentGrossAt: last installment absorbs rounding", () => {
    assert.equal(installmentGrossAt(1000n, 3, 334n, 0), 334n);
    assert.equal(installmentGrossAt(1000n, 3, 334n, 1), 334n);
    assert.equal(installmentGrossAt(1000n, 3, 334n, 2), 332n);
  });

  it("validateSchedule accepts valid and rejects invalid", () => {
    assert.doesNotThrow(() => validateSchedule(1000n, 3, 334n));
    assert.throws(() => validateSchedule(1000n, 3, 200n), /underfunds/);
    assert.throws(() => validateSchedule(1000n, 3, 500n), /overfunds/); // (3-1)*500=1000 >= 1000
  });

  it("applyFeeBps", () => {
    assert.deepEqual(applyFeeBps(10_000n, 150), { sellerNet: 9_850n, fee: 150n });
    assert.deepEqual(applyFeeBps(10_000n, 0), { sellerNet: 10_000n, fee: 0n });
  });

  it("buildSchedule covers principal exactly", () => {
    const sched = buildSchedule({
      scheduleStart: 1000n,
      installmentPeriod: 60,
      numInstallments: 3,
      principal: 1000n,
      installmentAmount: 334n,
    });
    assert.equal(sched.length, 3);
    assert.equal(sched.reduce((s, x) => s + x.gross, 0n), 1000n);
    assert.equal(sched[0].dueAt, 1060n);
    assert.equal(sched[2].dueAt, 1180n);
  });
});
