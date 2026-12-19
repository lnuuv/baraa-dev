"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AmmanTime from "@/components/ui/AmmanTime";
import type { Copy } from "@/content/copy";
import { SCENES, world } from "@/lib/world";

const FPS = 24;
const RUNTIME = 180; // the page reads like a three-minute film
const pad = (n: number) => String(n).padStart(2, "0");

/** A camera-monitor overlay: current scene, a scroll-driven timecode and Amman's local time. */
export default function Hud({ t }: { t: Copy["hud"] }) {
  const index = useRef<HTMLElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const code = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    let max = 1;
    const measure = () => {
      max = Math.max(1, ScrollTrigger.maxScroll(window));
    };
    measure();
    ScrollTrigger.addEventListener("refresh", measure);
    let scene = -1;
    let frame = -1;
    const tick = () => {
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      const f = Math.round(p * RUNTIME * FPS);
      if (f !== frame && code.current) {
        frame = f;
        const secs = Math.floor(f / FPS);
        code.current.textContent = `00:${pad(Math.floor(secs / 60))}:${pad(secs % 60)}:${pad(f % FPS)}`;
      }
      if (world.current !== scene) {
        scene = world.current;
        if (index.current) index.current.textContent = pad(scene + 1);
        if (label.current) label.current.textContent = t.scenes[SCENES[scene].id];
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      ScrollTrigger.removeEventListener("refresh", measure);
    };
  }, [t]);

  return (
    <div className="hud" aria-hidden="true">
      <span className="hud-scene">
        <span className="hud-dim">{t.scene}</span> <b ref={index}>01</b>
        <span className="hud-dim">/{pad(SCENES.length)}</span>
        <span className="hud-label" ref={label}>
          {t.scenes.hero}
        </span>
      </span>
      <span className="hud-track">
        <i ref={bar} />
        {SCENES.map((s) => (
          <em key={s.id} />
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
