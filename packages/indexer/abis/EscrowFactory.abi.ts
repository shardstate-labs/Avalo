export const EscrowFactoryAbi = [
  {
    type: "event",
    name: "EscrowCreated",
    inputs: [
      { name: "escrow", type: "address", indexed: true },
      { name: "buyer", type: "address", indexed: true },
      { name: "seller", type: "address", indexed: true },
      { name: "token", type: "address", indexed: false },
      { name: "principal", type: "uint256", indexed: false },
      { name: "numInstallments", type: "uint16", indexed: false },
    ],
  },
] as const;
