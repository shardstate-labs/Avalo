import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Network: ${network.name} (chainId ${(await ethers.provider.getNetwork()).chainId})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance:  ${ethers.formatEther(balance)} ETH`);

  const feeRecipient = process.env.DEFAULT_FEE_RECIPIENT || deployer.address;
  const feeBps = parseInt(process.env.DEFAULT_FEE_BPS || "150", 10);

  console.log(`\nDefault fee recipient: ${feeRecipient}`);
  console.log(`Default fee bps:       ${feeBps}`);

  console.log("\nDeploying InstallmentEscrow (implementation)...");
  const Impl = await ethers.getContractFactory("InstallmentEscrow");
  const impl = await Impl.deploy();
  await impl.waitForDeployment();
  const implAddr = await impl.getAddress();
  console.log(`  → ${implAddr}`);

  console.log("\nDeploying EscrowFactory...");
  const Factory = await ethers.getContractFactory("EscrowFactory");
  const factory = await Factory.deploy(implAddr, feeRecipient, feeBps);
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log(`  → ${factoryAddr}`);

  const usdc = process.env.USDC_ADDRESS;
  let poolAddr = "";
  if (usdc) {
    console.log("\nDeploying LiquidityPool (upfront mode)...");
    const Pool = await ethers.getContractFactory("LiquidityPool");
    const poolPlatformShare = parseInt(process.env.POOL_PLATFORM_SHARE_BPS || "2000", 10);
    const pool = await Pool.deploy(usdc, factoryAddr, feeRecipient, poolPlatformShare);
    await pool.waitForDeployment();
    poolAddr = await pool.getAddress();
    console.log(`  → ${poolAddr}`);
  } else {
    console.log("\nUSDC_ADDRESS not set — skipping LiquidityPool deploy.");
  }

  const deployments = {
    pool: poolAddr,
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployer: deployer.address,
    implementation: implAddr,
    factory: factoryAddr,
    defaultFeeRecipient: feeRecipient,
    defaultFeeBps: feeBps,
    timestamp: new Date().toISOString(),
  };

  const outDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${network.name}.json`);
  fs.writeFileSync(outFile, JSON.stringify(deployments, null, 2));
  console.log(`\nWrote ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
