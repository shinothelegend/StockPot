import type { Address } from "viem";
import deployment from "@/deployment.json";

export const CHAIN_ID = 8453;

export const USDC: Address = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

// Aerodrome concentrated liquidity (Aero), listed at https://app.aero.xyz/docs/security/
export const CL_FACTORY: Address = "0x9CB220581b91b0C83223012FE69688b92aD07a76";
export const CL_ROUTER: Address = "0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418";
export const METAQUOTER: Address = "0x1dDfeC5058180C207F55BB77D95AcDd0d8227868";
export const TICK_SPACINGS = [10, 1, 50, 100, 200] as const;

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://mainnet.base.org";
export const BUILDER_CODE = process.env.NEXT_PUBLIC_BUILDER_CODE || "";
export const EXPLORER = "https://basescan.org";

export const DEFAULT_SLIPPAGE_BPS = 100;

export type Deployment = { treasury: Address | null; feeRouter: Address | null; startBlock: bigint };

export const defaultDeployment: Deployment = {
  treasury: (deployment.treasury as Address | null) ?? null,
  feeRouter: (deployment.feeRouter as Address | null) ?? null,
  startBlock: BigInt(deployment.startBlock ?? 0),
};
