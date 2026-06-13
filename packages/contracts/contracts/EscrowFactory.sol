// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {InstallmentEscrow} from "./InstallmentEscrow.sol";

/// @title EscrowFactory — deploys minimal-proxy clones of InstallmentEscrow per operation.
/// @notice Keeps a registry of deployed escrows. Owner controls the default platform fee recipient
///         and the implementation address. Each operation can override the fee recipient (e.g. for B2B
///         partners that want fees routed to their own treasury).
contract EscrowFactory is Ownable {
    address public implementation;
    address public defaultFeeRecipient;
    uint16 public defaultFeeBps;
    address public defaultArbiter;

    address[] public escrows;
    mapping(address => bool) public isEscrow;

    event ImplementationUpdated(address indexed previous, address indexed current);
    event DefaultsUpdated(address indexed feeRecipient, uint16 feeBps);
    event EscrowCreated(
        address indexed escrow,
        address indexed buyer,
        address indexed seller,
        address token,
        uint256 principal,
        uint16 numInstallments
    );

    error ZeroAddress();

    constructor(address _implementation, address _defaultFeeRecipient, uint16 _defaultFeeBps)
        Ownable(msg.sender)
    {
        if (_implementation == address(0)) revert ZeroAddress();
        implementation = _implementation;
        defaultFeeRecipient = _defaultFeeRecipient;
        defaultFeeBps = _defaultFeeBps;
        defaultArbiter = msg.sender;
    }

    function setDefaultArbiter(address arbiter) external onlyOwner {
        if (arbiter == address(0)) revert ZeroAddress();
        defaultArbiter = arbiter;
    }

    function setImplementation(address impl) external onlyOwner {
        if (impl == address(0)) revert ZeroAddress();
        emit ImplementationUpdated(implementation, impl);
        implementation = impl;
    }

    function setDefaults(address feeRecipient, uint16 feeBps) external onlyOwner {
        defaultFeeRecipient = feeRecipient;
        defaultFeeBps = feeBps;
        emit DefaultsUpdated(feeRecipient, feeBps);
    }

    /// @notice Create a new escrow operation. The caller passes the full Terms; the factory clones
    ///         the implementation and calls initialize. The fee recipient/bps default to the factory's
    ///         configured values if the caller passes address(0)/0 respectively.
    function createEscrow(InstallmentEscrow.Terms calldata t) external returns (address escrow) {
        escrow = Clones.clone(implementation);

        InstallmentEscrow.Terms memory effective = t;
        // If caller passes a zero fee recipient, both fee fields fall back to factory defaults.
        // This makes "zero fee" expressible by passing a non-zero recipient and bps=0.
        if (effective.platformFeeRecipient == address(0)) {
            effective.platformFeeRecipient = defaultFeeRecipient;
            effective.platformFeeBps = defaultFeeBps;
        }
        if (effective.arbiter == address(0)) {
            effective.arbiter = defaultArbiter;
        }

        // msg.sender is the operation creator: seller-created ops carry implicit seller consent.
        InstallmentEscrow(escrow).initialize(effective, msg.sender);

        escrows.push(escrow);
        isEscrow[escrow] = true;

        emit EscrowCreated(escrow, effective.buyer, effective.seller, effective.token, effective.principal, effective.numInstallments);
    }

    function escrowsLength() external view returns (uint256) {
        return escrows.length;
    }
}
