"use client";

import { useState } from "react";
import { Button, type ButtonVariant } from "@/components/ui";

/** A button for something that cannot be undone: the first press asks, the second one does it. */
export function ConfirmButton({
  children,
  question,
  confirmLabel,
  onConfirm,
  skip,
  variant,
}: {
  children: React.ReactNode;
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** nothing to lose: act at once */
  skip?: boolean;
  variant: ButtonVariant;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant={variant} onClick={() => (skip ? onConfirm() : setAsking(true))}>
        {children}
      </Button>
    );
  }
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap items-center gap-2 text-sm font-semibold" onKeyDown={(e) => e.key === "Escape" && setAsking(false)}>
      <span>{question}</span>
      <Button
        variant="danger"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="ghost" autoFocus onClick={() => setAsking(false)}>
        Keep
      </Button>
    </span>
  );
}
