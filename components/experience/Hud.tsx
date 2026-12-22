"use client";
import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AmmanTime from "@/components/ui/AmmanTime";
import type { Copy } from "@/content/copy";
import { filmChapters } from "@/lib/cinematic/film";
import { BEATS } from "@/lib/cinematic/shots";

const FPS = 24;
const pad = (n: number) => String(n).padStart(2, "0");
/** The chapters written on the wall of the final room, between the film's last two beats. */
const WALL = ["services", "design", "process", "about", "tools", "contact"] as const;

/**
 * A camera-monitor overlay: the current chapter, a scroll-driven timecode and Amman's local time.
 */
export default function Hud({ t, film }: { t: Copy["hud"]; film: Copy["film"]["beats"] }) {
  const index = useRef<HTMLElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const code = useRef<HTMLSpanElement>(null);
  const chapters = useMemo(() => {
    const beats = BEATS.map((b) => ({ id: b.id as string, name: film[b.id] }));
    const wall = WALL.map((id) => ({ id: id as string, name: t.scenes[id] }));
    return [...beats.slice(0, -1), ...wall, beats[beats.length - 1]];
  }, [film, t]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    let max = 1;
    // where each chapter starts, in px of scroll (Infinity: this version of the page has no such place)
    let starts: number[] = [];
    const measure = () => {
      max = Math.max(1, ScrollTrigger.maxScroll(window));
      const places = new Map(filmChapters().map((c) => [c.id, c.at]));
      starts = chapters.map(({ id }) => {
        if (places.size) return places.get(id) ?? Infinity;
        const el = document.querySelector(`[data-chapter="${id}"], [data-beat="${id}"]`);
        const box = el?.getBoundingClientRect();
        return box && box.height > 0 ? box.top + window.scrollY - window.innerHeight * 0.45 : Infinity;
      });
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
      let current = 0;
      starts.forEach((at, i) => {
        if (y + 1 >= at) current = i;
      });
      if (current !== scene) {
        scene = current;
        if (index.current) index.current.textContent = pad(scene + 1);
        if (label.current) label.current.textContent = chapters[scene].name;
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      ScrollTrigger.removeEventListener("refresh", measure);
    };
  }, [chapters]);

  return (
    <div className="hud" aria-hidden="true">
      <span className="hud-scene">
        <span className="hud-dim">{t.scene}</span> <b ref={index}>01</b>
        <span className="hud-dim">/{pad(chapters.length)}</span>
        <span className="hud-label" ref={label}>
          {chapters[0].name}
        </span>
      </span>
      <span className="hud-track">
        <i ref={bar} />
        {chapters.map((c) => (
          <em key={c.id} />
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
