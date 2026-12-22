import type { Metadata, Viewport } from "next";
import { Archivo, Bricolage_Grotesque, Martian_Mono } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { buttonLook } from "@/components/ui";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
const martian = Martian_Mono({ variable: "--font-martian", subsets: ["latin"], axes: ["wdth"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Intuition Lab — physics that reads your intuition",
  description:
    "Predict what happens before each simulation runs. Intuition Lab uses your predictions to find the pre-Newtonian intuitions grades miss, then shows you the real physics, computed from forces.",
};

export const viewport: Viewport = {
  themeColor: "#f6f1e7",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${martian.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <a href="#main" className={buttonLook("secondary", "sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:px-5")}>
          Skip to content
        </a>
        <SiteHeader />
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
