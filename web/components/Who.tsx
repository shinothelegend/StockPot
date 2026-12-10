"use client";

import { Avatar, Identity, Name } from "@coinbase/onchainkit/identity";
import { base } from "viem/chains";
import { zeroAddress, type Address as Hex } from "viem";
import { EXPLORER } from "@/lib/config";

/** Avatar and Basename where there is one, with a link to the address on Basescan. */
export function Who({ address }: { address: Hex }) {
  if (address === zeroAddress) return <span>No one (renounced)</span>;
  return (
    <div className="who">
      <Identity address={address} chain={base} hasCopyAddressOnClick={false} className="who-identity">
        <Avatar />
        <Name />
      </Identity>
      <a className="proof" href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">
        Basescan
      </a>
    </div>
  );
}
