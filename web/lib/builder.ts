import { Attribution } from "ox/erc8021";
import type { Hex } from "viem";
import { BUILDER_CODE } from "./config";

/** ERC-8021 suffix that attributes a transaction to this app's Builder Code. Undefined until a code is configured. */
export const DATA_SUFFIX: Hex | undefined = BUILDER_CODE
  ? Attribution.toDataSuffix({ codes: [BUILDER_CODE] })
  : undefined;
