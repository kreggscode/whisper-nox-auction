import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { nox } from "@iexec-nox/nox-hardhat-plugin";
import { waitForHandleResolved } from "../utils/handle-gateway.js";

describe("WhisperAuction end-to-end", () => {
  it(
    "keeps the highest sealed bid encrypted, regardless of submission order",
    { timeout: 180_000 },
    async () => {
      const { viem } = await nox.connect();
      const publicClient = await viem.getPublicClient();

      const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 60);
      const auction = await viem.deployContract("WhisperAuction", [deadline]);

      for (const bidValue of [120n, 250n, 90n]) {
        const enc = await nox.encryptInput(bidValue, "uint256", auction.address);
        const tx = await auction.write.bid([enc.handle, enc.handleProof]);
        await publicClient.waitForTransactionReceipt({ hash: tx });
      }

      assert.equal(await auction.read.bidCount(), 3n);

      const highestHandle = (await auction.read.highestBid()) as `0x${string}`;
      await waitForHandleResolved(highestHandle);

      const { value } = await nox.decrypt(highestHandle);
      assert.equal(value, 250n);
    },
  );

  it(
    "reveals the winning bid to everyone after the deadline",
    { timeout: 180_000 },
    async () => {
      const { viem } = await nox.connect();
      const publicClient = await viem.getPublicClient();

      const deadline = BigInt(Math.floor(Date.now() / 1000) + 10);
      const auction = await viem.deployContract("WhisperAuction", [deadline]);

      for (const bidValue of [120n, 250n]) {
        const enc = await nox.encryptInput(bidValue, "uint256", auction.address);
        const tx = await auction.write.bid([enc.handle, enc.handleProof]);
        await publicClient.waitForTransactionReceipt({ hash: tx });
      }

      // Wait past the deadline, then the owner can close and reveal.
      await new Promise((r) => setTimeout(r, 11_000));
      const closeTx = await auction.write.closeAndReveal();
      await publicClient.waitForTransactionReceipt({ hash: closeTx });

      const highestHandle = (await auction.read.highestBid()) as `0x${string}`;
      await waitForHandleResolved(highestHandle);

      const { value } = await nox.publicDecrypt(highestHandle);
      assert.equal(value, 250n);
      assert.equal(await auction.read.closed(), true);
    },
  );

  it("blocks closing before the deadline", { timeout: 180_000 }, async () => {
    const { viem } = await nox.connect();
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 60);
    const auction = await viem.deployContract("WhisperAuction", [deadline]);
    await assert.rejects(auction.write.closeAndReveal());
  });

  it("rejects bids after closing", { timeout: 180_000 }, async () => {
    const { viem } = await nox.connect();
    const publicClient = await viem.getPublicClient();

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 10);
    const auction = await viem.deployContract("WhisperAuction", [deadline]);

    const first = await nox.encryptInput(100n, "uint256", auction.address);
    const firstTx = await auction.write.bid([first.handle, first.handleProof]);
    await publicClient.waitForTransactionReceipt({ hash: firstTx });

    await new Promise((r) => setTimeout(r, 11_000));
    const closeTx = await auction.write.closeAndReveal();
    await publicClient.waitForTransactionReceipt({ hash: closeTx });

    const late = await nox.encryptInput(200n, "uint256", auction.address);
    await assert.rejects(auction.write.bid([late.handle, late.handleProof]));
  });

  it("records the deployer as the owner", async () => {
    const { viem } = await nox.connect();
    const [walletClient] = await viem.getWalletClients();

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 60);
    const auction = await viem.deployContract("WhisperAuction", [deadline]);
    const owner = (await auction.read.owner()) as `0x${string}`;

    assert.equal(
      owner.toLowerCase(),
      walletClient.account.address.toLowerCase(),
    );
  });
});
