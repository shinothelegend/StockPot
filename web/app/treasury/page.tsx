import type { Metadata } from "next";
import { Suspense } from "react";
import { TreasuryView } from "@/components/TreasuryView";

export const metadata: Metadata = { title: "Treasury · Stockpot" };

export default function Page() {
  return (
    <div className="wrap page">
      <Suspense>
        <TreasuryView />
      </Suspense>
    </div>
  );
}
