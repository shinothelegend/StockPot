import { Suspense } from "react";
import { TreasuryView } from "@/components/TreasuryView";

export default function Page() {
  return (
    <Suspense>
      <TreasuryView />
    </Suspense>
  );
}
