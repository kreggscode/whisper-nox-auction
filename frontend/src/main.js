import { createViemHandleClient } from "@iexec-nox/handle";
import { createPublicClient, createWalletClient, custom } from "viem";

import { DEFAULT_CONTRACT, SEPOLIA, WHISPER_ABI, WHISPER_BYTECODE } from "./config.js";

const $ = (id) => document.getElementById(id);

const state = {
  address: null,
  account: null,
  handleClient: null,
  publicClient: null,
  walletClient: null,
  contract: null,
  contractAddress: DEFAULT_CONTRACT,
  closed: false,
  deadline: 0n,
};

const connectBtn = $("connectBtn");
const chainBadge = $("chainBadge");
const deployBtn = $("deployBtn");
const contractInput = $("contractInput");
const loadBtn = $("loadBtn");
const bidInput = $("bidInput");
const bidBtn = $("bidBtn");
const peekBtn = $("peekBtn");
const closeBtn = $("closeBtn");
const verifyBtn = $("verifyBtn");
const revealBox = $("revealBox");
const statBids = $("statBids");
const statDeadline = $("statDeadline");
const statState = $("statState");

function setReveal(text, isErr = false) {
  revealBox.textContent = text;
  revealBox.classList.toggle("err", isErr);
}

function log(msg) {
  $("bidStatus").textContent = msg;
}

function fmtTime(unix) {
  const diff = Number(unix * 1000n - BigInt(Date.now()));
  if (diff <= 0) return "ended";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return h ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
}

function renderStats() {
  statDeadline.textContent = state.deadline ? fmtTime(state.deadline) : "—";
  statState.textContent = state.closed ? "revealed" : "bidding open";
}

async function ensureNetwork() {
  if (state.walletClient) return;
  if (!window.ethereum) throw new Error("No wallet detected. Install MetaMask.");
  state.walletClient = createWalletClient({
    chain: SEPOLIA,
    transport: custom(window.ethereum),
  });
  const [account] = await state.walletClient.getAddresses();
  state.account = account;
  const chainId = await state.walletClient.getChainId();
  if (chainId !== SEPOLIA.id) {
    try {
      await state.walletClient.switchChain({ id: SEPOLIA.id });
    } catch (e) {
      if (e?.code === 4902) {
        await state.walletClient.addChain({ chain: SEPOLIA });
      } else throw e;
    }
  }
  state.publicClient = createPublicClient({
    chain: SEPOLIA,
    transport: custom(window.ethereum),
  });
  state.handleClient = await createViemHandleClient(state.walletClient);
  chainBadge.textContent = "Sepolia";
  chainBadge.classList.add("ok");
  connectBtn.textContent = account.slice(0, 6) + "…" + account.slice(-4);
}

async function loadContract(address) {
  if (!state.publicClient) await ensureNetwork();
  const target = (address || contractInput.value.trim() || DEFAULT_CONTRACT).toLowerCase();
  if (!target.startsWith("0x") || target.length !== 42) throw new Error("Enter a valid 0x… address.");
  state.contractAddress = target;
  state.contract = {
    address: target,
    abi: WHISPER_ABI,
  };
  const [owner, bidCount, deadline, closed] = await Promise.all([
    state.publicClient.readContract({ ...state.contract, functionName: "owner" }),
    state.publicClient.readContract({ ...state.contract, functionName: "bidCount" }),
    state.publicClient.readContract({ ...state.contract, functionName: "deadline" }),
    state.publicClient.readContract({ ...state.contract, functionName: "closed" }),
  ]);
  state.closed = closed;
  state.deadline = deadline;
  statBids.textContent = String(bidCount);
  renderStats();
  $("contractMeta").textContent = `Auction ${target} · owner ${String(owner).slice(0, 6)}… · ${bidCount} bids · ${closed ? "closed" : "open"}`;
}

connectBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    if (DEFAULT_CONTRACT) await loadContract();
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

loadBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    await loadContract();
    setReveal(`Loaded auction ${state.contractAddress}`);
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

deployBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    log("Deploying a new WhisperAuction (deadline = now + 24h)…");
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 24 * 60 * 60);
    const hash = await state.walletClient.deployContract({
      abi: WHISPER_ABI,
      bytecode: WHISPER_BYTECODE,
      args: [deadline],
      account: state.account,
      chain: SEPOLIA,
    });
    log(`Deploy tx sent: ${hash} — waiting for confirmation…`);
    const receipt = await state.publicClient.waitForTransactionReceipt({ hash });
    contractInput.value = receipt.contractAddress;
    await loadContract();
    log(`✅ New auction live at ${receipt.contractAddress}`);
    setReveal(`New WhisperAuction deployed on Sepolia.\nAddress: ${receipt.contractAddress}\nDeadline: in 24h\nTx: ${hash}`);
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

bidBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    if (!state.contract) await loadContract();
    const amount = BigInt(bidInput.value || "0");
    if (amount <= 0n) throw new Error("Enter a bid amount.");
    if (state.closed) throw new Error("Auction is already closed.");
    if (state.deadline && state.deadline * 1000n < BigInt(Date.now()))
      throw new Error("Auction deadline has passed.");

    log("Encrypting your bid off-chain… (nothing readable is ever put on-chain)");
    const enc = await state.handleClient.encryptInput(amount, "uint256", state.contractAddress);
    log("Submitting the encrypted bid handle + proof…");
    const tx = await state.walletClient.writeContract({
      ...state.contract,
      functionName: "bid",
      args: [enc.handle, enc.handleProof],
      account: state.account,
      chain: SEPOLIA,
    });
    log(`Transaction sent: ${tx}`);

    // wait for confirmation + refresh stats
    await state.publicClient.waitForTransactionReceipt({ hash: tx });
    await loadContract();
    log(`✅ Bid sealed (tx ${tx.slice(0, 10)}…). Nobody can read it.`);
    setReveal(`Bid encrypted & sealed.\nHandle: ${enc.handle}\nTx: ${tx}`);
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

peekBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    if (!state.contract) await loadContract();
    const handle = await state.publicClient.readContract({ ...state.contract, functionName: "highestBid" });
    const { value } = await state.handleClient.decrypt(handle);
    setReveal(`Highest sealed bid (only the owner can decrypt this):\n${value} wei  ·  handle ${handle}`);
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

closeBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    if (!state.contract) await loadContract();
    log("Closing the auction and revealing the winning amount publicly…");
    const tx = await state.walletClient.writeContract({
      ...state.contract,
      functionName: "closeAndReveal",
      account: state.account,
      chain: SEPOLIA,
    });
    await state.publicClient.waitForTransactionReceipt({ hash: tx });
    await loadContract();
    log(`✅ Auction closed (tx ${tx.slice(0, 10)}…).`);
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

verifyBtn.addEventListener("click", async () => {
  try {
    await ensureNetwork();
    if (!state.contract) await loadContract();
    const handle = await state.publicClient.readContract({ ...state.contract, functionName: "highestBid" });
    const { value, decryptionProof } = await state.handleClient.publicDecrypt(handle);
    setReveal(
      `Revealed winning bid (publicly verifiable, no ACL):\n${value} wei\n\nProof: ${decryptionProof}`
    );
  } catch (e) {
    setReveal(`⚠ ${e.message}`, true);
  }
});

(async () => {
  if (contractInput.value) {
    try { await loadContract(); } catch { /* wait for connect */ }
  }
})();
