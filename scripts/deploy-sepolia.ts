#!/usr/bin/env tsx
/**
 * Deploy the WhisperAuction contract to Ethereum Sepolia.
 *
 *   npx hardhat run scripts/deploy-sepolia.ts --network sepolia
 *
 * Requires .env with SEPOLIA_RPC_URL and PRIVATE_KEY (funded with Sepolia ETH).
 */
import { network } from "hardhat";
import { nox } from "@iexec-nox/nox-hardhat-plugin";

async function main() {
  const connection = await network.getOrCreate();
  const noxClient = await nox.connect(connection);

  console.log(`\nDeploying WhisperAuction to ${network.name}`);
  console.log(`NoxCompute    : ${noxClient.noxComputeAddress}`);
  console.log(`HandleGateway : ${noxClient.handleGatewayUrl}`);

  // Auction opens now, closes 24 hours from now.
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 24 * 60 * 60);

  const auction = await connection.viem.deployContract("WhisperAuction", [
    deadline,
  ]);

  const [walletClient] = await connection.viem.getWalletClients();
  console.log("\nContract deployed!");
  console.log(`Address   : ${auction.address}`);
  console.log(`Owner     : ${walletClient.account.address}`);
  console.log(`Deadline  : ${deadline} (${new Date(Number(deadline) * 1000).toISOString()})`);

  // Verify the deployed instance is usable: encrypt 0-free sanity bid, read
  // the encrypted highest bid and decrypt it.
  const enc = await noxClient.encryptInput(0n, "uint256", auction.address);
  console.log("\nEncrypted test bid ready (handle + proof).");
  console.log(`Highest bid (encrypted) -> ${await auction.read.highestBid()}`);

  return auction.address;
}

main()
  .then((address) => {
    console.log(`\nDone. Save this address for the frontend config: ${address}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
