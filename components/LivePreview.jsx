"use client";
import { useEffect, useRef } from "react";

/** The real site, shown scaled down and non-interactive (inert). Use the Expand button to actually use it. */
export default function LivePreview({ url }) {
  const box = useRef(null);
  const frame = useRef(null);
  useEffect(() => {
    const el = box.current;
    const f = frame.current;
    if (!el || !f) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const virtual = w < 600 ? 420 : 1280; // the width the site believes it has
      const scale = w / virtual;
      f.style.width = `${virtual}px`;
      f.style.height = `${h / scale}px`;
      f.style.transform = `scale(${scale})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="site-live" aria-hidden="true" inert>
      <iframe ref={frame} src={url} title="" tabIndex={-1} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" />
    </div>
  );
}
