import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-700.css";
import "@fontsource-variable/jetbrains-mono";
import "lenis/dist/lenis.css";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import RootDocument from "@/components/RootDocument";
import { site } from "@/config/site";
import { copy } from "@/content/copy";

const t = copy.ar;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: t.meta.title,
  description: t.meta.description,
  alternates: { canonical: "/ar", languages: { en: "/", ar: "/ar", "x-default": "/" } },
  openGraph: { title: t.meta.title, description: t.meta.description, type: "website", locale: "ar_JO", url: "/ar", siteName: site.name },
  twitter: { card: "summary_large_image", title: t.meta.title, description: t.meta.description },
};

export const viewport: Viewport = { themeColor: "#05050f", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <RootDocument lang="ar" dir="rtl">
      {children}
    </RootDocument>
  );
}
