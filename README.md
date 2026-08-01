# Whisper — Confidential Sealed-Bid Auctions on iExec Nox

**WTF Hackathon Summer Edition · Team kreg9**

Whisper runs a **sealed-bid auction on encrypted data**. Every bid is encrypted
off-chain with the [iExec Nox](https://docs.iex.ec/nox-protocol/) SDK and only
ever *compared* inside an Intel TDX Trusted Execution Environment — so:

- **No one** — not the auctioneer, not other bidders, not MEV bots, not the
  chain itself — can read any bid while the auction is live.
- The auctioneer can privately **peek** at the leading bid, and after the
  deadline **reveals the winning amount publicly** with a verifiable proof.
- All **losing bids stay encrypted forever**.

Public auction primitives leak everything and invite front-running, bid
sniping and collusion. Whisper keeps the composability of a normal on-chain
auction but removes the transparency that makes auctions gameable — the
"privacy at the core" ask of the WTF challenge, applied to a classic
open-source primitive.

## Architecture

```
frontend/   Vite + viem + @iexec-nox/handle (dApp UI)
contracts/  WhisperAuction.sol (confidential sealed-bid auction)
test/       end-to-end tests (encrypt -> transact -> decrypt in a TEE)
scripts/    deploy-sepolia.ts
```

- **Handle** — a 32-byte pointer to encrypted data stored off-chain.
- **ACL** — only the owner may decrypt `highestBid` while bidding is open.
- **TEE** — `Nox.gt` / `Nox.select` compare ciphertext inside a TDX enclave.
- **Public reveal** — `closeAndReveal()` calls `Nox.allowPublicDecryption`,
  then anyone reads the winner's amount with a `decryptionProof`.

## Deployed

Ethereum Sepolia (`11155111`) — **WhisperAuction**:
`0x...` *(fill in from deployment output)*

- NoxCompute: `0x24ef36ec5b626d7dcd09a98f3083c2758f0f77bf`
- Handle Gateway: `https://gateway-testnets.noxprotocol.dev`

## Run locally

Prerequisites: Node.js 22+, Docker (the Nox plugin runs the offchain stack in
containers for tests).

```bash
npm install
npx hardhat compile
npm test                  # boots local Nox stack, runs TEE e2e tests
```

## Deploy to Sepolia

```bash
cp .env.example .env      # set SEPOLIA_RPC_URL + PRIVATE_KEY (funded)
npx hardhat run scripts/deploy-sepolia.ts --network sepolia
```

Then paste the returned address into `frontend/src/config.js`
(`DEFAULT_CONTRACT`).

## Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
npm run build             # production bundle in frontend/dist
```

Features: connect MetaMask, load an auction, place a sealed bid (encrypted
off-chain), owner peek / close & reveal, and public verification of the
revealed amount.

## Feedback on iExec tools

See [`feedback.md`](feedback.md).

## License

MIT
