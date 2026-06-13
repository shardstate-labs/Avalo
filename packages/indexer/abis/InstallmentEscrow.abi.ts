export const InstallmentEscrowAbi = [
  {
    type: "event",
    name: "SellerAccepted",
    inputs: [{ name: "seller", type: "address", indexed: true }],
  },
  {
    type: "event",
    name: "Deposited",
    inputs: [
      { name: "buyer", type: "address", indexed: true },
      { name: "collateralAmount", type: "uint256", indexed: false },
      { name: "deliveryDeadline", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DeliveryExtended",
    inputs: [{ name: "newDeadline", type: "uint256", indexed: false }],
  },
  {
    type: "event",
    name: "DeliveryConfirmed",
    inputs: [
      { name: "buyer", type: "address", indexed: true },
      { name: "scheduleStart", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DeliveryCancelled",
    inputs: [
      { name: "by", type: "address", indexed: true },
      { name: "refunded", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DisputeOpened",
    inputs: [
      { name: "seller", type: "address", indexed: true },
      { name: "proofHash", type: "bytes32", indexed: false },
    ],
  },
  {
    type: "event",
    name: "DisputeResolved",
    inputs: [
      { name: "arbiter", type: "address", indexed: true },
      { name: "sellerWon", type: "bool", indexed: false },
      { name: "sellerPayout", type: "uint256", indexed: false },
      { name: "buyerRefund", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "InstallmentPaid",
    inputs: [
      { name: "index", type: "uint16", indexed: true },
      { name: "grossAmount", type: "uint256", indexed: false },
      { name: "feeAmount", type: "uint256", indexed: false },
      { name: "sellerAmount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Completed",
    inputs: [
      { name: "buyer", type: "address", indexed: true },
      { name: "collateralReturned", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Defaulted",
    inputs: [
      { name: "by", type: "address", indexed: true },
      { name: "atInstallmentIndex", type: "uint16", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Settled",
    inputs: [
      { name: "seller", type: "address", indexed: true },
      { name: "sellerPayout", type: "uint256", indexed: false },
      { name: "buyer", type: "address", indexed: true },
      { name: "buyerRefund", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Cancelled",
    inputs: [{ name: "by", type: "address", indexed: true }],
  },
] as const;
