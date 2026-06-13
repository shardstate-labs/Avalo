import { EscrowState, type EscrowSnapshot, type Terms } from "@cec/sdk";

const USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e" as const; // Base Sepolia USDC
const BUYER = "0xA0b86991c6218B36c1d19D4A2e9Eb0cE3606EB48" as const;
const SELLER = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045" as const;
const ARBITER = "0x00000000000000000000000000000000000A4b17" as const;

function mkTerms(over: Partial<Terms> = {}): Terms {
  return {
    buyer: BUYER,
    seller: SELLER,
    token: USDC,
    platformFeeRecipient: "0x0000000000000000000000000000000000000001",
    collateralAmount: 1100_000000n,
    principal: 1000_000000n,
    installmentAmount: 250_000000n,
    numInstallments: 4,
    installmentPeriod: 30 * 24 * 3600,
    gracePeriod: 2 * 24 * 3600,
    activationDeadline: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
    platformFeeBps: 150,
    defaultPenaltyBps: 1000,
    itemHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
    deliveryWindow: 7 * 24 * 3600,
    arbiter: ARBITER,
    payoutMode: 0,
    pool: "0x0000000000000000000000000000000000000000",
    upfrontDiscountBps: 0,
    ...over,
  };
}

const now = BigInt(Math.floor(Date.now() / 1000));

const base = {
  sellerAccepted: true,
  installmentsPaid: 0,
  totalPaidGross: 0n,
  scheduleStart: 0n,
  deliveryDeadline: 0n,
  nextInstallmentDue: 0n,
};

export const MOCK_OPERATIONS: EscrowSnapshot[] = [
  {
    ...base,
    address: "0x7C3A1f4A2eD6f8c9b3e5d2a4F1b6C7d8E9f0A1B2",
    state: EscrowState.Active,
    terms: mkTerms(),
    installmentsPaid: 2,
    totalPaidGross: 500_000000n,
    scheduleStart: now - BigInt(60 * 24 * 3600),
    nextInstallmentDue: now + BigInt(15 * 24 * 3600),
    remainingPrincipal: 500_000000n,
  },
  {
    ...base,
    address: "0x3B7E2c9F5a1D8B4e6C3A9f2E5b8D1c4F7a0B3E6D",
    state: EscrowState.AwaitingDelivery,
    terms: mkTerms({
      principal: 1800_000000n,
      collateralAmount: 1980_000000n,
      installmentAmount: 300_000000n,
      numInstallments: 6,
    }),
    deliveryDeadline: now + BigInt(5 * 24 * 3600),
    remainingPrincipal: 1800_000000n,
  },
  {
    ...base,
    address: "0x9D2B5e7c8F4A1B6D3e9F2c5A8B1d4E7f0A3C6D9E",
    state: EscrowState.Pending,
    terms: mkTerms({
      principal: 450_000000n,
      collateralAmount: 500_000000n,
      installmentAmount: 113_000000n,
      numInstallments: 4,
    }),
    sellerAccepted: false,
    remainingPrincipal: 450_000000n,
  },
  {
    ...base,
    address: "0x5A1C8e3B6d9F2a4E7c0B5D8f1A3E6c9B2d5F8A1C",
    state: EscrowState.Disputed,
    terms: mkTerms({
      principal: 700_000000n,
      collateralAmount: 770_000000n,
      installmentAmount: 175_000000n,
      numInstallments: 4,
    }),
    deliveryDeadline: now - BigInt(1 * 24 * 3600),
    remainingPrincipal: 700_000000n,
  },
  {
    ...base,
    address: "0x4F6A8E2c1D9B5e3A7C2f8B4D1e6F9c3A5D8B2E7F",
    state: EscrowState.Completed,
    terms: mkTerms({
      principal: 2500_000000n,
      collateralAmount: 2500_000000n,
      installmentAmount: 417_000000n,
      numInstallments: 6,
    }),
    installmentsPaid: 6,
    totalPaidGross: 2500_000000n,
    scheduleStart: now - BigInt(180 * 24 * 3600),
    remainingPrincipal: 0n,
  },
  {
    ...base,
    address: "0x6E1C9A4B2d8F5e3A1B7C4d9E2F8a5B3C6D1E4F7A",
    state: EscrowState.Settled,
    terms: mkTerms({
      principal: 600_000000n,
      collateralAmount: 660_000000n,
      installmentAmount: 150_000000n,
      numInstallments: 4,
    }),
    installmentsPaid: 2,
    totalPaidGross: 300_000000n,
    scheduleStart: now - BigInt(150 * 24 * 3600),
    remainingPrincipal: 300_000000n,
  },
  {
    ...base,
    address: "0x2A8B4F1D6c9E3A5B7d2F8c1E4A6B9D2F5c8E1A4B",
    state: EscrowState.Defaulted,
    terms: mkTerms({
      principal: 800_000000n,
      collateralAmount: 880_000000n,
      installmentAmount: 200_000000n,
      numInstallments: 4,
    }),
    installmentsPaid: 1,
    totalPaidGross: 200_000000n,
    scheduleStart: now - BigInt(90 * 24 * 3600),
    nextInstallmentDue: now - BigInt(5 * 24 * 3600),
    remainingPrincipal: 600_000000n,
  },
];

export function getMockOperation(address: string): EscrowSnapshot | null {
  return (
    MOCK_OPERATIONS.find((op) => op.address.toLowerCase() === address.toLowerCase()) ??
    null
  );
}

export const MOCK_MODE = (process.env.NEXT_PUBLIC_MOCK_MODE ?? "true") === "true";
