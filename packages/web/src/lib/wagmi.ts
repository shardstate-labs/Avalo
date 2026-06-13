import { createConfig, http } from "wagmi";
import { createWalletClient, custom, type Address, type WalletClient } from "viem";
import { baseSepolia, base, arbitrumSepolia, hardhat } from "wagmi/chains";
import { injected } from "wagmi/connectors";

const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 84532);
const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL;

const chainMap = {
  [baseSepolia.id]: baseSepolia,
  [base.id]: base,
  [arbitrumSepolia.id]: arbitrumSepolia,
  [hardhat.id]: hardhat,
} as const;

const chain = chainMap[chainId as keyof typeof chainMap] ?? baseSepolia;

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: [injected()],
  // Key is computed from the env-selected chain; TS can't narrow it to the tuple's literal id.
  transports: { [chain.id]: http(rpcUrl) } as Record<typeof chain.id, ReturnType<typeof http>>,
});

export const activeChain = chain;

export const factoryAddress = (process.env.NEXT_PUBLIC_FACTORY_ADDRESS ??
  "0x0000000000000000000000000000000000000000") as `0x${string}`;

export const poolAddress = (process.env.NEXT_PUBLIC_POOL_ADDRESS ??
  "0x0000000000000000000000000000000000000000") as `0x${string}`;

/**
 * Fallback signer built straight from the injected provider (MetaMask).
 * wagmi's useWalletClient can return undefined after dev hot-reloads corrupt its
 * connector state; this bypasses wagmi entirely for write operations.
 */
export function fallbackWalletClient(account: Address): WalletClient | null {
  let eth = typeof window !== "undefined" ? (window as any).ethereum : undefined;
  if (!eth) return null;
  // Multiple injected wallets (MetaMask + Phantom etc.) expose a providers array —
  // prefer MetaMask explicitly so Phantom's interceptor doesn't hijack the call.
  if (Array.isArray(eth.providers)) {
    eth = eth.providers.find((p: any) => p.isMetaMask) ?? eth.providers[0];
  }
  return createWalletClient({ chain: activeChain, transport: custom(eth), account });
}
