# Feedback on iExec Nox

Built during the **WTF Hackathon Summer Edition** as **Whisper**, a
confidential sealed-bid auction. This is our honest feedback on the Nox
toolchain (`@iexec-nox/nox-hardhat-plugin`, `@iexec-nox/handle`,
`nox-protocol-contracts`).

## What we loved

1. **The mental model is right.** "Encrypt off-chain -> compare in a TEE ->
   decrypt on ACL" maps 1:1 to how developers already think about smart
   contracts. We did not have to learn a new language or toolchain; `euint256`,
   `Nox.gt`, `Nox.select` feel like normal Solidity.

2. **The hardhat plugin is genuinely plug-and-play.** One plugin line in the
   config, and the local Docker stack (handle gateway, runner, NoxCompute
   proxy) boots itself. The encrypted-value round-trip tests are the best part:
   encrypt -> transact -> wait -> decrypt, all exercised against a real TEE
   locally. This is the kind of DX that makes a privacy layer actually
   adoptable.

3. **The ACL/public-reveal split is well designed.** `Nox.allowThis`,
   `Nox.allow`, and especially `Nox.allowPublicDecryption` made the "private
   while open, verifiable after close" flow of our auction trivial to express —
   exactly the selective-disclosure primitive institutional DeFi needs.

4. **The documentation "bug list" is accurate.** The docs flag the
   `Nox.allowThis`/`Nox.allow` foot-gun (transient access is cleared at
   end-of-tx) and the total-supply ACL edge case in ERC-7984. These warnings
   saved us real debugging time.

## Friction we hit

1. **Docs vs. SDK availability lag.** The docs mark Ethereum Sepolia as
   "upcoming" for the JS SDK, but the SDK ships Sepolia config today
   (`NETWORK_CONFIGS` in `nox-handle-sdk`). We had to read the SDK source to
   confirm. Sync the docs with released code.

2. **Network config lives in several places.** Sepolia RPC, NoxCompute address,
   handle gateway URL and the subgraph URL are spread across the docs, the
   networks page component, and the SDK source. A single canonical "supported
   chains" JSON (chain id, RPC, NoxCompute, gateway, subgraph) would remove a
   whole class of misconfiguration.

3. **Deploy-to-Sepolia isn't documented end-to-end.** The hardhat guide covers
   the local simulated network thoroughly, but connecting the plugin to a live
   `http` network with the right `nox` block required reading the plugin types.
   A one-page "deploy to Sepolia" runbook (with faucet, gas, RPC, gateway) would
   lower the barrier a lot.

4. **Docker is a hard dependency for tests.** Fine for a dev machine, but it
   makes CI and quick smoke-tests heavy. A lighter in-process mock of the
   offchain stack for fast unit tests would be welcome.

## Suggestions

- Ship a public `@iexec-nox/networks` package (or export it from the handle
  SDK) so dApps never hard-code gateway/subgraph URLs.
- Add a `hardhat deploy` recipe for Sepolia/Arbitrum Sepolia to the plugin
  itself.
- Publish a production-grade example that combines a confidential token
  (ERC-7984) with real ERC-20 settlement — the ERC-20->ERC-7984 wrapper guide
  is a great start and we'd love to see it finished end-to-end.

## Bottom line

Nox is the first confidential-compute layer we've used where the privacy
guarantees actually compose with normal Solidity development. We shipped a
working, tested, deployable confidential auction in a single day. If the
faucets and Sepolia runbook were smoother, we'd have moved even faster.
