import type { Metadata } from "next";
import { DemoSetupForm } from "@/components/DemoSetupForm";

export const metadata: Metadata = { title: "Demo setup · Stockpot" };

export default function Page() {
  return (
    <div className="wrap page">
      <DemoSetupForm />
    </div>
  );
}
