const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("[Hardhat] Deploying GroundWorkTaskLedger with:", deployer.address);

  const Factory = await ethers.getContractFactory("GroundWorkTaskLedger");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("[Hardhat] Contract deployed at:", address);

  // Write env vars to shared volume so NestJS can pick them up
  const sharedDir = "/shared";
  if (!fs.existsSync(sharedDir)) fs.mkdirSync(sharedDir, { recursive: true });

  // Hardhat node account #0 private key (deterministic, always the same)
  const deployerPrivateKey =
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

  const envContent = [
    `BLOCKCHAIN_RPC_URL=http://hardhat:8545`,
    `BLOCKCHAIN_CONTRACT_ADDRESS=${address}`,
    `BLOCKCHAIN_PRIVATE_KEY=${deployerPrivateKey}`,
    `BLOCKCHAIN_DEPLOYER_ADDRESS=${deployer.address}`,
    `BLOCKCHAIN_NETWORK=hardhat-local`,
  ].join("\n");

  fs.writeFileSync(`${sharedDir}/blockchain.env`, envContent);
  console.log("[Hardhat] Wrote blockchain.env to /shared");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
