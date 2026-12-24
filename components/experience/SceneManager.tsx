"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { cityIntro, headerBehaviour, registerMotion, revealBlock, revealEyebrow, revealLines, revealStill, type MotionContext } from "@/lib/animations/timelines";
import { filmRange, filmScene, filmScrollFor, wallScrollFor } from "@/lib/cinematic/film";
import { BEAT_ANCHOR } from "@/lib/cinematic/shots";
import { getLenis, setLenis } from "@/lib/scroll";
import { isCine as cine, whenChosen } from "@/lib/view";
import { FAIL_EVENT, REVEAL_EVENT, world } from "@/lib/world";

gsap.registerPlugin(useGSAP);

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

function jump(y: number) {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
}

let veil: gsap.core.Timeline | null = null;

/**
 * Goes to a scroll position. Near ones glide. A far one in the film dissolves through black instead of
 * racing past every light in between: easier on the eyes and on the graphics card.
 */
function go(y: number, { immediate = false } = {}) {
  const distance = Math.abs(y - window.scrollY);
  const shade = document.querySelector<HTMLElement>("[data-reel-fade]");
  if (immediate) return jump(y);
  if (cine() && shade && distance > window.innerHeight * 2.2) {
    veil?.kill();
    veil = gsap
      .timeline()
      .to(shade, { autoAlpha: 1, duration: 0.32, ease: "power2.in" })
      .add(() => jump(y))
      .to(shade, { autoAlpha: 0, duration: 0.7, ease: "power2.out" }, "+=0.12");
    return;
  }
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, { duration: Math.min(1.8, 0.9 + distance / 9000), force: true });
  else {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: y, behavior: still ? "auto" : "smooth" });
  }
}

/** The last frame of the film is its first frame, so the page can close the loop without a seam. */
function closeLoop() {
  jump(0);
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  // a link that was pressed at the far end is out of sight now: keyboard and screen reader start over too
  if (document.activeElement?.closest("[data-home]")) {
    const top = document.getElementById("top");
    if (top && !top.hasAttribute("tabindex")) top.setAttribute("tabindex", "-1");
    top?.focus({ preventScroll: true });
  }
}

/** Walks home: through the door, which opens into the studio, and up to the window. */
function walkHome() {
  const range = filmRange();
  const lenis = getLenis();
  if (!range || !lenis) return go(0);
  const distance = range.end - window.scrollY;
  const seconds = gsap.utils.clamp(2, 11, (distance / window.innerHeight) * 2.1);
  lenis.scrollTo(range.end, { duration: seconds, easing: gsap.parseEase("sine.inOut") as (t: number) => number, force: true, onComplete: closeLoop });
}

/**
 * Binds the scroll story together: smooth scrolling, the film's master timeline, anchor links that
 * land inside the pinned film, keyboard focus that brings the focused text on screen, and the loop
 * from the last frame back to the first. There is one scroll driver (Lenis) and one trigger (the film).
 */
export default function SceneManager({ ar }: { ar: boolean }) {
  useGSAP(() => {
    registerMotion();
    let cancelled = false;
    const mm = gsap.matchMedia();
    const cleanups: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
      window.addEventListener(type, fn, options);
      cleanups.push(() => window.removeEventListener(type, fn, options));
    };

    /* -------------------------------------------------- pointer → world */
    const point = (e: PointerEvent, touch: boolean) => {
      world.pointer.active = true;
      world.pointer.touch = touch;
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      world.pointer.last = performance.now();
    };
    on("pointermove", (e) => e.pointerType === "mouse" && point(e, false), { passive: true });
    on("pointerdown", (e) => e.pointerType !== "mouse" && point(e, true), { passive: true });
    const onLeave = () => (world.pointer.active = false);
    document.documentElement.addEventListener("pointerleave", onLeave);
    cleanups.push(() => document.documentElement.removeEventListener("pointerleave", onLeave));

    /* -------------------------------------------------- links */
    // inside the pinned film an element's position means nothing, so every same-page link resolves
    // through targetFor()
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      if (cine() && a.hasAttribute("data-home")) {
        e.preventDefault();
        walkHome();
        return;
      }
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
    on("popstate", () => {
      const y = targetFor(decodeURIComponent(location.hash.slice(1)) || "top");
      if (y !== null) go(y);
    });

    /* -------------------------------------------------- keyboard focus */
    // focusing something inside the film that is not on screen brings it on screen
    const onFocus = (e: FocusEvent) => {
      if (!cine() || !(e.target instanceof Element)) return;
      const target = e.target;
      if (target.closest("[data-wall-item]")) {
        if (target.matches("[tabindex='-1']")) return; // a link is already on its way here
        const box = target.getBoundingClientRect();
        const middle = (box.top + box.bottom) / 2 / window.innerHeight;
        if (world.reading > 0.98 && middle > 0.16 && middle < 0.84) return;
        const y = wallScrollFor(target);
        if (y !== null) go(y, { immediate: true });
        return;
      }
      const beat = target.closest<HTMLElement>("[data-beat]");
      if (!beat || target === beat || Number(getComputedStyle(beat).opacity) > 0.5) return;
      const anchor = BEAT_ANCHOR[beat.dataset.beat ?? ""];
      const y = anchor ? filmScrollFor(anchor) : null;
      if (y !== null) go(y, { immediate: true });
    };
    document.addEventListener("focusin", onFocus);
    cleanups.push(() => document.removeEventListener("focusin", onFocus));

    /* -------------------------------------------------- the loop */
    // resting at the last frame and then scrolling further continues from the first one. The rest
    // matters: a flick that merely arrives at the end must not run around again.
    let endSince = 0;
    let push = 0;
    const settledAtEnd = () => {
      const range = cine() ? filmRange() : null;
      if (!range || window.scrollY < range.end - 2) {
        endSince = 0;
        push = 0;
        return false;
      }
      if (!endSince) endSince = performance.now();
      return performance.now() - endSince > 700;
    };
    on("scroll", () => void settledAtEnd(), { passive: true });
    on(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.deltaY <= 0 || !settledAtEnd()) return;
        push += e.deltaY;
        if (push > 160) closeLoop();
      },
      { passive: true }
    );
    let touchY = 0;
    on("touchstart", (e) => (touchY = e.touches[0]?.clientY ?? 0), { passive: true });
    on(
      "touchmove",
      (e) => {
        if (touchY - (e.touches[0]?.clientY ?? touchY) > 56 && settledAtEnd()) closeLoop();
      },
      { passive: true }
    );
    on("keydown", (e) => {
      if (!["ArrowDown", "PageDown", " "].includes(e.key) || e.defaultPrevented) return;
      if ((e.target as Element | null)?.closest?.("input, textarea, button, a, select, dialog")) return;
      if (settledAtEnd()) {
        e.preventDefault();
        closeLoop();
      }
    });

    /* -------------------------------------------------- building it */
    let stopFilm: (() => void) | null = null;

    const build = () => {
      if (cancelled) return;
      mm.add(
        { motion: "(prefers-reduced-motion: no-preference)", reduce: "(prefers-reduced-motion: reduce)" },
        (context) => {
          const { reduce } = context.conditions as { motion: boolean; reduce: boolean };
          const ctx: MotionContext = { ar, dir: ar ? -1 : 1 };
          const local: (() => void)[] = [];

          if (!reduce) {
            // smooth scrolling, driven by GSAP's ticker so ScrollTrigger and Lenis share one clock
            const lenis = new Lenis({
              autoRaf: false,
              anchors: false,
              // a slow, heavy camera: one notch of the wheel is about one step along the corridor
              lerp: 0.06,
              wheelMultiplier: 0.75,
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

          const reel = document.querySelector<HTMLElement>("[data-reel]");
          const film = Boolean(reel && cine() && !reduce);
          if (reel && film) {
            stopFilm = filmScene(reel);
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

          // the still version: the same text as an ordinary page, revealed quietly as it is reached
          if (!reduce && !film) {
            document.querySelectorAll<HTMLElement>("[data-eyebrow]").forEach((el) => revealEyebrow(el, ctx));
            document.querySelectorAll<HTMLElement>("[data-lines]").forEach((el) => revealLines(el));
            document.querySelectorAll<HTMLElement>("[data-reveal], .case-panel, .wall-service, .wall-step, .wall-groups > div").forEach((el) => revealBlock(el));
            document.querySelectorAll<HTMLElement>("[data-still]").forEach((el) => revealStill(el));
          }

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

    // if the GPU gives up mid-visit, the film becomes the still page
    const onFail = () => {
      stopFilm?.();
      stopFilm = null;
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    window.addEventListener(FAIL_EVENT, onFail);
    cleanups.push(() => window.removeEventListener(FAIL_EVENT, onFail));

    // line splitting and the wall must measure the real fonts, in the version the visitor chose
    cleanups.push(whenChosen(() => void document.fonts.ready.then(build)));
    on("load", () => ScrollTrigger.refresh());

    return () => {
      cancelled = true;
      veil?.kill();
      mm.revert();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
