import { zeroAddress, type Address } from "viem";
import { base, baseSepolia } from "viem/chains";
import deployment from "@/deployment.json";

type DeploymentFile = {
  chainId: number;
  treasury: Address | null;
  feeRouter: Address | null;
  startBlock: number;
  /** Test tokens and exchange; present only on the testnet demo. */
  demo?: { usdc: Address; stock: Address; exchange: Address } | null;
};

const file = deployment as DeploymentFile;

/** `chainId` in deployment.json decides everything: 8453 is the real thing, 84532 is the testnet demo. */
export const IS_DEMO = file.chainId === baseSepolia.id;
export const CHAIN = IS_DEMO ? baseSepolia : base;
export const CHAIN_ID = CHAIN.id;
export const NETWORK_NAME = IS_DEMO ? "Base Sepolia" : "Base";
export const MARKET = IS_DEMO ? (file.demo ?? null) : null;

const demoAddress = (key: "usdc" | "exchange") => MARKET?.[key] ?? zeroAddress;

export const USDC: Address = IS_DEMO ? demoAddress("usdc") : "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

// Mainnet: Aerodrome concentrated liquidity (Aero), listed at https://app.aero.xyz/docs/security/
// Testnet: one stand-in exchange answers for all three.
export const CL_FACTORY: Address = IS_DEMO ? demoAddress("exchange") : "0x9CB220581b91b0C83223012FE69688b92aD07a76";
export const CL_ROUTER: Address = IS_DEMO ? demoAddress("exchange") : "0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418";
export const METAQUOTER: Address = IS_DEMO ? demoAddress("exchange") : "0x1dDfeC5058180C207F55BB77D95AcDd0d8227868";
export const TICK_SPACINGS = [10, 1, 50, 100, 200] as const;

export const RPC_URL = IS_DEMO
  ? process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://base-sepolia-rpc.publicnode.com"
  : process.env.NEXT_PUBLIC_RPC_URL || "https://mainnet.base.org";
export const FALLBACK_RPC_URL = IS_DEMO ? "https://sepolia.base.org" : "https://base-rpc.publicnode.com";
export const BUILDER_CODE = process.env.NEXT_PUBLIC_BUILDER_CODE || "";
export const EXPLORER = IS_DEMO ? "https://sepolia.basescan.org" : "https://basescan.org";

export const DEFAULT_SLIPPAGE_BPS = 100;

export type Deployment = { treasury: Address | null; feeRouter: Address | null; startBlock: bigint };

export const defaultDeployment: Deployment = {
  treasury: file.treasury,
  feeRouter: file.feeRouter,
  startBlock: BigInt(file.startBlock ?? 0),
};
