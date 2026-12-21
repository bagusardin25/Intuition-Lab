"use client";

import { useState } from "react";

/** A button for something that cannot be undone: the first press asks, the second one does it. */
export function ConfirmButton({
  children,
  question,
  confirmLabel,
  onConfirm,
  skip,
  className,
}: {
  children: React.ReactNode;
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** nothing to lose: act at once */
  skip?: boolean;
  className: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => (skip ? onConfirm() : setAsking(true))}>
        {children}
      </button>
    );
  }
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap items-center gap-2 text-[13px]" onKeyDown={(e) => e.key === "Escape" && setAsking(false)}>
      <span>{question}</span>
      <button
        type="button"
        className="btn h-8 bg-err px-2.5 text-[13px] text-paper"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" autoFocus className="btn h-8 px-2.5 text-[13px] underline underline-offset-2" onClick={() => setAsking(false)}>
        Keep
      </button>
    </span>
  );
}
