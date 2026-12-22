import type { ReactNode } from "react";

// Runs before first paint: lets CSS know JavaScript is on, so the opening title can show (and the
// page never depends on it when scripts are off), and picks the film version of the page when the
// browser can draw WebGL 2, motion is allowed and the visitor has not asked for the simple view
// (components/experience/ViewControls.tsx). Without it, the same markup is a page of stills.
const BOOT = `(function(){var d=document.documentElement;d.classList.add("js");try{if(window.WebGL2RenderingContext&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("can-film");var s={};try{s=localStorage}catch(e){}if(s.view!=="simple")d.classList.add("cine");if(s.motion==="paused")d.classList.add("motion-paused")}}catch(e){}})()`;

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
