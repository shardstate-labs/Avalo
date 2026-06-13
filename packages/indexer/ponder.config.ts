import { createConfig, factory } from "@ponder/core";
import { http, parseAbiItem } from "viem";
import { EscrowFactoryAbi } from "./abis/EscrowFactory.abi";
import { InstallmentEscrowAbi } from "./abis/InstallmentEscrow.abi";

const FACTORY_ADDRESS = (process.env.FACTORY_ADDRESS_BASE_SEPOLIA ?? "0x0000000000000000000000000000000000000000") as `0x${string}`;
const FACTORY_START_BLOCK = Number(process.env.FACTORY_START_BLOCK_BASE_SEPOLIA ?? 0);

export default createConfig({
  networks: {
    baseSepolia: {
      chainId: 84532,
      transport: http(process.env.PONDER_RPC_URL_84532),
    },
  },
  contracts: {
    EscrowFactory: {
      network: "baseSepolia",
      abi: EscrowFactoryAbi,
      address: FACTORY_ADDRESS,
      startBlock: FACTORY_START_BLOCK,
    },
    InstallmentEscrow: {
      network: "baseSepolia",
      abi: InstallmentEscrowAbi,
      // Index every escrow that the factory deploys (child factory pattern).
      address: factory({
        address: FACTORY_ADDRESS,
        event: parseAbiItem("event EscrowCreated(address indexed escrow, address indexed buyer, address indexed seller, address token, uint256 principal, uint16 numInstallments)"),
        parameter: "escrow",
      }),
      startBlock: FACTORY_START_BLOCK,
    },
  },
});
