import type { Metadata } from "next";
import { ProfileClient } from "@/components/profile/ProfileClient";

export const metadata: Metadata = {
  title: "Your profile — Intuition Lab",
};

export default function ProfilePage() {
  return <ProfileClient />;
}
