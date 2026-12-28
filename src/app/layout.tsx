import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Roboto_Mono } from "next/font/google";

import { siteConfig } from "@/config/site";

// The prototype's `index.html` order: its cascade depends on it (docs/architecture.md §3).
import "./globals.css"; // Tailwind (its base layer loses to the unlayered CSS below)
import "@/styles/prototype/styles.css"; // tokens, shell, cards, overlays: every screen
import "@/styles/prototype/home-lite.css"; // Home
import "@/styles/prototype/ask.css"; // .ask-main …
import "@/styles/prototype/agents.css"; // .ag-main …
import "@/styles/prototype/intents.css"; // .in-main, .ix-*, .nx-*
import "@/styles/prototype/tools.css"; // .tl-*
import "@/styles/prototype/approvals.css"; // .apv-*
import "@/styles/prototype/apps.css"; // .apx-*
import "@/styles/prototype/users.css"; // .us-*
import "@/styles/prototype/incidents.css"; // .icd-*
import "@/styles/prototype/workflow.css"; // .obs-* (Observability)
import "@/styles/accent.css"; // the one accent colour, and green, amber and red marks
import "@/styles/fonts.css"; // maps the prototype's font names to the next/font variables below

// The prototype's CSS names Inter, Geist Mono and Roboto Mono; `styles/fonts.css` points it here.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  // Google's Inter has no "→". Without this it comes from Arial, not from the system font as in the design.
  adjustFontFallback: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const robotoMono = Roboto_Mono({
  variable: "--font-roboto-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} ${robotoMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
