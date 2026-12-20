"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  aboutScene,
  cityIntro,
  footerScene,
  headerBehaviour,
  processScene,
  registerMotion,
  revealBlock,
  revealEyebrow,
  revealLines,
  servicesScene,
  type MotionContext,
} from "@/lib/animations/timelines";
import { filmScene, filmScrollFor } from "@/lib/cinematic/film";
import { BEAT_ANCHOR } from "@/lib/cinematic/shots";
import { getLenis, setLenis } from "@/lib/scroll";
import { FAIL_EVENT, REVEAL_EVENT, world } from "@/lib/world";

gsap.registerPlugin(useGSAP);

const scenes: Record<string, (root: HTMLElement, ctx: MotionContext) => unknown> = {
  services: servicesScene,
  process: processScene,
  about: aboutScene,
};

const cine = () => document.documentElement.classList.contains("cine");

/** Where a link to `#id` should land: an in-film anchor, or an ordinary element under the header. */
function targetFor(id: string): number | null {
  if (cine()) {
    const y = filmScrollFor(id);
    if (y !== null) return y;
  }
  const el = document.getElementById(id);
  if (!el) return null;
  const header = document.querySelector<HTMLElement>("[data-header]")?.offsetHeight ?? 0;
  return Math.max(0, el.getBoundingClientRect().top + window.scrollY - (id === "top" ? 0 : header * 0.6));
}

/** Scrolls to a position; long jumps through the film run as a quick fast-forward, never a cut. */
function go(y: number, { immediate = false } = {}) {
  const lenis = getLenis();
  const distance = Math.abs(y - window.scrollY);
  if (lenis) lenis.scrollTo(y, { immediate, duration: Math.min(2.4, 0.9 + distance / 9000), force: true });
  else {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: y, behavior: immediate || still ? "auto" : "smooth" });
  }
}

/**
 * Binds the scroll story together: smooth scrolling, the film's master timeline, every section's
 * own timeline (built in page order so pinned sections measure correctly), anchor links that land
 * inside the pinned film, and keyboard focus that brings the focused overlay on screen.
 */
export default function SceneManager({ ar }: { ar: boolean }) {
  useGSAP(() => {
    registerMotion();
    let cancelled = false;
    const mm = gsap.matchMedia();
    const cleanups: (() => void)[] = [];

    // pointer → world: a mouse steers the torch; on touch screens a tap places it
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      world.pointer.active = true;
      world.pointer.touch = false;
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      world.pointer.last = performance.now();
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      world.pointer.active = true;
      world.pointer.touch = true;
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      world.pointer.last = performance.now();
    };
    const onLeave = () => (world.pointer.active = false);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    });

    // anchor links: inside the pinned film an element's position means nothing, so every
    // same-page link resolves through targetFor()
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = decodeURIComponent(a.hash.slice(1)) || "top";
      const y = targetFor(id);
      if (y === null) return;
      e.preventDefault();
      go(y);
      if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
      // move keyboard focus to the destination without a second jump
      let dest = document.getElementById(id);
      // a wrapper laid out with `display: contents` cannot take focus: its first beat does
      if (dest && getComputedStyle(dest).display === "contents") dest = dest.querySelector<HTMLElement>("[data-beat]") ?? dest;
      if (dest) {
        if (!dest.hasAttribute("tabindex")) dest.setAttribute("tabindex", "-1");
        dest.focus({ preventScroll: true });
      }
    };
    document.addEventListener("click", onClick);
    cleanups.push(() => document.removeEventListener("click", onClick));

    // keyboard: focusing something inside a film overlay that is not on screen brings it on screen
    const onFocus = (e: FocusEvent) => {
      if (!cine()) return;
      const beat = (e.target as Element | null)?.closest<HTMLElement>("[data-beat]");
      if (!beat || Number(getComputedStyle(beat).opacity) > 0.5) return;
      const anchor = BEAT_ANCHOR[beat.dataset.beat ?? ""];
      const y = anchor ? filmScrollFor(anchor) : null;
      if (y !== null) go(y, { immediate: true });
    };
    document.addEventListener("focusin", onFocus);
    cleanups.push(() => document.removeEventListener("focusin", onFocus));

    let stopFilm: (() => void) | null = null;

    const build = () => {
      if (cancelled) return;
      mm.add(
        {
          desktop: "(min-width: 900px) and (prefers-reduced-motion: no-preference)",
          mobile: "(max-width: 899px) and (prefers-reduced-motion: no-preference)",
          reduce: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          const { desktop, reduce } = context.conditions as { desktop: boolean; mobile: boolean; reduce: boolean };
          const ctx: MotionContext = { ar, dir: ar ? -1 : 1, desktop };
          const local: (() => void)[] = [];

          if (!reduce) {
            // smooth scrolling, driven by GSAP's ticker so ScrollTrigger and Lenis share one clock
            const lenis = new Lenis({
              autoRaf: false,
              anchors: false,
              lerp: 0.085,
              prevent: (node) => Boolean(node.closest?.("dialog, [data-lenis-prevent]")),
            });
            lenis.on("scroll", ScrollTrigger.update);
            const raf = (time: number) => lenis.raf(time * 1000);
            gsap.ticker.add(raf);
            gsap.ticker.lagSmoothing(0);
            setLenis(lenis);
            if (!world.revealed) {
              lenis.stop();
              const start = () => lenis.start();
              window.addEventListener(REVEAL_EVENT, start, { once: true });
              local.push(() => window.removeEventListener(REVEAL_EVENT, start));
            }
            local.push(() => {
              gsap.ticker.remove(raf);
              lenis.destroy();
              setLenis(null);
            });

            const header = document.querySelector<HTMLElement>("[data-header]");
            if (header) headerBehaviour(header);
          }

          // the film first: everything after it measures from where it ends
          const reel = document.querySelector<HTMLElement>("[data-reel]");
          if (reel && cine() && !reduce) {
            stopFilm = filmScene(reel, { ar });
            local.push(() => {
              stopFilm?.();
              stopFilm = null;
            });
          }

          // the opening title plays when the preloader opens
          const cityBeat = document.querySelector<HTMLElement>("[data-beat='city']");
          if (cityBeat && !reduce) {
            const intro = cityIntro(cityBeat, ctx);
            local.push(() => intro.revert());
            if (world.revealed) intro.progress(1);
            else {
              const play = () => intro.play();
              window.addEventListener(REVEAL_EVENT, play, { once: true });
              local.push(() => window.removeEventListener(REVEAL_EVENT, play));
            }
          }

          if (!reduce) {
            for (const section of document.querySelectorAll<HTMLElement>("[data-scene], [data-footer]")) {
              if (section.hasAttribute("data-footer")) {
                footerScene(section, ctx);
                continue;
              }
              const id = section.dataset.scene;
              const result = id ? scenes[id]?.(section, ctx) : undefined;
              if (typeof result === "function") local.push(result as () => void);
              section.querySelectorAll<HTMLElement>("[data-eyebrow]").forEach((el) => revealEyebrow(el, ctx));
              section.querySelectorAll<HTMLElement>("[data-lines]").forEach((el) => revealLines(el));
              section.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => revealBlock(el));
            }
          }

          ScrollTrigger.sort();
          ScrollTrigger.refresh();

          // arriving with a hash (#am-agency, #contact …): land there once everything is measured
          const id = decodeURIComponent(location.hash.slice(1));
          if (id) {
            const y = targetFor(id);
            if (y !== null) requestAnimationFrame(() => go(y, { immediate: true }));
          }
          return () => local.forEach((fn) => fn());
        }
      );
    };

    // if the GPU gives up mid-visit, the film becomes the still page: rebuild every trigger
    const onFail = () => {
      stopFilm?.();
      stopFilm = null;
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    window.addEventListener(FAIL_EVENT, onFail);
    cleanups.push(() => window.removeEventListener(FAIL_EVENT, onFail));

    // line splitting must measure the real fonts
    document.fonts.ready.then(build);
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);
    cleanups.push(() => window.removeEventListener("load", onLoad));

    return () => {
      cancelled = true;
      mm.revert();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
