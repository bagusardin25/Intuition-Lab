import type { Metadata } from "next";
import { LabClient } from "@/components/lab/LabClient";

export const metadata: Metadata = {
  title: "Lab — Intuition Lab",
};

export default function LabPage() {
  return <LabClient />;
}
