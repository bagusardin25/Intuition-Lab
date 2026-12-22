"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/lab", label: "Lab", short: "Lab" },
  { href: "/profile", label: "Your profile", short: "Profile" },
  { href: "/method", label: "How it works", short: "How" },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className={`sticky top-0 z-30 border-b-2 border-ink/10 bg-paper/92 backdrop-blur-[6px] ${path === "/lab" ? "max-lg:hidden" : ""}`}>
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2">
          <Mark />
          <span className="whitespace-nowrap font-display text-xl font-extrabold leading-none tracking-tight max-[359px]:sr-only">Intuition Lab</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5">
          {NAV.map((n) => {
            const active = path === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                aria-label={n.label}
                className={`inline-flex min-h-11 items-center rounded-control px-2.5 text-sm font-semibold transition-colors sm:px-3.5 ${
                  active ? "bg-ink text-paper" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <span className="sm:hidden">{n.short}</span>
                <span className="hidden sm:inline">{n.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

/** The way out of the lab on phones, where the lab's own bar takes the place of the site header. */
export function HomeLink() {
  return (
    <Link href="/" aria-label="Intuition Lab, home" className="-ml-2 grid size-11 shrink-0 place-items-center lg:hidden">
      <Mark />
    </Link>
  );
}

/** Logo: a tiny strobe plate — white marks of a falling ball and an amber dashed guess going elsewhere. */
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <rect x="0.5" y="0.5" width="25" height="25" rx="3" fill="#0F0E0C" />
      <path d="M8 6 C 13 4.5, 18.5 8, 20.5 19.5" stroke="#FFB020" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.2 2.2" fill="none" />
      <circle cx="8" cy="6" r="1.7" fill="#F6F3EA" fillOpacity="0.4" />
      <circle cx="8" cy="9" r="1.7" fill="#F6F3EA" fillOpacity="0.55" />
      <circle cx="8" cy="13.5" r="1.7" fill="#F6F3EA" fillOpacity="0.75" />
      <circle cx="8" cy="20" r="2" fill="#F6F3EA" />
    </svg>
  );
}
