import { Check, ChevronDown, Eye, Lock, Minus, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, DetailsHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { HomeLink } from "@/components/SiteHeader";

// The shared shapes: ink lines, hard shadows, rubber stamps. No hooks, so server pages and client parts both use them.

const BUTTON = {
  primary: "px-5 bg-ink text-paper shadow-[0_3px_0_0_var(--color-line-strong)] hover:bg-ink/85 active:translate-y-[3px] active:shadow-none disabled:bg-surface-2 disabled:text-ink-3 disabled:shadow-none",
  secondary: "px-5 border-2 border-ink bg-surface text-ink hover:bg-surface-2 active:translate-y-px disabled:border-ink/20 disabled:bg-surface disabled:text-ink-3",
  /** takes the colour of the text around it, so it also works on a plate */
  ghost: "px-2 underline decoration-2 underline-offset-4 hover:bg-current/10 disabled:bg-transparent disabled:no-underline disabled:opacity-70",
  /** the primary button on a black plate */
  flash: "px-5 bg-flash text-ink shadow-[0_3px_0_0_var(--color-stage-text)] hover:bg-white active:translate-y-[3px] active:shadow-none",
  danger: "px-5 bg-err text-paper hover:bg-err/90",
};
export type ButtonVariant = keyof typeof BUTTON;

export const buttonLook = (variant: ButtonVariant = "primary", className = "") =>
  `inline-flex min-h-12 cursor-pointer select-none items-center justify-center gap-2 rounded-control text-base font-semibold transition-[background-color,box-shadow,translate] duration-150 disabled:cursor-not-allowed ${BUTTON[variant]} ${className}`;

export function Button({ variant, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button type="button" className={buttonLook(variant, className)} {...rest} />;
}

export function ButtonLink({ variant, className, ...rest }: Omit<ComponentProps<typeof Link>, "className"> & { variant?: ButtonVariant; className?: string }) {
  return <Link className={buttonLook(variant, className)} {...rest} />;
}

/** `strong`: the one card on the screen that matters now. */
export function Card({
  as: As = "div",
  strong = false,
  className = "",
  ...rest
}: { as?: "div" | "section" | "aside" | "figure" | "li"; strong?: boolean } & HTMLAttributes<HTMLElement>) {
  return <As className={`rounded-card border-2 bg-surface ${strong ? "border-ink shadow-[0_4px_0_0_var(--color-ink)]" : "border-ink/10"} ${className}`} {...rest} />;
}

/** A card that stays closed until someone wants to know. */
export function Fold({ title, className = "", children, ...rest }: { title: string } & DetailsHTMLAttributes<HTMLDetailsElement>) {
  return (
    <details className={`group overflow-hidden rounded-card border-2 border-ink/10 bg-surface ${className}`} {...rest}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-card px-4 focus-visible:-outline-offset-3 [&::-webkit-details-marker]:hidden">
        <span className="eyebrow">{title}</span>
        <ChevronDown aria-hidden="true" className="size-5 text-ink-3 group-open:rotate-180" />
      </summary>
      {children}
    </details>
  );
}

/**
 * Where you are in a scenario. `step` counts from 1; `children` is the action at the end of the bar.
 * On phones it takes the place of the site header, so it has the way home.
 */
export function TopBar({
  caption,
  title,
  titleId,
  steps,
  step,
  children,
}: {
  caption: string;
  title: string;
  titleId?: string;
  steps: [string, string, string, string];
  step: number;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5 lg:items-end lg:gap-x-8">
      <HomeLink />
      <div className="min-w-0 flex-1 basis-40">
        <p className="eyebrow max-lg:text-xs">{caption}</p>
        <h1 id={titleId} tabIndex={-1} className="font-display text-xl font-extrabold leading-tight tracking-tight focus:outline-none lg:text-3xl">
          {title}
        </h1>
      </div>
      <div className="lg:order-last">{children}</div>
      <ol aria-label="Progress" className="grid w-full grid-cols-4 gap-1.5 lg:w-104">
        {steps.map((name, i) => (
          <li key={name} aria-current={i + 1 === step ? "step" : undefined} className={`text-xs font-semibold ${i + 1 === step ? "text-ink" : "text-ink-3"}`}>
            <span aria-hidden="true" className={`mb-1 block h-1.5 rounded-full transition-colors duration-300 ${i < step ? "bg-ink" : "bg-ink/15"}`} />
            {name}
          </li>
        ))}
      </ol>
    </header>
  );
}

/** On phones the main action is always at the bottom of the screen, so the page needs room under it. On wide screens it sits in the page. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:bg-linear-to-t max-lg:from-paper max-lg:from-80% max-lg:to-transparent max-lg:px-4 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:pt-4 max-lg:sm:px-6">
      {children}
    </div>
  );
}

const STAMP = {
  sealed: { look: "text-ink", Icon: Lock },
  suspected: { look: "text-you-text", Icon: Eye },
  confirmed: { look: "bg-you text-ink", Icon: Check },
  missed: { look: "text-ink-3", Icon: X },
  "not decided": { look: "border-dashed text-ink-3", Icon: Minus },
} satisfies Record<string, { look: string; Icon: LucideIcon }>;
export type StampKind = keyof typeof STAMP;

/** A rubber stamp: what the lab may say about one intuition. `animate` thunks it down. */
export function Stamp({ kind, animate = false }: { kind: StampKind; animate?: boolean }) {
  const { look, Icon } = STAMP[kind];
  return (
    <span className={`stamp ${look} ${animate ? "animate-thunk" : ""}`}>
      <Icon className="size-3" strokeWidth={3} aria-hidden="true" />
      {kind}
    </span>
  );
}

/** Marks an example, so nobody takes it for a real result. Neutral on purpose: amber is the student's. */
export function SampleTag({ children }: { children: ReactNode }) {
  return <span className="chip shrink-0 bg-surface-2 font-semibold text-ink-2">{children}</span>;
}
