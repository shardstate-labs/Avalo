import {
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
  decodeEventLog,
  zeroAddress,
} from "viem";
import { erc20Abi, escrowFactoryAbi, installmentEscrowAbi } from "./abis.js";
import { EscrowState, type CreateOperationInput, type EscrowSnapshot, type Terms, type TxHash } from "./types.js";
import { computeInstallmentAmount, validateSchedule } from "./schedule.js";

export interface ClientConfig {
  publicClient: PublicClient;
  walletClient?: WalletClient;
  factory: Address;
}

export class CecClient {
  readonly publicClient: PublicClient;
  readonly walletClient?: WalletClient;
  readonly factory: Address;

  constructor(cfg: ClientConfig) {
    this.publicClient = cfg.publicClient;
    this.walletClient = cfg.walletClient;
    this.factory = cfg.factory;
  }

  private requireWallet(): WalletClient {
    if (!this.walletClient) throw new Error("walletClient required for write operations");
    return this.walletClient;
  }

  // ---------- factory reads ----------

  async getDefaults(): Promise<{ feeRecipient: Address; feeBps: number; implementation: Address }> {
    const [feeRecipient, feeBps, implementation] = await Promise.all([
      this.publicClient.readContract({
        address: this.factory,
        abi: escrowFactoryAbi,
        functionName: "defaultFeeRecipient",
      }) as Promise<Address>,
      this.publicClient.readContract({
        address: this.factory,
        abi: escrowFactoryAbi,
        functionName: "defaultFeeBps",
      }) as Promise<number>,
      this.publicClient.readContract({
        address: this.factory,
        abi: escrowFactoryAbi,
        functionName: "implementation",
      }) as Promise<Address>,
    ]);
    return { feeRecipient, feeBps: Number(feeBps), implementation };
  }

  async listEscrows(): Promise<Address[]> {
    const len = (await this.publicClient.readContract({
      address: this.factory,
      abi: escrowFactoryAbi,
      functionName: "escrowsLength",
    })) as bigint;
    const n = Number(len);
    const calls = Array.from({ length: n }, (_, i) =>
      this.publicClient.readContract({
        address: this.factory,
        abi: escrowFactoryAbi,
        functionName: "escrows",
        args: [BigInt(i)],
      }) as Promise<Address>
    );
    return Promise.all(calls);
  }

  // ---------- factory writes ----------

  async createOperation(input: CreateOperationInput): Promise<{ txHash: TxHash; escrow: Address }> {
    const wallet = this.requireWallet();
    const account = wallet.account;
    if (!account) throw new Error("walletClient has no account");

    const installmentAmount = computeInstallmentAmount(input.principal, input.numInstallments);
    validateSchedule(input.principal, input.numInstallments, installmentAmount);

    const now = Math.floor(Date.now() / 1000);
    const terms: Terms = {
      buyer: input.buyer,
      seller: input.seller,
      token: input.token,
      platformFeeRecipient: input.platformFeeRecipient ?? zeroAddress,
      collateralAmount: input.collateralAmount,
      principal: input.principal,
      installmentAmount,
      numInstallments: input.numInstallments,
      installmentPeriod: input.installmentPeriod,
      gracePeriod: input.gracePeriod,
      activationDeadline: now + input.activationDeadlineOffset,
      platformFeeBps: input.platformFeeBps ?? 0,
      defaultPenaltyBps: input.defaultPenaltyBps ?? 0,
      itemHash: input.itemHash ?? ("0x0000000000000000000000000000000000000000000000000000000000000000" as Hex),
      deliveryWindow: input.deliveryWindow ?? 7 * 24 * 3600,
      arbiter: input.arbiter ?? zeroAddress,
      payoutMode: input.payoutMode ?? 0,
      pool: input.pool ?? zeroAddress,
      upfrontDiscountBps: input.upfrontDiscountBps ?? 0,
    };

    const { request } = await this.publicClient.simulateContract({
      address: this.factory,
      abi: escrowFactoryAbi,
      functionName: "createEscrow",
      args: [terms as any],
      account,
    });
    const txHash = await wallet.writeContract(request);
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash: txHash });

    let escrow: Address | undefined;
    for (const log of receipt.logs) {
      try {
        const parsed = decodeEventLog({
          abi: escrowFactoryAbi,
          data: log.data,
          topics: log.topics,
        });
        if (parsed.eventName === "EscrowCreated") {
          escrow = (parsed.args as any).escrow as Address;
          break;
        }
      } catch {
        // not our event
      }
    }
    if (!escrow) throw new Error("EscrowCreated event not found in receipt");
    return { txHash, escrow };
  }

  // ---------- escrow reads ----------

  async snapshot(escrow: Address): Promise<EscrowSnapshot> {
    const [
      state, termsTuple, sellerAccepted, installmentsPaid, totalPaidGross,
      scheduleStart, deliveryDeadline, nextInstallmentDue, remainingPrincipal,
    ] = await Promise.all([
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "state" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "terms" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "sellerAccepted" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "installmentsPaid" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "totalPaidGross" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "scheduleStart" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "deliveryDeadline" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "nextInstallmentDue" }),
      this.publicClient.readContract({ address: escrow, abi: installmentEscrowAbi, functionName: "remainingPrincipal" }),
    ]);

    const t = termsTuple as unknown as readonly [
      Address, Address, Address, Address,
      bigint, bigint, bigint,
      number, number, number, number, number, number, Hex, number, Address,
      number, Address, number
    ];
    const terms: Terms = {
      buyer: t[0],
      seller: t[1],
      token: t[2],
      platformFeeRecipient: t[3],
      collateralAmount: t[4],
      principal: t[5],
      installmentAmount: t[6],
      numInstallments: Number(t[7]),
      installmentPeriod: Number(t[8]),
      gracePeriod: Number(t[9]),
      activationDeadline: Number(t[10]),
      platformFeeBps: Number(t[11]),
      defaultPenaltyBps: Number(t[12]),
      itemHash: t[13],
      deliveryWindow: Number(t[14]),
      arbiter: t[15],
      payoutMode: Number(t[16]),
      pool: t[17],
      upfrontDiscountBps: Number(t[18]),
    };
    return {
      address: escrow,
      state: Number(state) as EscrowState,
      terms,
      sellerAccepted: sellerAccepted as boolean,
      installmentsPaid: Number(installmentsPaid),
      totalPaidGross: totalPaidGross as bigint,
      scheduleStart: scheduleStart as bigint,
      deliveryDeadline: deliveryDeadline as bigint,
      nextInstallmentDue: nextInstallmentDue as bigint,
      remainingPrincipal: remainingPrincipal as bigint,
    };
  }

  // ---------- escrow writes ----------

  private async write(escrow: Address, functionName: string, args: unknown[] = []): Promise<TxHash> {
    const wallet = this.requireWallet();
    const account = wallet.account;
    if (!account) throw new Error("walletClient has no account");
    const { request } = await this.publicClient.simulateContract({
      address: escrow,
      abi: installmentEscrowAbi,
      functionName: functionName as any,
      args: args as any,
      account,
    });
    return wallet.writeContract(request);
  }

  /** Seller signs an operation created by the buyer. */
  accept(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "accept");
  }
  deposit(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "deposit");
  }
  /** Buyer confirms the item was received; installments start. */
  confirmReceived(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "confirmReceived");
  }
  /** Buyer grants the seller extra delivery time. */
  extendDelivery(escrow: Address, extraSeconds: number): Promise<TxHash> {
    return this.write(escrow, "extendDelivery", [extraSeconds]);
  }
  /** After the delivery window expires unconfirmed, anyone refunds the buyer. */
  cancelDelivery(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "cancelDelivery");
  }
  /** Seller disputes non-confirmation with a proof-of-delivery hash. */
  openDispute(escrow: Address, proofHash: Hex): Promise<TxHash> {
    return this.write(escrow, "openDispute", [proofHash]);
  }
  /** Arbiter only. */
  resolveDispute(escrow: Address, sellerWins: boolean): Promise<TxHash> {
    return this.write(escrow, "resolveDispute", [sellerWins]);
  }
  payInstallment(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "payInstallment");
  }
  triggerDefault(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "triggerDefault");
  }
  settle(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "settle");
  }
  cancel(escrow: Address): Promise<TxHash> {
    return this.write(escrow, "cancel");
  }

  // ---------- token helpers ----------

  async approveToken(token: Address, spender: Address, amount: bigint): Promise<TxHash> {
    const wallet = this.requireWallet();
    const account = wallet.account;
    if (!account) throw new Error("walletClient has no account");
    const { request } = await this.publicClient.simulateContract({
      address: token,
      abi: erc20Abi,
      functionName: "approve",
      args: [spender, amount],
      account,
    });
    return wallet.writeContract(request);
  }

  allowance(token: Address, owner: Address, spender: Address): Promise<bigint> {
    return this.publicClient.readContract({
      address: token,
      abi: erc20Abi,
      functionName: "allowance",
      args: [owner, spender],
    }) as Promise<bigint>;
  }

  balanceOf(token: Address, owner: Address): Promise<bigint> {
    return this.publicClient.readContract({
      address: token,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [owner],
    }) as Promise<bigint>;
  }
}

export type { Hex };
