import type { ReactNode } from "react";

// Runs before first paint: lets CSS know JavaScript is on, so the opening title can show
// (and the page never depends on it when scripts are off).
const BOOT = `document.documentElement.classList.add("js")`;

export default function RootDocument({ lang, dir, children }: { lang: string; dir: "ltr" | "rtl"; children: ReactNode }) {
  return (
    <html lang={lang} dir={dir} suppressHydrationWarning>
      {/* App Router root layout: a plain <head> is the documented place for this script */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
