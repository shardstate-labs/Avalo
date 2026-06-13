// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IEscrowRegistry {
    function isEscrow(address) external view returns (bool);
}

/// @title LiquidityPool — funds the seller's "cobro al contado" (upfront payout) mode.
/// @notice On-chain factoring of P2P installment receivables. LPs deposit the asset (USDC);
///         when a buyer confirms delivery on an Upfront-mode escrow, the pool pays the seller
///         `principal - discount` immediately and takes over the receivable: the buyer's
///         installments flow to the pool until the principal is repaid.
///
///         With same-token collateral (aval >= principal, locked in the escrow BEFORE the pool
///         pays a cent) the receivable is fully secured: on default the escrow liquidates the
///         collateral straight to the pool. The pool carries no credit risk — only smart
///         contract risk — which is what lets the seller's discount stay tiny compared to
///         traditional LatAm factoring.
///
///         Revenue split: the seller's discount is the pool's gross profit; the platform takes
///         `platformShareBps` of each discount, the rest accrues to LP share price.
contract LiquidityPool is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;
    IEscrowRegistry public registry;          // EscrowFactory — authenticates escrows
    address public platformFeeRecipient;
    uint16 public platformShareBps;            // platform's cut of each discount (max 50%)

    uint256 public totalShares;
    uint256 public outstanding;                // receivables not yet repaid
    mapping(address => uint256) public shares;

    uint16 public constant MAX_PLATFORM_SHARE_BPS = 5000;
    uint16 public constant BPS = 10000;

    event Deposited(address indexed lp, uint256 assets, uint256 sharesMinted);
    event Withdrawn(address indexed lp, uint256 assets, uint256 sharesBurned);
    event Funded(address indexed escrow, address indexed seller, uint256 principal, uint256 discount, uint256 platformCut);
    event RepaymentCleared(address indexed escrow, uint256 receivableCleared);
    event RegistryUpdated(address indexed registry);
    event PlatformUpdated(address indexed recipient, uint16 shareBps);

    error NotEscrow();
    error ZeroAmount();
    error InsufficientLiquidity();
    error ShareTooHigh();

    constructor(IERC20 _asset, address _registry, address _platformFeeRecipient, uint16 _platformShareBps)
        Ownable(msg.sender)
    {
        if (_platformShareBps > MAX_PLATFORM_SHARE_BPS) revert ShareTooHigh();
        asset = _asset;
        registry = IEscrowRegistry(_registry);
        platformFeeRecipient = _platformFeeRecipient;
        platformShareBps = _platformShareBps;
    }

    // ---------- admin ----------

    function setRegistry(address _registry) external onlyOwner {
        registry = IEscrowRegistry(_registry);
        emit RegistryUpdated(_registry);
    }

    function setPlatform(address recipient, uint16 shareBps) external onlyOwner {
        if (shareBps > MAX_PLATFORM_SHARE_BPS) revert ShareTooHigh();
        platformFeeRecipient = recipient;
        platformShareBps = shareBps;
        emit PlatformUpdated(recipient, shareBps);
    }

    // ---------- accounting ----------

    /// @notice Idle liquidity (deployable right now).
    function idle() public view returns (uint256) {
        return asset.balanceOf(address(this));
    }

    /// @notice Total pool value: idle cash + receivables in flight.
    function totalAssets() public view returns (uint256) {
        return idle() + outstanding;
    }

    /// @notice Current value of one LP's position.
    function assetsOf(address lp) external view returns (uint256) {
        if (totalShares == 0) return 0;
        return (shares[lp] * totalAssets()) / totalShares;
    }

    // ---------- LP flows ----------

    function deposit(uint256 amount) external nonReentrant returns (uint256 minted) {
        if (amount == 0) revert ZeroAmount();
        uint256 ta = totalAssets();
        minted = totalShares == 0 ? amount : (amount * totalShares) / ta;
        if (minted == 0) revert ZeroAmount();
        totalShares += minted;
        shares[msg.sender] += minted;
        asset.safeTransferFrom(msg.sender, address(this), amount);
        emit Deposited(msg.sender, amount, minted);
    }

    /// @notice Withdraw by burning shares. Only idle liquidity is withdrawable — receivables
    ///         unlock as buyers repay their installments.
    function withdraw(uint256 shareAmount) external nonReentrant returns (uint256 amount) {
        if (shareAmount == 0 || shareAmount > shares[msg.sender]) revert ZeroAmount();
        amount = (shareAmount * totalAssets()) / totalShares;
        if (amount > idle()) revert InsufficientLiquidity();
        shares[msg.sender] -= shareAmount;
        totalShares -= shareAmount;
        asset.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount, shareAmount);
    }

    // ---------- escrow flows (authenticated via factory registry) ----------

    /// @notice Called by an Upfront-mode escrow at delivery confirmation. Pays the seller
    ///         `principal - discount` now, takes the receivable for `principal`, and routes
    ///         the platform's share of the discount.
    function fund(address seller, uint256 principal, uint256 discount) external nonReentrant {
        if (!registry.isEscrow(msg.sender)) revert NotEscrow();
        uint256 sellerNet = principal - discount;
        uint256 platformCut = (discount * platformShareBps) / BPS;
        if (idle() < sellerNet + platformCut) revert InsufficientLiquidity();

        outstanding += principal;
        asset.safeTransfer(seller, sellerNet);
        if (platformCut > 0) asset.safeTransfer(platformFeeRecipient, platformCut);

        emit Funded(msg.sender, seller, principal, discount, platformCut);
    }

    /// @notice Called by the escrow whenever part of the receivable is cleared — an installment
    ///         arrived, or the collateral was liquidated toward the pool.
    function onRepayment(uint256 receivableCleared) external {
        if (!registry.isEscrow(msg.sender)) revert NotEscrow();
        outstanding = receivableCleared >= outstanding ? 0 : outstanding - receivableCleared;
        emit RepaymentCleared(msg.sender, receivableCleared);
    }
}
