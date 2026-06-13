import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const ZERO = ethers.ZeroAddress;

// State enum mirror
const S = {
  Pending: 0,
  AwaitingDelivery: 1,
  Active: 2,
  Completed: 3,
  Defaulted: 4,
  Cancelled: 5,
  Settled: 6,
  Disputed: 7,
} as const;

async function deployFixture() {
  const [deployer, buyer, seller, platform, arbiter, other] = await ethers.getSigners();

  const Token = await ethers.getContractFactory("MockERC20");
  const token = await Token.deploy("USDC", "USDC", 6);

  const Impl = await ethers.getContractFactory("InstallmentEscrow");
  const impl = await Impl.deploy();

  const Factory = await ethers.getContractFactory("EscrowFactory");
  const factory = await Factory.deploy(await impl.getAddress(), platform.address, 150); // 1.5% default
  await factory.setDefaultArbiter(arbiter.address);

  return { deployer, buyer, seller, platform, arbiter, other, token, impl, factory };
}

type Signers = Awaited<ReturnType<typeof deployFixture>>;

function termsFor(
  s: Signers,
  overrides: Partial<{
    principal: bigint;
    collateral: bigint;
    installmentAmount: bigint;
    numInstallments: number;
    installmentPeriod: number;
    gracePeriod: number;
    feeBps: number;
    feeRecipient: string;
    penaltyBps: number;
    itemHash: string;
    deliveryWindow: number;
    arbiter: string;
    payoutMode: number;
    pool: string;
    upfrontDiscountBps: number;
  }> = {}
) {
  const principal = overrides.principal ?? 1_000_000_000n; // 1000 USDC (6 dec)
  const numInstallments = overrides.numInstallments ?? 4;
  const baseInstallment =
    overrides.installmentAmount ??
    (principal + BigInt(numInstallments) - 1n) / BigInt(numInstallments); // ceil-div
  const explicitFeeRecipient =
    overrides.feeRecipient ?? (overrides.feeBps !== undefined ? s.platform.address : ZERO);
  return {
    buyer: s.buyer.address,
    seller: s.seller.address,
    token: "", // filled in deployment helper
    platformFeeRecipient: explicitFeeRecipient,
    collateralAmount: overrides.collateral ?? principal,
    principal,
    installmentAmount: baseInstallment,
    numInstallments,
    installmentPeriod: overrides.installmentPeriod ?? 30 * 24 * 3600,
    gracePeriod: overrides.gracePeriod ?? 2 * 24 * 3600,
    activationDeadline: 0, // filled later
    platformFeeBps: overrides.feeBps ?? 0,
    defaultPenaltyBps: overrides.penaltyBps ?? 0,
    itemHash: overrides.itemHash ?? ethers.ZeroHash,
    deliveryWindow: overrides.deliveryWindow ?? 7 * 24 * 3600,
    arbiter: overrides.arbiter ?? ZERO, // zero → factory default
    payoutMode: overrides.payoutMode ?? 0,
    pool: overrides.pool ?? ZERO,
    upfrontDiscountBps: overrides.upfrontDiscountBps ?? 0,
  };
}

/** Creates the escrow. `creator` defaults to the seller (implicit seller consent). */
async function createEscrow(s: Signers, overrides = {}, creator?: HardhatEthersSigner) {
  const t = termsFor(s, overrides);
  t.token = await s.token.getAddress();
  t.activationDeadline = (await time.latest()) + 7 * 24 * 3600;
  const signer = creator ?? s.seller;
  const tx = await s.factory.connect(signer).createEscrow(t);
  const receipt = await tx.wait();
  const ev = receipt!.logs
    .map((l) => {
      try {
        return s.factory.interface.parseLog(l as any);
      } catch {
        return null;
      }
    })
    .find((l) => l?.name === "EscrowCreated");
  const escrowAddr = ev!.args[0] as string;
  const escrow = await ethers.getContractAt("InstallmentEscrow", escrowAddr);
  return { escrow, terms: t };
}

async function fund(token: any, who: HardhatEthersSigner, amount: bigint) {
  await token.mint(who.address, amount);
}

/** deposit + confirmReceived → Active */
async function activate(s: Signers, escrow: any, terms: any, extraFunding = 0n) {
  await fund(s.token, s.buyer, terms.collateralAmount + extraFunding);
  await s.token
    .connect(s.buyer)
    .approve(await escrow.getAddress(), terms.collateralAmount + extraFunding);
  await escrow.connect(s.buyer).deposit();
  await escrow.connect(s.buyer).confirmReceived();
}

describe("InstallmentEscrow", () => {
  describe("initialize via factory", () => {
    it("rejects principal == 0", async () => {
      const s = await deployFixture();
      await expect(createEscrow(s, { principal: 0n })).to.be.reverted;
    });

    it("rejects collateral < principal", async () => {
      const s = await deployFixture();
      await expect(createEscrow(s, { collateral: 999n, principal: 1000n })).to.be.reverted;
    });

    it("rejects schedule that underfunds principal", async () => {
      const s = await deployFixture();
      await expect(
        createEscrow(s, { principal: 1000n, numInstallments: 4, installmentAmount: 200n })
      ).to.be.reverted;
    });

    it("rejects schedule that overfunds principal", async () => {
      const s = await deployFixture();
      await expect(
        createEscrow(s, { principal: 1000n, numInstallments: 4, installmentAmount: 400n })
      ).to.be.reverted;
    });

    it("rejects zero delivery window", async () => {
      const s = await deployFixture();
      await expect(createEscrow(s, { deliveryWindow: 0 })).to.be.reverted;
    });

    it("accepts a valid schedule and uses factory defaults for fee + arbiter", async () => {
      const s = await deployFixture();
      const { escrow } = await createEscrow(s);
      const t = await escrow.terms();
      expect(t.platformFeeBps).to.eq(150);
      expect(t.platformFeeRecipient).to.eq(s.platform.address);
      expect(t.arbiter).to.eq(s.arbiter.address);
    });
  });

  describe("dual consent", () => {
    it("seller-created op carries implicit seller consent", async () => {
      const s = await deployFixture();
      const { escrow } = await createEscrow(s); // creator = seller
      expect(await escrow.sellerAccepted()).to.eq(true);
    });

    it("buyer-created op requires seller accept() before deposit", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s, {}, s.buyer); // creator = buyer
      expect(await escrow.sellerAccepted()).to.eq(false);

      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await expect(escrow.connect(s.buyer).deposit()).to.be.reverted; // SellerNotAccepted

      await expect(escrow.connect(s.other).accept()).to.be.reverted; // NotSeller
      await expect(escrow.connect(s.seller).accept()).to.emit(escrow, "SellerAccepted");
      await expect(escrow.connect(s.buyer).deposit()).to.emit(escrow, "Deposited");
    });
  });

  describe("deposit + delivery window", () => {
    it("deposit moves to AwaitingDelivery, not Active", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await escrow.connect(s.buyer).deposit();
      expect(await escrow.state()).to.eq(S.AwaitingDelivery);
      expect(await escrow.deliveryDeadline()).to.be.gt(0);
    });

    it("only buyer can deposit; only buyer can confirm", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await fund(s.token, s.seller, terms.collateralAmount);
      await s.token.connect(s.seller).approve(await escrow.getAddress(), terms.collateralAmount);
      await expect(escrow.connect(s.seller).deposit()).to.be.reverted;

      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await escrow.connect(s.buyer).deposit();
      await expect(escrow.connect(s.seller).confirmReceived()).to.be.reverted;
    });

    it("confirmReceived starts the schedule", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await activate(s, escrow, terms);
      expect(await escrow.state()).to.eq(S.Active);
      expect(await escrow.scheduleStart()).to.be.gt(0);
    });

    it("buyer can extend the delivery window", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await escrow.connect(s.buyer).deposit();
      const before = await escrow.deliveryDeadline();
      await expect(escrow.connect(s.buyer).extendDelivery(3 * 24 * 3600)).to.emit(escrow, "DeliveryExtended");
      expect(await escrow.deliveryDeadline()).to.eq(before + BigInt(3 * 24 * 3600));
      await expect(escrow.connect(s.seller).extendDelivery(60)).to.be.reverted;
    });

    it("expired window: anyone cancels, buyer gets full refund", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await escrow.connect(s.buyer).deposit();

      await expect(escrow.connect(s.other).cancelDelivery()).to.be.reverted; // not expired yet
      await time.increase(terms.deliveryWindow + 1);
      expect(await escrow.isDeliveryExpired()).to.eq(true);

      const before = await s.token.balanceOf(s.buyer.address);
      await expect(escrow.connect(s.other).cancelDelivery()).to.emit(escrow, "DeliveryCancelled");
      expect((await s.token.balanceOf(s.buyer.address)) - before).to.eq(terms.collateralAmount);
      expect(await escrow.state()).to.eq(S.Cancelled);
    });

    it("late confirm still works if nobody cancelled", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await escrow.connect(s.buyer).deposit();
      await time.increase(terms.deliveryWindow + 100);
      await expect(escrow.connect(s.buyer).confirmReceived()).to.emit(escrow, "DeliveryConfirmed");
    });
  });

  describe("dispute", () => {
    it("seller opens dispute with proof; arbiter resolves for seller", async () => {
      const s = await deployFixture();
      const principal = 1000n * 10n ** 6n;
      const collateral = (principal * 110n) / 100n;
      const { escrow, terms } = await createEscrow(s, { principal, collateral, feeBps: 100 });
      await fund(s.token, s.buyer, collateral);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), collateral);
      await escrow.connect(s.buyer).deposit();

      const proof = ethers.keccak256(ethers.toUtf8Bytes("tracking AR123456789 + signed receipt"));
      await expect(escrow.connect(s.other).openDispute(proof)).to.be.reverted;
      await expect(escrow.connect(s.seller).openDispute(proof)).to.emit(escrow, "DisputeOpened");
      expect(await escrow.state()).to.eq(S.Disputed);

      // dispute blocks cancelDelivery even past deadline
      await time.increase(terms.deliveryWindow + 1);

      await expect(escrow.connect(s.other).resolveDispute(true)).to.be.reverted; // NotArbiter
      const fee = (principal * 100n) / 10000n;
      const sellerNet = principal - fee;
      const buyerRefund = collateral - principal;
      await expect(escrow.connect(s.arbiter).resolveDispute(true))
        .to.emit(escrow, "DisputeResolved")
        .withArgs(s.arbiter.address, true, sellerNet, buyerRefund);
      expect(await escrow.state()).to.eq(S.Settled);
      expect(await s.token.balanceOf(s.seller.address)).to.eq(sellerNet);
      expect(await s.token.balanceOf(s.buyer.address)).to.eq(buyerRefund);
    });

    it("arbiter resolves for buyer: full refund + Cancelled", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await fund(s.token, s.buyer, terms.collateralAmount);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), terms.collateralAmount);
      await escrow.connect(s.buyer).deposit();
      await escrow.connect(s.seller).openDispute(ethers.keccak256(ethers.toUtf8Bytes("x")));

      const before = await s.token.balanceOf(s.buyer.address);
      await escrow.connect(s.arbiter).resolveDispute(false);
      expect((await s.token.balanceOf(s.buyer.address)) - before).to.eq(terms.collateralAmount);
      expect(await escrow.state()).to.eq(S.Cancelled);
    });
  });

  describe("payInstallment — happy path", () => {
    it("routes net to seller and fee to platform, completes after last and returns collateral", async () => {
      const s = await deployFixture();
      const principal = 1000n * 10n ** 6n;
      const n = 4;
      const installment = (principal + BigInt(n) - 1n) / BigInt(n);
      const { escrow, terms } = await createEscrow(s, {
        principal,
        numInstallments: n,
        installmentAmount: installment,
        feeBps: 150,
      });

      await activate(s, escrow, terms, principal);

      const sellerBefore = await s.token.balanceOf(s.seller.address);
      const platformBefore = await s.token.balanceOf(s.platform.address);

      let totalGross = 0n;
      for (let i = 0; i < n; i++) {
        const expectedGross = i + 1 === n ? principal - totalGross : installment;
        const expectedFee = (expectedGross * 150n) / 10000n;
        const expectedSeller = expectedGross - expectedFee;
        await expect(escrow.connect(s.buyer).payInstallment())
          .to.emit(escrow, "InstallmentPaid")
          .withArgs(i, expectedGross, expectedFee, expectedSeller);
        totalGross += expectedGross;
      }

      const totalFee = (principal * 150n) / 10000n;
      expect((await s.token.balanceOf(s.seller.address)) - sellerBefore).to.eq(principal - totalFee);
      expect((await s.token.balanceOf(s.platform.address)) - platformBefore).to.eq(totalFee);
      expect(await escrow.state()).to.eq(S.Completed);
      expect(await s.token.balanceOf(await escrow.getAddress())).to.eq(0);
    });

    it("last installment absorbs rounding", async () => {
      const s = await deployFixture();
      const principal = 1000n;
      const { escrow, terms } = await createEscrow(s, {
        principal,
        numInstallments: 3,
        installmentAmount: 334n,
        feeBps: 0,
      });

      await activate(s, escrow, terms, principal);

      await escrow.connect(s.buyer).payInstallment();
      await escrow.connect(s.buyer).payInstallment();
      await expect(escrow.connect(s.buyer).payInstallment())
        .to.emit(escrow, "InstallmentPaid")
        .withArgs(2, 332n, 0n, 332n);
    });
  });

  describe("default + settle", () => {
    it("rejects triggerDefault when not overdue", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await activate(s, escrow, terms);
      await expect(escrow.connect(s.other).triggerDefault()).to.be.reverted;
    });

    it("seller gets remaining principal and buyer gets surplus collateral", async () => {
      const s = await deployFixture();
      const principal = 1000n * 10n ** 6n;
      const n = 4;
      const installment = principal / BigInt(n);
      const collateral = (principal * 110n) / 100n;

      const { escrow, terms } = await createEscrow(s, {
        principal,
        collateral,
        numInstallments: n,
        installmentAmount: installment,
        feeBps: 100,
      });

      await activate(s, escrow, terms, principal);
      await escrow.connect(s.buyer).payInstallment();

      const start = await escrow.scheduleStart();
      await time.increaseTo(Number(start) + terms.installmentPeriod * 2 + terms.gracePeriod + 1);
      await expect(escrow.connect(s.other).triggerDefault()).to.emit(escrow, "Defaulted");

      const sellerBefore = await s.token.balanceOf(s.seller.address);
      const buyerBefore = await s.token.balanceOf(s.buyer.address);
      const platformBefore = await s.token.balanceOf(s.platform.address);

      const remaining = principal - installment;
      const fee = (remaining * 100n) / 10000n;
      const sellerNet = remaining - fee;
      const buyerRefund = collateral - remaining;

      await expect(escrow.connect(s.other).settle())
        .to.emit(escrow, "Settled")
        .withArgs(s.seller.address, sellerNet, s.buyer.address, buyerRefund);

      expect((await s.token.balanceOf(s.seller.address)) - sellerBefore).to.eq(sellerNet);
      expect((await s.token.balanceOf(s.buyer.address)) - buyerBefore).to.eq(buyerRefund);
      expect((await s.token.balanceOf(s.platform.address)) - platformBefore).to.eq(fee);

      expect(await escrow.state()).to.eq(S.Settled);
      await expect(escrow.connect(s.other).settle()).to.be.reverted;
    });

    it("applies default penalty to seller from buyer surplus", async () => {
      const s = await deployFixture();
      const principal = 1000n * 10n ** 6n;
      const collateral = (principal * 110n) / 100n;
      const installment = principal / 4n;

      const { escrow, terms } = await createEscrow(s, {
        principal,
        collateral,
        numInstallments: 4,
        installmentAmount: installment,
        feeBps: 0,
        penaltyBps: 1000,
      });

      await activate(s, escrow, terms, principal);
      await escrow.connect(s.buyer).payInstallment();

      const start = await escrow.scheduleStart();
      await time.increaseTo(Number(start) + terms.installmentPeriod * 2 + terms.gracePeriod + 1);
      await escrow.connect(s.other).triggerDefault();

      const remaining = principal - installment;
      const penalty = (remaining * 1000n) / 10000n;
      const sellerGross = remaining + penalty;
      const buyerRefund = collateral - sellerGross;

      await expect(escrow.connect(s.other).settle())
        .to.emit(escrow, "Settled")
        .withArgs(s.seller.address, sellerGross, s.buyer.address, buyerRefund);
    });

    it("rejects penalty above 20% cap", async () => {
      const s = await deployFixture();
      await expect(createEscrow(s, { penaltyBps: 2001 })).to.be.reverted;
    });

    it("buyer never loses more than collateral even with penalty", async () => {
      const s = await deployFixture();
      const principal = 1000n;
      const { escrow, terms } = await createEscrow(s, {
        principal,
        collateral: principal,
        numInstallments: 2,
        installmentAmount: 500n,
        feeBps: 0,
        penaltyBps: 2000,
      });

      await activate(s, escrow, terms);
      const start = await escrow.scheduleStart();
      await time.increaseTo(Number(start) + terms.installmentPeriod + terms.gracePeriod + 1);
      await escrow.connect(s.other).triggerDefault();
      await escrow.connect(s.other).settle();
      expect(await s.token.balanceOf(s.seller.address)).to.eq(principal);
      expect(await s.token.balanceOf(await escrow.getAddress())).to.eq(0);
    });

    it("prepaying installments shifts the deadline — no false default", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await activate(s, escrow, terms, terms.principal);

      // Buyer prepays 2 of 4 installments immediately (day 0)
      await escrow.connect(s.buyer).payInstallment();
      await escrow.connect(s.buyer).payInstallment();

      // Day 70: installments 1-2 covered (due days 30/60); cuota 3 due day 90 — NOT overdue
      const start = await escrow.scheduleStart();
      await time.increaseTo(Number(start) + 70 * 24 * 3600);
      expect(await escrow.isOverdue()).to.eq(false);
      await expect(escrow.connect(s.other).triggerDefault()).to.be.reverted;

      // Day 90 + grace + 1: cuota 3 unpaid → now overdue
      await time.increaseTo(Number(start) + 90 * 24 * 3600 + terms.gracePeriod + 1);
      expect(await escrow.isOverdue()).to.eq(true);
    });

    it("isOverdue flips only past due + grace", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await activate(s, escrow, terms);

      expect(await escrow.isOverdue()).to.eq(false);
      const start = await escrow.scheduleStart();
      await time.increaseTo(Number(start) + terms.installmentPeriod + terms.gracePeriod - 10);
      expect(await escrow.isOverdue()).to.eq(false);
      await time.increase(20);
      expect(await escrow.isOverdue()).to.eq(true);
    });
  });

  describe("cancel (pre-deposit)", () => {
    it("buyer can cancel before deposit", async () => {
      const s = await deployFixture();
      const { escrow } = await createEscrow(s);
      await expect(escrow.connect(s.buyer).cancel()).to.emit(escrow, "Cancelled");
      expect(await escrow.state()).to.eq(S.Cancelled);
    });

    it("anyone can cancel after deadline if buyer didn't deposit", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await time.increaseTo(terms.activationDeadline + 1);
      await expect(escrow.connect(s.other).cancel()).to.emit(escrow, "Cancelled");
    });

    it("third party cannot cancel before deadline", async () => {
      const s = await deployFixture();
      const { escrow } = await createEscrow(s);
      await expect(escrow.connect(s.other).cancel()).to.be.reverted;
    });
  });

  describe("upfront mode (liquidity pool)", () => {
    async function poolFixture() {
      const s = await deployFixture();
      const Pool = await ethers.getContractFactory("LiquidityPool");
      // 20% of each discount goes to the platform
      const pool = await Pool.deploy(
        await s.token.getAddress(),
        await s.factory.getAddress(),
        s.platform.address,
        2000,
      );
      // LP seeds the pool with 10,000 USDC
      const lp = s.other;
      await fund(s.token, lp, 10_000_000000n);
      await s.token.connect(lp).approve(await pool.getAddress(), 10_000_000000n);
      await pool.connect(lp).deposit(10_000_000000n);
      return { ...s, pool, lp };
    }

    const principal = 1000_000000n;
    const collateral = 1100_000000n;
    const installment = 250_000000n;
    const discountBps = 300; // 3%
    const discount = (principal * 300n) / 10000n; // 30 USDC
    const platformCut = (discount * 2000n) / 10000n; // 6 USDC
    const sellerNet = principal - discount; // 970 USDC

    async function upfrontEscrow(s: Awaited<ReturnType<typeof poolFixture>>, over = {}) {
      return createEscrow(s, {
        principal,
        collateral,
        numInstallments: 4,
        installmentAmount: installment,
        feeBps: 0,
        penaltyBps: 1000,
        payoutMode: 1,
        pool: await s.pool.getAddress(),
        upfrontDiscountBps: discountBps,
        ...over,
      });
    }

    it("rejects upfront mode without pool or with bad discount", async () => {
      const s = await poolFixture();
      await expect(upfrontEscrow(s, { pool: ZERO })).to.be.reverted;
      await expect(upfrontEscrow(s, { upfrontDiscountBps: 0 })).to.be.reverted;
      await expect(upfrontEscrow(s, { upfrontDiscountBps: 1001 })).to.be.reverted;
    });

    it("pays seller instantly at delivery confirmation; pool takes the receivable", async () => {
      const s = await poolFixture();
      const { escrow, terms } = await upfrontEscrow(s);

      await fund(s.token, s.buyer, collateral);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), collateral);
      await escrow.connect(s.buyer).deposit();

      const sellerBefore = await s.token.balanceOf(s.seller.address);
      const platformBefore = await s.token.balanceOf(s.platform.address);

      await escrow.connect(s.buyer).confirmReceived();

      expect((await s.token.balanceOf(s.seller.address)) - sellerBefore).to.eq(sellerNet);
      expect((await s.token.balanceOf(s.platform.address)) - platformBefore).to.eq(platformCut);
      expect(await s.pool.outstanding()).to.eq(principal);
      // LP profit recognized: discount - platformCut
      expect(await s.pool.totalAssets()).to.eq(10_000_000000n + discount - platformCut);
    });

    it("installments repay the pool, not the seller; completion frees collateral", async () => {
      const s = await poolFixture();
      const { escrow } = await upfrontEscrow(s);

      await fund(s.token, s.buyer, collateral + principal);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), collateral + principal);
      await escrow.connect(s.buyer).deposit();
      await escrow.connect(s.buyer).confirmReceived();

      const sellerAfterFunding = await s.token.balanceOf(s.seller.address);
      const poolIdleBefore = await s.pool.idle();

      for (let i = 0; i < 4; i++) await escrow.connect(s.buyer).payInstallment();

      // seller balance unchanged after funding — installments went to the pool
      expect(await s.token.balanceOf(s.seller.address)).to.eq(sellerAfterFunding);
      expect((await s.pool.idle()) - poolIdleBefore).to.eq(principal);
      expect(await s.pool.outstanding()).to.eq(0);
      // buyer recovered collateral
      expect(await s.token.balanceOf(s.buyer.address)).to.eq(collateral);
      // pool ends with its profit
      expect(await s.pool.totalAssets()).to.eq(10_000_000000n + discount - platformCut);
    });

    it("default: collateral liquidates toward the pool with penalty", async () => {
      const s = await poolFixture();
      const { escrow, terms } = await upfrontEscrow(s);

      await fund(s.token, s.buyer, collateral + installment);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), collateral + installment);
      await escrow.connect(s.buyer).deposit();
      await escrow.connect(s.buyer).confirmReceived();
      await escrow.connect(s.buyer).payInstallment(); // 1 of 4

      const start = await escrow.scheduleStart();
      await time.increaseTo(Number(start) + terms.installmentPeriod * 2 + terms.gracePeriod + 1);
      await escrow.connect(s.other).triggerDefault();

      const remaining = principal - installment; // 750
      const penalty = (remaining * 1000n) / 10000n; // 75
      const poolBefore = await s.pool.idle();
      const buyerBefore = await s.token.balanceOf(s.buyer.address);

      await escrow.connect(s.other).settle();

      expect((await s.pool.idle()) - poolBefore).to.eq(remaining + penalty);
      expect((await s.token.balanceOf(s.buyer.address)) - buyerBefore).to.eq(collateral - remaining - penalty);
      expect(await s.pool.outstanding()).to.eq(0);
    });

    it("LP can withdraw idle liquidity including accrued profit", async () => {
      const s = await poolFixture();
      const { escrow } = await upfrontEscrow(s);

      await fund(s.token, s.buyer, collateral + principal);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), collateral + principal);
      await escrow.connect(s.buyer).deposit();
      await escrow.connect(s.buyer).confirmReceived();
      for (let i = 0; i < 4; i++) await escrow.connect(s.buyer).payInstallment();

      const lpShares = await s.pool.shares(s.lp.address);
      const expected = 10_000_000000n + discount - platformCut;
      expect(await s.pool.assetsOf(s.lp.address)).to.eq(expected);

      const before = await s.token.balanceOf(s.lp.address);
      await s.pool.connect(s.lp).withdraw(lpShares);
      expect((await s.token.balanceOf(s.lp.address)) - before).to.eq(expected);
    });

    it("withdraw blocked while liquidity is deployed in a receivable", async () => {
      const s = await poolFixture();
      const { escrow } = await upfrontEscrow(s, {
        principal: 9_900_000000n,
        collateral: 9_900_000000n,
        installmentAmount: 2_475_000000n,
      });

      await fund(s.token, s.buyer, 9_900_000000n);
      await s.token.connect(s.buyer).approve(await escrow.getAddress(), 9_900_000000n);
      await escrow.connect(s.buyer).deposit();
      await escrow.connect(s.buyer).confirmReceived(); // pool pays out most of its idle

      const lpShares = await s.pool.shares(s.lp.address);
      await expect(s.pool.connect(s.lp).withdraw(lpShares)).to.be.reverted; // InsufficientLiquidity
    });

    it("random caller cannot fund or clear repayments", async () => {
      const s = await poolFixture();
      await expect(s.pool.connect(s.other).fund(s.seller.address, 1000n, 30n)).to.be.reverted;
      await expect(s.pool.connect(s.other).onRepayment(1000n)).to.be.reverted;
    });
  });

  describe("re-initialization", () => {
    it("cannot initialize an active escrow twice", async () => {
      const s = await deployFixture();
      const { escrow, terms } = await createEscrow(s);
      await expect(escrow.initialize(terms as any, s.other.address)).to.be.reverted;
    });
  });
});
