import type { Metadata } from "next";
import { ConfigureForm } from "@/components/ConfigureForm";

export const metadata: Metadata = { title: "Create a treasury · Stockpot" };

export default function Page() {
  return (
    <div className="wrap page">
      <ConfigureForm />
    </div>
  );
}
