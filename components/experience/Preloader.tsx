"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { canUseWebGL } from "@/hooks/useWebGL";
import { registerMotion } from "@/lib/animations/timelines";
import { READY_EVENT, REVEAL_EVENT, world } from "@/lib/world";

interface Props {
  t: { line: string; aria: string };
}

/**
 * A short opening title: a counter tied to real readiness (fonts and the first WebGL frame),
 * then a line of light opens the frame and the city switches on behind it.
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
      world.ignite = 1;
      reveal();
      return;
    }

    html.classList.add("is-loading");
    const counter = { v: 0 };
    const render = () => {
      if (num.current) num.current.textContent = String(Math.round(counter.v)).padStart(3, "0");
    };
    const climb = gsap.to(counter, { v: 86, duration: 1.6, ease: "power2.out", onUpdate: render });

    const canvasReady = new Promise<void>((resolve) => {
      if (!canUseWebGL() || world.ready) return resolve();
      window.addEventListener(READY_EVENT, () => resolve(), { once: true });
    });
    const minimum = new Promise((r) => setTimeout(r, 1400));
    const cap = new Promise((r) => setTimeout(r, 3600));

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
        .to(world, { ignite: 1, duration: 2.8, ease: "power1.inOut" }, "<-0.2")
        .add(() => {
          el.hidden = true;
        });
    };
    Promise.race([Promise.all([canvasReady, document.fonts.ready, minimum]), cap]).then(() => {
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
        <span className="pl-count mono" ref={num}>000</span>
        <span className="pl-caption mono">{t.line}</span>
      </div>
    </div>
  );
}
