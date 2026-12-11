"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "cover" | "reveal";

const COVER_MS = 430;
const REVEAL_MS = 560;

/**
 * Between pages a soft-edged gradient sweeps across the screen. The route changes while it covers the view, so a
 * slow page waits behind the gradient instead of flashing half-built.
 */
export function PageTransition() {
  const router = useRouter();
  const path = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = useRef(false);
  const pending = useRef<string | null>(null);

  // Take over clicks on links to other pages of this site.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      event.preventDefault();
      if (busy.current) return;
      busy.current = true;
      pending.current = url.pathname;
      setPhase("cover");
      router.prefetch(url.pathname);
      setTimeout(() => router.push(url.pathname + url.search + url.hash), COVER_MS);
    }
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [router]);

  // The new page is in place: sweep away. Never stay covered if a navigation stalls.
  useEffect(() => {
    if (phase !== "cover") return;
    const arrived = path === pending.current;
    const timer = setTimeout(() => setPhase("reveal"), arrived ? 120 : 8000);
    return () => clearTimeout(timer);
  }, [phase, path]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const timer = setTimeout(() => {
      busy.current = false;
      setPhase("idle");
    }, REVEAL_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <div className="sweep" data-phase={phase} aria-hidden="true">
      <div className="sweep-wash">
        <Image className="sweep-coin" src="/art/coin-a.png" alt="" width={96} height={96} priority />
      </div>
    </div>
  );
}
