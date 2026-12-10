import { Suspense } from "react";
import { DepositForm } from "@/components/DepositForm";

export default function Page() {
  return (
    <Suspense>
      <DepositForm />
    </Suspense>
  );
}
