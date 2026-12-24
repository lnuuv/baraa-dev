"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { registerMotion } from "@/lib/animations/timelines";
import { isCine, whenChosen } from "@/lib/view";
import { FAIL_EVENT, READY_EVENT, REVEAL_EVENT, STAGE_EVENT, world } from "@/lib/world";

// a link straight into the film (#am-agency …) waits for the part of the world it lands in
const STAGE_FOR: Record<string, number> = { developer: 2, work: 3, "marj-al-hamam": 3, "am-agency": 3, "new-business": 3, services: 4, design: 4, process: 4, about: 4, tools: 4, contact: 4, direct: 4, door: 4 };

interface Props {
  t: { line: string; aria: string };
}

/** Plays the title, and returns the way to stop it. */
function play(el: HTMLElement): () => void {
  registerMotion();
  const html = document.documentElement;
  const reveal = () => {
    world.revealed = true;
    window.dispatchEvent(new Event(REVEAL_EVENT));
  };

  if (!isCine()) {
    el.hidden = true;
    // the name's entrance is set up as soon as the fonts are in (SceneManager), then it may start
    let timer = 0;
    document.fonts.ready.then(() => (timer = window.setTimeout(reveal, 80)));
    return () => window.clearTimeout(timer);
  }

  html.classList.add("is-loading");
  const num = el.querySelector("[data-pl-count]");
  const counter = { v: 0 };
  const render = () => {
    if (num) num.textContent = String(Math.round(counter.v)).padStart(3, "0");
  };
  const climb = gsap.to(counter, { v: 86, duration: 2.2, ease: "power2.out", onUpdate: render });

  // the film waits for its first frame
  const need = STAGE_FOR[decodeURIComponent(location.hash.slice(1))] ?? 1;
  const stageReady = new Promise<void>((resolve) => {
    if (world.ready && world.stage >= need) return resolve();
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
}

/**
 * The film's opening title: a counter tied to real readiness (fonts and the first frame of the 3D
 * city), then a line of light opens the frame onto the city. Capped at a few seconds. It waits for
 * the visitor to choose the 3D version; the simple page has no title and simply starts.
 */
export default function Preloader({ t }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let close = () => {};
    const forget = whenChosen(() => (close = play(el)));
    return () => {
      forget();
      close();
    };
  }, []);

  return (
    <div ref={root} className="preloader" aria-hidden="true" data-preloader>
      <div className="pl-half pl-top" data-pl-top />
      <div className="pl-half pl-bottom" data-pl-bottom />
      <div className="pl-line" data-pl-line />
      <div className="pl-meta" data-pl-meta>
        <span className="pl-count mono" data-pl-count>
          000
        </span>
        <span className="pl-caption mono">{t.line}</span>
      </div>
    </div>
  );
}
