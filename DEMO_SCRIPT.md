# Whisper — Demo video script (max 4:00)

Record with OBS / Loom, screen + mic, 1080p. Open the live dApp on Sepolia.

---

**[0:00–0:25] Hook — the problem**
- "Auctions are public by design. That leaks every bid to the world, and MEV
  bots and competitors can snipe, front-run and collude."
- On screen: highlight a public auction explorer / order book.

**[0:25–0:50] The idea**
- "Whisper is a sealed-bid auction on iExec Nox: bids are encrypted before they
  ever reach the chain, and only compared inside a trusted execution
  environment."
- Show repo structure quickly (contracts/, frontend/, test/).

**[0:50–1:20] Contract + tests**
- Show `WhisperAuction.sol`: `bid()` takes an encrypted handle + proof,
  `Nox.gt` / `Nox.select` keep the max in the TEE.
- Run `npm test` in a terminal — show the 5 passing e2e tests (encrypt →
  transact → decrypt, deadline gating, public reveal).

**[1:20–2:20] Live dApp**
- Switch to the deployed dApp on Sepolia.
- Connect wallet (MetaMask, Sepolia network shown).
- Load the deployed WhisperAuction address.
- Place a sealed bid — say the value out loud, then click "Encrypt & submit".
- Point out that on-chain there is only a handle + proof; the value is
  encrypted. (Open the tx in the explorer and show there's no readable amount.)

**[2:20–2:55] Owner privacy + reveal**
- As owner, click "peek" — show only the owner can decrypt the leading bid.
- After the deadline, click "close & reveal". Show the public terminal output:
  winning amount + `decryptionProof`.
- "Anyone can verify the winner's amount with this proof; every losing bid
  stays secret."

**[2:55–3:20] Architecture recap**
- One slide: Handle → ACL → TEE → public reveal. Where each step happens
  (frontend / NoxCompute / on-chain ACL).

**[3:20–3:50] Why it matters**
- Institutional use: private disposals, treasury auctions, NFT mints,
  procurement — "verifiable winner, private losers, no MEV."

**[3:50–4:00] Close**
- "Whisper — privacy at the core of an open primitive. Links below. Thanks
  iExec and the WTF hackathon." Tag @iEx_ec.

---

## X post (draft)

> 🫖 Bids nobody can read. Whisper = sealed-bid auctions on iExec Nox: bids
> encrypted off-chain, compared in a TEE, winner revealed with a verifiable
> proof — no front-running, no MEV. Live on Sepolia. #WTFHackathon @iEx_ec
> 🔗 repo + video link
