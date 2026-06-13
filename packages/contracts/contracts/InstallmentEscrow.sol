// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";

interface ILiquidityPool {
    function fund(address seller, uint256 principal, uint256 discount) external;
    function onRepayment(uint256 receivableCleared) external;
}

/// @title InstallmentEscrow — P2P installment escrow with crypto collateral and delivery confirmation.
/// @notice Lifecycle:
///   1. Either party creates the operation (factory). The creator implicitly consents; if the buyer
///      created it, the seller must call accept() before the buyer can deposit.
///   2. Buyer deposits collateral → AwaitingDelivery. A delivery window starts (buyer-extendable).
///   3. Buyer confirms receipt → Active; the installment schedule starts at confirmation.
///      - If the window expires unconfirmed and there is no dispute, anyone can cancel: full refund.
///      - If the seller delivered but the buyer won't confirm, the seller opens a dispute with a
///        proof-of-delivery hash; the arbiter resolves it (seller paid from collateral, or refund).
///   4. Active: buyer pays installment-by-installment straight to the seller (fee bps to platform).
///      All paid → Completed, collateral returns. Missed installment past grace → default →
///      settle() liquidates: seller gets remaining + penalty, buyer keeps the surplus.
contract InstallmentEscrow is Initializable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum State {
        Pending,          // created; awaiting seller acceptance and/or buyer deposit
        AwaitingDelivery, // collateral locked; seller must deliver, buyer must confirm
        Active,           // delivery confirmed; installments running
        Completed,        // all installments paid, collateral returned
        Defaulted,        // missed installment past grace, awaiting settle()
        Cancelled,        // never activated, or delivery window expired unconfirmed
        Settled,          // defaulted (or dispute lost by buyer) and collateral distributed
        Disputed          // seller claims delivery, buyer silent; awaiting arbiter
    }

    struct Terms {
        address buyer;
        address seller;
        address token;              // ERC20 used for both collateral and installments
        address platformFeeRecipient;
        uint256 collateralAmount;   // total collateral locked by buyer (>= principal)
        uint256 principal;          // total amount buyer owes seller (gross, before fee)
        uint256 installmentAmount;  // per-installment gross amount
        uint16 numInstallments;
        uint32 installmentPeriod;   // seconds between installments
        uint32 gracePeriod;         // seconds tolerated after due before default callable
        uint32 activationDeadline;  // unix ts; deposit must happen before this or anyone can cancel
        uint16 platformFeeBps;      // basis points (1 bp = 0.01%)
        uint16 defaultPenaltyBps;   // penalty on remaining principal at default, paid to SELLER from
                                    // the buyer's surplus. Never routed to the platform.
        bytes32 itemHash;           // keccak256 of off-chain item metadata; 0x0 = none
        uint32 deliveryWindow;      // seconds the seller has to deliver + buyer to confirm
        address arbiter;            // resolves delivery disputes (platform for MVP)
        uint8 payoutMode;           // 0 = Direct (seller collects each installment),
                                    // 1 = Upfront (pool pays seller at delivery confirmation;
                                    //     installments repay the pool)
        address pool;               // liquidity pool (required when payoutMode == 1)
        uint16 upfrontDiscountBps;  // seller's haircut for instant payout, e.g. 300 = 3%. Max 10%.
    }

    uint8 public constant PAYOUT_DIRECT = 0;
    uint8 public constant PAYOUT_UPFRONT = 1;
    uint16 public constant MAX_UPFRONT_DISCOUNT_BPS = 1000;

    uint16 public constant MAX_FEE_BPS = 1000;      // 10% hard cap
    uint16 public constant MAX_PENALTY_BPS = 2000;  // 20% hard cap
    uint16 public constant BPS_DENOMINATOR = 10000;

    Terms public terms;
    State public state;

    bool public sellerAccepted;       // creator == seller, or seller called accept()
    uint16 public installmentsPaid;
    uint256 public totalPaidGross;
    uint256 public scheduleStart;     // ts of delivery confirmation; first due = start + period
    uint256 public deliveryDeadline;  // ts; buyer must confirm before this (extendable by buyer)
    bytes32 public disputeProofHash;  // seller's proof-of-delivery commitment

    event Initialized(address indexed buyer, address indexed seller, address token, uint256 principal, address creator);
    event SellerAccepted(address indexed seller);
    event Deposited(address indexed buyer, uint256 collateralAmount, uint256 deliveryDeadline);
    event DeliveryExtended(uint256 newDeadline);
    event DeliveryConfirmed(address indexed buyer, uint256 scheduleStart);
    event DeliveryCancelled(address indexed by, uint256 refunded);
    event DisputeOpened(address indexed seller, bytes32 proofHash);
    event DisputeResolved(address indexed arbiter, bool sellerWon, uint256 sellerPayout, uint256 buyerRefund);
    event InstallmentPaid(uint16 indexed index, uint256 grossAmount, uint256 feeAmount, uint256 sellerAmount);
    event Completed(address indexed buyer, uint256 collateralReturned);
    event Defaulted(address indexed by, uint16 atInstallmentIndex);
    event Settled(address indexed seller, uint256 sellerPayout, address indexed buyer, uint256 buyerRefund);
    event Cancelled(address indexed by);

    error InvalidState(State expected, State actual);
    error NotBuyer();
    error NotSeller();
    error NotArbiter();
    error SellerNotAccepted();
    error InvalidParams(string reason);
    error NoInstallmentOverdue();
    error DeliveryWindowNotExpired();

    modifier inState(State s) {
        if (state != s) revert InvalidState(s, state);
        _;
    }

    /// @notice Initialize the escrow. Called once by the factory after clone deploy.
    /// @param creator The account that asked the factory to create this operation. If it is the
    ///        seller, the seller's consent is implicit; otherwise accept() is required.
    function initialize(Terms calldata t, address creator) external initializer {
        if (t.buyer == address(0) || t.seller == address(0) || t.token == address(0)) {
            revert InvalidParams("zero address");
        }
        if (t.buyer == t.seller) revert InvalidParams("buyer == seller");
        if (t.principal == 0) revert InvalidParams("principal zero");
        if (t.collateralAmount < t.principal) revert InvalidParams("collateral < principal");
        if (t.numInstallments == 0) revert InvalidParams("installments zero");
        if (t.installmentAmount == 0) revert InvalidParams("installment zero");
        uint256 total = uint256(t.numInstallments) * t.installmentAmount;
        if (total < t.principal) revert InvalidParams("schedule underfunds principal");
        if (uint256(t.numInstallments - 1) * t.installmentAmount >= t.principal) {
            revert InvalidParams("schedule overfunds principal");
        }
        if (t.installmentPeriod == 0) revert InvalidParams("period zero");
        if (t.platformFeeBps > MAX_FEE_BPS) revert InvalidParams("fee too high");
        if (t.defaultPenaltyBps > MAX_PENALTY_BPS) revert InvalidParams("penalty too high");
        if (t.platformFeeRecipient == address(0) && t.platformFeeBps > 0) {
            revert InvalidParams("fee recipient zero");
        }
        if (t.activationDeadline <= block.timestamp) revert InvalidParams("deadline past");
        if (t.deliveryWindow == 0) revert InvalidParams("delivery window zero");
        if (t.arbiter == address(0)) revert InvalidParams("arbiter zero");
        if (t.payoutMode > PAYOUT_UPFRONT) revert InvalidParams("bad payout mode");
        if (t.payoutMode == PAYOUT_UPFRONT) {
            if (t.pool == address(0)) revert InvalidParams("pool zero");
            if (t.upfrontDiscountBps == 0 || t.upfrontDiscountBps > MAX_UPFRONT_DISCOUNT_BPS) {
                revert InvalidParams("bad upfront discount");
            }
        }

        terms = t;
        state = State.Pending;
        sellerAccepted = (creator == t.seller);

        emit Initialized(t.buyer, t.seller, t.token, t.principal, creator);
        if (sellerAccepted) emit SellerAccepted(t.seller);
    }

    /// @notice Seller signs the operation created by the buyer.
    function accept() external inState(State.Pending) {
        if (msg.sender != terms.seller) revert NotSeller();
        if (sellerAccepted) revert InvalidParams("already accepted");
        sellerAccepted = true;
        emit SellerAccepted(msg.sender);
    }

    /// @notice Buyer deposits the collateral. Requires the seller's signature. Starts the
    ///         delivery window — installments do NOT start until the buyer confirms receipt.
    function deposit() external nonReentrant inState(State.Pending) {
        if (msg.sender != terms.buyer) revert NotBuyer();
        if (!sellerAccepted) revert SellerNotAccepted();
        if (block.timestamp > terms.activationDeadline) revert InvalidParams("deadline past");

        state = State.AwaitingDelivery;
        deliveryDeadline = block.timestamp + terms.deliveryWindow;

        IERC20(terms.token).safeTransferFrom(msg.sender, address(this), terms.collateralAmount);

        emit Deposited(msg.sender, terms.collateralAmount, deliveryDeadline);
    }

    /// @notice Buyer grants the seller more delivery time (shipping delays etc.).
    function extendDelivery(uint32 extraSeconds) external inState(State.AwaitingDelivery) {
        if (msg.sender != terms.buyer) revert NotBuyer();
        if (extraSeconds == 0) revert InvalidParams("zero extension");
        deliveryDeadline += extraSeconds;
        emit DeliveryExtended(deliveryDeadline);
    }

    /// @notice Buyer confirms the item was received. Installments start now.
    ///         Allowed even past the deadline as long as nobody cancelled (late delivery the
    ///         buyer is happy with). In Upfront mode this is also the moment the pool pays the
    ///         seller `principal - discount` — the seller is made whole the instant the buyer
    ///         confirms, and the buyer's installments repay the pool from here on.
    function confirmReceived() external nonReentrant inState(State.AwaitingDelivery) {
        if (msg.sender != terms.buyer) revert NotBuyer();
        state = State.Active;
        scheduleStart = block.timestamp;
        emit DeliveryConfirmed(msg.sender, scheduleStart);

        if (terms.payoutMode == PAYOUT_UPFRONT) {
            uint256 discount = (terms.principal * terms.upfrontDiscountBps) / BPS_DENOMINATOR;
            ILiquidityPool(terms.pool).fund(terms.seller, terms.principal, discount);
        }
    }

    /// @notice After the delivery window expires unconfirmed and undisputed, anyone can cancel.
    ///         Full collateral refund to the buyer — the seller simply didn't deliver in time.
    function cancelDelivery() external nonReentrant inState(State.AwaitingDelivery) {
        if (block.timestamp <= deliveryDeadline) revert DeliveryWindowNotExpired();
        state = State.Cancelled;
        uint256 amount = terms.collateralAmount;
        IERC20(terms.token).safeTransfer(terms.buyer, amount);
        emit DeliveryCancelled(msg.sender, amount);
    }

    /// @notice Seller claims delivery happened but the buyer won't confirm. Commits a hash of
    ///         the delivery proof (tracking, signed receipt, photos) for the arbiter.
    function openDispute(bytes32 proofHash) external inState(State.AwaitingDelivery) {
        if (msg.sender != terms.seller) revert NotSeller();
        if (proofHash == bytes32(0)) revert InvalidParams("empty proof");
        state = State.Disputed;
        disputeProofHash = proofHash;
        emit DisputeOpened(msg.sender, proofHash);
    }

    /// @notice Arbiter resolves a delivery dispute.
    ///         Seller wins → seller is paid the full principal from the collateral (minus platform
    ///         fee), buyer keeps the surplus. The buyer's dispute loss is recorded on-chain via the
    ///         event — reputation layers (affinity) consume it to ban repeat offenders.
    ///         Buyer wins → full refund, operation cancelled.
    function resolveDispute(bool sellerWins) external nonReentrant inState(State.Disputed) {
        if (msg.sender != terms.arbiter) revert NotArbiter();
        if (sellerWins) {
            state = State.Settled;
            // Dispute happens pre-funding, so the seller is always the direct recipient here.
            (uint256 sellerNet, uint256 buyerRefund) = _liquidate(terms.seller, terms.principal, 0);
            emit DisputeResolved(msg.sender, true, sellerNet, buyerRefund);
        } else {
            state = State.Cancelled;
            uint256 amount = terms.collateralAmount;
            IERC20(terms.token).safeTransfer(terms.buyer, amount);
            emit DisputeResolved(msg.sender, false, 0, amount);
        }
    }

    /// @notice Pay the next installment. Funds come from the caller.
    ///         Direct mode: net to seller, fee bps to platform.
    ///         Upfront mode: full gross repays the pool (the platform was already paid its share
    ///         of the discount at funding time — the buyer never pays interest in either mode).
    function payInstallment() external nonReentrant inState(State.Active) {
        uint16 idx = installmentsPaid;
        uint16 n = terms.numInstallments;
        uint256 gross;
        if (idx + 1 == n) {
            gross = terms.principal - totalPaidGross; // last installment absorbs rounding
        } else {
            gross = terms.installmentAmount;
        }

        bool upfront = terms.payoutMode == PAYOUT_UPFRONT;
        uint256 fee = upfront ? 0 : (gross * terms.platformFeeBps) / BPS_DENOMINATOR;
        uint256 recipientAmount = gross - fee;
        address recipient = upfront ? terms.pool : terms.seller;

        installmentsPaid = idx + 1;
        totalPaidGross += gross;

        IERC20 token = IERC20(terms.token);
        token.safeTransferFrom(msg.sender, recipient, recipientAmount);
        if (fee > 0) {
            token.safeTransferFrom(msg.sender, terms.platformFeeRecipient, fee);
        }
        if (upfront) {
            ILiquidityPool(terms.pool).onRepayment(gross);
        }

        emit InstallmentPaid(idx, gross, fee, recipientAmount);

        if (installmentsPaid == n) {
            state = State.Completed;
            uint256 collateral = terms.collateralAmount;
            IERC20(terms.token).safeTransfer(terms.buyer, collateral);
            emit Completed(terms.buyer, collateral);
        }
    }

    /// @notice Trigger default if the next installment is past due + grace.
    function triggerDefault() external inState(State.Active) {
        uint256 due = scheduleStart + uint256(installmentsPaid + 1) * terms.installmentPeriod;
        if (block.timestamp <= due + terms.gracePeriod) revert NoInstallmentOverdue();
        state = State.Defaulted;
        emit Defaulted(msg.sender, installmentsPaid);
    }

    /// @notice Distribute collateral after default. Direct mode: seller gets remaining principal
    ///         plus the default penalty. Upfront mode: the pool (which already paid the seller)
    ///         gets the remaining receivable plus the penalty. Buyer keeps the surplus either way.
    function settle() external nonReentrant inState(State.Defaulted) {
        uint256 remaining = terms.principal - totalPaidGross;
        uint256 penalty = (remaining * terms.defaultPenaltyBps) / BPS_DENOMINATOR;
        state = State.Settled;
        bool upfront = terms.payoutMode == PAYOUT_UPFRONT;
        address recipient = upfront ? terms.pool : terms.seller;
        (uint256 recipientNet, uint256 buyerRefund) = _liquidate(recipient, remaining, penalty);
        if (upfront) {
            ILiquidityPool(terms.pool).onRepayment(remaining);
        }
        emit Settled(recipient, recipientNet, terms.buyer, buyerRefund);
    }

    /// @notice Cancel a Pending escrow: either party anytime, or anyone after the deadline.
    function cancel() external inState(State.Pending) {
        if (
            msg.sender != terms.buyer &&
            msg.sender != terms.seller &&
            block.timestamp <= terms.activationDeadline
        ) {
            revert InvalidParams("not authorized to cancel pre-deadline");
        }
        state = State.Cancelled;
        emit Cancelled(msg.sender);
    }

    /// @dev Pays `recipient` `owed + penalty` from the collateral (capped). Platform fee applies
    ///      only in Direct mode (in Upfront mode the platform was paid from the discount).
    ///      Remainder to the buyer. Caller must set the terminal state first.
    function _liquidate(address recipient, uint256 owed, uint256 penalty)
        internal
        returns (uint256 recipientNet, uint256 buyerRefund)
    {
        uint256 collateral = terms.collateralAmount;
        uint256 gross = owed + penalty;
        if (gross > collateral) gross = collateral;
        uint256 fee = terms.payoutMode == PAYOUT_UPFRONT ? 0 : (gross * terms.platformFeeBps) / BPS_DENOMINATOR;
        recipientNet = gross - fee;
        buyerRefund = collateral - gross;

        IERC20 token = IERC20(terms.token);
        if (recipientNet > 0) token.safeTransfer(recipient, recipientNet);
        if (fee > 0) token.safeTransfer(terms.platformFeeRecipient, fee);
        if (buyerRefund > 0) token.safeTransfer(terms.buyer, buyerRefund);
    }

    // ---------- views ----------

    function nextInstallmentDue() external view returns (uint256) {
        if (state != State.Active) return 0;
        return scheduleStart + uint256(installmentsPaid + 1) * terms.installmentPeriod;
    }

    function remainingPrincipal() external view returns (uint256) {
        return terms.principal - totalPaidGross;
    }

    /// @notice True when the next installment is past due + grace and default can be triggered.
    function isOverdue() external view returns (bool) {
        if (state != State.Active) return false;
        uint256 due = scheduleStart + uint256(installmentsPaid + 1) * terms.installmentPeriod;
        return block.timestamp > due + terms.gracePeriod;
    }

    /// @notice True when the delivery window expired unconfirmed (cancelDelivery is callable).
    function isDeliveryExpired() external view returns (bool) {
        return state == State.AwaitingDelivery && block.timestamp > deliveryDeadline;
    }
}
