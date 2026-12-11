"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/lab", label: "Lab" },
  { href: "/profile", label: "Your profile" },
  { href: "/method", label: "How it works" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-ink/15 bg-paper/92 backdrop-blur-[6px]">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Mark />
          <span className="font-display text-[21px] font-extrabold uppercase leading-none tracking-tight">Intuition Lab</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5">
          {NAV.map((n) => {
            const active = path === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-[3px] px-2.5 py-1.5 font-mono text-[11.5px] uppercase tracking-[0.06em] transition-colors sm:px-3 ${
                  active ? "bg-ink text-paper" : "text-ink-2 hover:text-ink"
                } ${n.href === "/profile" ? "hidden sm:inline-flex" : ""}`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

/** Logo: a tiny strobe plate — flash exposures on a straight path and an amber dashed guess curving away. */
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <rect x="0.5" y="0.5" width="25" height="25" rx="3" fill="#0F0E0C" />
      <path d="M6 19.5 C 11 18.5, 15.5 15.5, 20 15.5" stroke="#FFB020" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.2 2.2" fill="none" />
      <circle cx="6" cy="19.5" r="2" fill="#F6F3EA" />
      <circle cx="10.5" cy="15.5" r="1.7" fill="#F6F3EA" fillOpacity="0.75" />
      <circle cx="15" cy="11" r="1.7" fill="#F6F3EA" fillOpacity="0.55" />
      <circle cx="19.5" cy="6.5" r="1.7" fill="#F6F3EA" fillOpacity="0.4" />
    </svg>
  );
}
