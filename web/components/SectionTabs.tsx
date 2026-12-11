"use client";

import { useEffect, useRef, useState } from "react";

/** In-page tabs that follow the scroll position. */
export function SectionTabs({ tabs }: { tabs: { id: string; label: string }[] }) {
  const [active, setActive] = useState(tabs[0].id);
  // Two sections can sit side by side at the same height. The one last tapped then wins.
  const tapped = useRef("");

  useEffect(() => {
    const onScroll = () => {
      const passed = tabs.flatMap((tab) => {
        const top = document.getElementById(tab.id)?.getBoundingClientRect().top;
        return top !== undefined && top <= 170 ? [{ id: tab.id, top }] : [];
      });
      if (!passed.length) return setActive(tabs[0].id);
      const nearest = Math.max(...passed.map((p) => p.top));
      const level = passed.filter((p) => nearest - p.top < 4);
      setActive((level.find((p) => p.id === tapped.current) ?? level[0]).id);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [tabs]);

  return (
    <nav className="tabs" aria-label="On this page">
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={`#${tab.id}`}
          aria-current={active === tab.id}
          onClick={() => {
            tapped.current = tab.id;
            setActive(tab.id);
          }}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
