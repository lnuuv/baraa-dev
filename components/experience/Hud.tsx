"use client";
import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AmmanTime from "@/components/ui/AmmanTime";
import type { Copy } from "@/content/copy";
import { BEATS } from "@/lib/cinematic/shots";
import { world } from "@/lib/world";

const FPS = 24;
const pad = (n: number) => String(n).padStart(2, "0");
const SECTIONS = ["services", "process", "about", "contact"] as const;

/**
 * A camera-monitor overlay: the current scene (the film's beats, then the page's sections),
 * a scroll-driven timecode and Amman's local time.
 */
export default function Hud({ t, film }: { t: Copy["hud"]; film: Copy["film"]["beats"] }) {
  const index = useRef<HTMLElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const code = useRef<HTMLSpanElement>(null);
  const names = useMemo(() => [...BEATS.map((b) => film[b.id]), ...SECTIONS.map((s) => t.scenes[s])], [film, t]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    let max = 1;
    let reelEnd = 0;
    let tops: number[] = [];
    let beatTops: number[] = [];
    const measure = () => {
      max = Math.max(1, ScrollTrigger.maxScroll(window));
      const reel = document.querySelector<HTMLElement>("[data-reel]");
      reelEnd = reel ? reel.offsetTop + reel.offsetHeight - window.innerHeight : 0;
      const top = (el: Element | null) => (el ? el.getBoundingClientRect().top + window.scrollY : Infinity);
      tops = SECTIONS.map((id) => top(document.getElementById(id)));
      // the still version of the film: each beat is a block of the page
      beatTops = BEATS.map((b) => top(document.querySelector(`[data-beat="${b.id}"]`)));
    };
    measure();
    ScrollTrigger.addEventListener("refresh", measure);
    let scene = -1;
    let frame = -1;
    const tick = () => {
      const y = window.scrollY;
      const p = Math.min(1, Math.max(0, y / max));
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      const f = Math.round(p * 180 * FPS);
      if (f !== frame && code.current) {
        frame = f;
        const secs = Math.floor(f / FPS);
        code.current.textContent = `00:${pad(Math.floor(secs / 60))}:${pad(secs % 60)}:${pad(f % FPS)}`;
      }
      const cine = document.documentElement.classList.contains("cine");
      const line = y + window.innerHeight * 0.45;
      let current = Math.min(world.beat, BEATS.length - 1);
      if (!cine) {
        current = 0;
        beatTops.forEach((top, i) => {
          if (line >= top) current = i;
        });
      }
      if (!cine || y > reelEnd - 2) {
        tops.forEach((top, i) => {
          if (line >= top) current = BEATS.length + i;
        });
      }
      if (current !== scene) {
        scene = current;
        if (index.current) index.current.textContent = pad(scene + 1);
        if (label.current) label.current.textContent = names[scene];
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      ScrollTrigger.removeEventListener("refresh", measure);
    };
  }, [names]);

  return (
    <div className="hud" aria-hidden="true">
      <span className="hud-scene">
        <span className="hud-dim">{t.scene}</span> <b ref={index}>01</b>
        <span className="hud-dim">/{pad(names.length)}</span>
        <span className="hud-label" ref={label}>
          {names[0]}
        </span>
      </span>
      <span className="hud-track">
        <i ref={bar} />
        {names.map((n) => (
          <em key={n} />
        ))}
      </span>
      <span className="hud-code" ref={code} dir="ltr">
        00:00:00:00
      </span>
      <span className="hud-time">
        <span className="hud-dim">{t.local}</span> <AmmanTime seconds />
      </span>
    </div>
  );
}
