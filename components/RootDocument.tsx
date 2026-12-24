import type { ReactNode } from "react";

// Runs before first paint: lets CSS know JavaScript is on, and settles which version of the page to
// show. Where the browser can draw WebGL 2 and motion is allowed the visitor is asked (`choosing`,
// components/experience/EntryChoice.tsx) once per visit; the answer (lib/view.ts), a link straight
// into the page or `?view=film|simple` goes there at once. Everywhere else, and without scripts, the
// same markup is the simple page.
const BOOT = `(function(){var d=document.documentElement;d.classList.add("js");try{if(window.WebGL2RenderingContext&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("can-film");var g=function(s,k){try{return window[s].getItem(k)}catch(e){}},p=/[?&]view=(film|simple)/.exec(location.search),v=p?p[1]:g("sessionStorage","view")||(/^#(?!top$)./.test(location.hash)?g("localStorage","view")||"film":"");if(v!=="simple")d.classList.add(v?"cine":"choosing");if(g("localStorage","motion")==="paused")d.classList.add("motion-paused")}}catch(e){}})()`;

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
