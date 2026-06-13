/**
 * Generates a throwaway TESTNET deploy wallet.
 * - Writes PRIVATE_KEY into packages/contracts/.env (creates the file if missing).
 * - Never prints the private key — only the public address.
 * - If .env already has a PRIVATE_KEY, it is kept and only the address/balance is shown.
 *
 * Run: npx ts-node scripts/dev-wallet.ts
 */
import { Wallet, JsonRpcProvider, formatEther } from "ethers";
import * as fs from "fs";
import * as path from "path";

const RPC = process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org";
const envPath = path.join(__dirname, "..", ".env");

async function main() {
  let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  let pk = /^PRIVATE_KEY=(0x[0-9a-fA-F]{64})/m.exec(env)?.[1];

  if (!pk) {
    const wallet = Wallet.createRandom();
    pk = wallet.privateKey;
    if (/^PRIVATE_KEY=.*$/m.test(env)) {
      env = env.replace(/^PRIVATE_KEY=.*$/m, `PRIVATE_KEY=${pk}`);
    } else {
      env = `PRIVATE_KEY=${pk}\n` + env;
    }
    fs.writeFileSync(envPath, env);
    console.log("✔ Nueva wallet de TESTNET generada y guardada en packages/contracts/.env");
    console.log("  (la clave privada NO se muestra; vive solo en ese archivo — está gitignoreado)");
  } else {
    console.log("✔ Ya existe una PRIVATE_KEY en .env — la uso.");
  }

  const wallet = new Wallet(pk);
  console.log(`\nDirección de deploy:  ${wallet.address}`);

  try {
    const provider = new JsonRpcProvider(RPC);
    const bal = await provider.getBalance(wallet.address);
    console.log(`Balance Base Sepolia: ${formatEther(bal)} ETH`);
    if (bal === 0n) {
      console.log("\n→ Fondeala con un faucet (ver instrucciones) y volvé a correr este script para verificar.");
    } else {
      console.log("\n→ Hay fondos. Listo para: npm run deploy:baseSepolia");
    }
  } catch {
    console.log("(no pude consultar el balance — revisá conexión/RPC)");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
