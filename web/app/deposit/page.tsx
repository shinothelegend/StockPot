import type { Metadata } from "next";
import { Suspense } from "react";
import { DepositForm } from "@/components/DepositForm";

export const metadata: Metadata = { title: "Add fees · Stockpot" };

export default function Page() {
  return (
    <div className="wrap page">
      <Suspense>
        <DepositForm />
      </Suspense>
    </div>
  );
}
