"use client";

import type { CSSProperties, HTMLAttributes } from "react";

// One observer for the page. An element gets data-in when it first scrolls into view, which starts its entrance (.reveal
// in globals.css). It is an attribute, not a class, so a React render never takes it away.
let observer: IntersectionObserver | null = null;

function watch(el: HTMLElement | null) {
  if (!el) return;
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        (target as HTMLElement).dataset.in = "";
        observer?.unobserve(target);
      }
    },
    // the tall top margin counts everything above the screen as seen, so a jump down leaves no gaps behind
    { rootMargin: "100000px 0px -10% 0px" },
  );
  observer.observe(el);
  return () => observer?.unobserve(el);
}

/** Rises into place once, when it first scrolls into view. `i` is its place in a group. */
export function Reveal({ as: As = "div", i = 0, className = "", ...rest }: { as?: "div" | "li"; i?: number } & Omit<HTMLAttributes<HTMLElement>, "style">) {
  return <As ref={watch} className={`reveal ${className}`} style={{ "--i": i } as CSSProperties} {...rest} />;
}
