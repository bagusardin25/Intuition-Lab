import type { Metadata } from "next";
import { Suspense } from "react";
import { LabClient, LabSkeleton } from "@/components/lab/LabClient";

export const metadata: Metadata = {
  title: "Lab — Intuition Lab",
};

export default function LabPage() {
  // The lab reads its address (?study=1), so everything but the skeleton is rendered in the browser.
  return (
    <Suspense fallback={<LabSkeleton />}>
      <LabClient />
    </Suspense>
  );
}
