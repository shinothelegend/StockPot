"use client";

import { useSearchParams } from "next/navigation";
import { getAddress, isAddress, type Address } from "viem";
import { defaultDeployment } from "@/lib/config";

const parse = (value: string | null): Address | null =>
  value && isAddress(value, { strict: false }) ? getAddress(value.toLowerCase()) : null;

/**
 * Which treasury to show: the one in deployment.json, unless the URL names another with `?treasury=0x…`.
 * Nothing is indexed across treasuries; the page just reads the address it is given.
 */
export function useDeployment() {
  const params = useSearchParams();
  const fromUrl = parse(params.get("treasury"));
  const treasury = fromUrl ?? defaultDeployment.treasury;
  const feeRouter = fromUrl ? parse(params.get("router")) : defaultDeployment.feeRouter;
  const query = fromUrl ? `?treasury=${fromUrl}${feeRouter ? `&router=${feeRouter}` : ""}` : "";
  return { treasury, feeRouter, query };
}
