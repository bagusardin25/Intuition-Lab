import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders, Martian_Mono } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
const martian = Martian_Mono({ variable: "--font-martian", subsets: ["latin"], axes: ["wdth"] });
const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  weight: ["700", "800"],
  adjustFontFallback: false, // no metric overrides exist for this face; globals.css falls back to Arial Narrow
  fallback: ["Arial Narrow", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Intuition Lab — physics that reads your intuition",
  description:
    "Predict what happens before each simulation runs. Intuition Lab uses your predictions to find the pre-Newtonian intuitions grades miss, then shows you the real physics, computed from forces.",
};

export const viewport: Viewport = {
  themeColor: "#E4E2DC",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${martian.variable} ${bigShoulders.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 btn-secondary">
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
