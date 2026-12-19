"use client";
import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";

/**
 * The real site, scaled down and non-interactive (inert), behind the project artwork.
 * Wide screens only, and only once the frame comes near the viewport, so the two live sites
 * are never downloaded by people who do not scroll to them. Use Expand to actually browse.
 */
export default function LivePreview({ url, loading }: { url: string; loading: string }) {
  const wide = useMediaQuery("(min-width: 900px)");
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || !wide) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "60% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [wide]);

  useEffect(() => {
    const el = box.current;
    const f = frame.current;
    if (!el || !f) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const virtual = 1440; // the width the site believes it has
      const scale = w / virtual;
      f.style.width = `${virtual}px`;
      f.style.height = `${h / scale}px`;
      f.style.transform = `scale(${scale})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [near]);

  return (
    <div ref={box} className={`site-live${loaded ? " is-loaded" : ""}`} aria-hidden="true" inert>
      {wide && near && (
        <iframe
          ref={frame}
          src={url}
          title=""
          tabIndex={-1}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin"
          onLoad={() => setLoaded(true)}
        />
      )}
      {!loaded && <span className="site-live-wait mono">{loading}</span>}
    </div>
  );
}
