import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";
import noxPlugin from "@iexec-nox/nox-hardhat-plugin";

const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL ?? "https://sepolia.drpc.org";
const PRIVATE_KEY = process.env.PRIVATE_KEY ?? "";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin, noxPlugin],
  solidity: "0.8.35",
  networks: {
    default: {
      type: "edr-simulated",
      chainType: "op",
    },
    sepolia: {
      type: "http",
      url: SEPOLIA_RPC_URL,
      chainId: 11155111,
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      nox: {
        noxComputeAddress: "0x24ef36ec5b626d7dcd09a98f3083c2758f0f77bf",
        handleGatewayUrl: "https://gateway-testnets.noxprotocol.dev",
      },
    },
  },
});
