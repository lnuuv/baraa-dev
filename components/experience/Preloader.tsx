"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { registerMotion } from "@/lib/animations/timelines";
import { FAIL_EVENT, READY_EVENT, REVEAL_EVENT, STAGE_EVENT, world } from "@/lib/world";

// a link straight into the film (#am-agency …) waits for the part of the world it lands in
const STAGE_FOR: Record<string, number> = { developer: 2, work: 3, "marj-al-hamam": 3, "am-agency": 3, "new-business": 3, services: 4, design: 4, process: 4, about: 4, tools: 4, contact: 4, direct: 4, door: 4 };

interface Props {
  t: { line: string; aria: string };
}

/**
 * A short opening title: a counter tied to real readiness (fonts, and in the film version the
 * first frame of the 3D city), then a line of light opens the frame onto the city.
 * Capped at a few seconds, skipped under reduced motion, and hidden by CSS without JavaScript.
 */
export default function Preloader({ t }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    registerMotion();
    const html = document.documentElement;
    const reveal = () => {
      world.revealed = true;
      window.dispatchEvent(new Event(REVEAL_EVENT));
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.hidden = true;
      reveal();
      return;
    }

    html.classList.add("is-loading");
    const counter = { v: 0 };
    const render = () => {
      if (num.current) num.current.textContent = String(Math.round(counter.v)).padStart(3, "0");
    };
    const climb = gsap.to(counter, { v: 86, duration: 2.2, ease: "power2.out", onUpdate: render });

    // the film waits for its first frame; the still version only for the fonts
    const need = STAGE_FOR[decodeURIComponent(location.hash.slice(1))] ?? 1;
    const stageReady = new Promise<void>((resolve) => {
      const cine = html.classList.contains("cine");
      if (!cine || (world.ready && world.stage >= need)) return resolve();
      const check = () => {
        if (world.ready && world.stage >= need) resolve();
      };
      window.addEventListener(READY_EVENT, check);
      window.addEventListener(STAGE_EVENT, () => requestAnimationFrame(() => requestAnimationFrame(check)));
      window.addEventListener(FAIL_EVENT, () => resolve(), { once: true });
    });
    const minimum = new Promise((r) => setTimeout(r, 1200));
    const cap = new Promise((r) => setTimeout(r, 6500));

    let tl: gsap.core.Timeline | null = null;
    let done = false;
    let cancelled = false;
    const open = () => {
      if (done) return;
      done = true;
      climb.kill();
      tl = gsap
        .timeline({ defaults: { ease: "lights" } })
        .to(counter, { v: 100, duration: 0.4, ease: "power1.out", onUpdate: render })
        .to("[data-pl-line]", { scaleX: 1, duration: 0.7, ease: "power3.inOut" }, "<0.1")
        .to("[data-pl-meta]", { autoAlpha: 0, duration: 0.3 }, "<0.3")
        .add(() => {
          html.classList.remove("is-loading");
          reveal();
        })
        .to("[data-pl-top]", { yPercent: -100, duration: 1.15, ease: "power4.inOut" }, "<")
        .to("[data-pl-bottom]", { yPercent: 100, duration: 1.15, ease: "power4.inOut" }, "<")
        .to("[data-pl-line]", { scaleY: 0, autoAlpha: 0, duration: 0.6 }, "<0.25")
        .add(() => {
          el.hidden = true;
        });
    };
    Promise.race([Promise.all([stageReady, document.fonts.ready, minimum]), cap]).then(() => {
      if (!cancelled) open();
    });

    return () => {
      cancelled = true;
      climb.kill();
      tl?.kill();
      html.classList.remove("is-loading");
    };
  }, []);

  return (
    <div ref={root} className="preloader" aria-hidden="true" data-preloader>
      <div className="pl-half pl-top" data-pl-top />
      <div className="pl-half pl-bottom" data-pl-bottom />
      <div className="pl-line" data-pl-line />
      <div className="pl-meta" data-pl-meta>
        <span className="pl-count mono" ref={num}>
          000
        </span>
        <span className="pl-caption mono">{t.line}</span>
      </div>
    </div>
  );
}
