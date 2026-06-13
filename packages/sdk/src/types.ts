import type { Address, Hex } from "viem";

export enum EscrowState {
  Pending = 0,
  AwaitingDelivery = 1,
  Active = 2,
  Completed = 3,
  Defaulted = 4,
  Cancelled = 5,
  Settled = 6,
  Disputed = 7,
}

export const EscrowStateLabel: Record<EscrowState, string> = {
  [EscrowState.Pending]: "Pending",
  [EscrowState.AwaitingDelivery]: "Awaiting delivery",
  [EscrowState.Active]: "Active",
  [EscrowState.Completed]: "Completed",
  [EscrowState.Defaulted]: "Defaulted",
  [EscrowState.Cancelled]: "Cancelled",
  [EscrowState.Settled]: "Settled",
  [EscrowState.Disputed]: "Disputed",
};

export interface Terms {
  buyer: Address;
  seller: Address;
  token: Address;
  platformFeeRecipient: Address;
  collateralAmount: bigint;
  principal: bigint;
  installmentAmount: bigint;
  numInstallments: number;
  installmentPeriod: number; // seconds
  gracePeriod: number; // seconds
  activationDeadline: number; // unix ts
  platformFeeBps: number;
  defaultPenaltyBps: number; // penalty on remaining principal at default, paid to seller (max 2000)
  itemHash: Hex; // keccak256 of off-chain item metadata; zero hash = none
  deliveryWindow: number; // seconds for delivery + confirmation
  arbiter: Address; // dispute resolver; zero on input ⇒ factory default
  payoutMode: number; // 0 = Direct (cuota a cuota), 1 = Upfront (pool pays seller at confirmation)
  pool: Address; // liquidity pool; required when payoutMode = 1
  upfrontDiscountBps: number; // seller's haircut for instant payout (max 1000 = 10%)
}

export const PayoutMode = { Direct: 0, Upfront: 1 } as const;

export interface EscrowSnapshot {
  address: Address;
  state: EscrowState;
  terms: Terms;
  sellerAccepted: boolean;
  installmentsPaid: number;
  totalPaidGross: bigint;
  scheduleStart: bigint;
  deliveryDeadline: bigint;
  nextInstallmentDue: bigint;
  remainingPrincipal: bigint;
}

export interface CreateOperationInput {
  buyer: Address;
  seller: Address;
  token: Address;
  collateralAmount: bigint;
  principal: bigint;
  numInstallments: number;
  installmentPeriod: number;
  gracePeriod: number;
  activationDeadlineOffset: number; // seconds from now
  deliveryWindow?: number; // seconds; default 7 days
  platformFeeRecipient?: Address; // zero address ⇒ factory defaults
  platformFeeBps?: number;
  defaultPenaltyBps?: number; // default 0; max 2000 (20%)
  itemHash?: Hex; // keccak256 of item metadata; omit for none
  arbiter?: Address; // omit ⇒ factory default
  payoutMode?: number; // default 0 (Direct). 1 = Upfront — requires pool + upfrontDiscountBps
  pool?: Address;
  upfrontDiscountBps?: number;
}

export interface DeployedAddresses {
  factory: Address;
  implementation: Address;
}

export type TxHash = Hex;
