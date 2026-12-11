"use client";

import { usePathname } from "next/navigation";

/** The soft colour behind every page. Each page has its own, and they blend into one another on navigation. */
export function Aurora() {
  const page = usePathname().split("/")[1] || "home";
  return <div className="aurora" data-page={page} aria-hidden="true" />;
}
