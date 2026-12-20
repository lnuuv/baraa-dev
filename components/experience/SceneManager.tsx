"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  aboutScene,
  footerScene,
  headerBehaviour,
  heroScene,
  heroTorch,
  manifestoScene,
  processScene,
  registerMotion,
  revealBlock,
  revealEyebrow,
  revealLines,
  servicesScene,
  workScene,
  type MotionContext,
} from "@/lib/animations/timelines";
import { setLenis } from "@/lib/scroll";
import { REVEAL_EVENT, SCENES, world } from "@/lib/world";

gsap.registerPlugin(useGSAP);

const scenes: Record<string, (root: HTMLElement, ctx: MotionContext) => unknown> = {
  manifesto: manifestoScene,
  work: workScene,
  services: servicesScene,
  process: processScene,
  about: aboutScene,
};

/**
 * Binds the scroll story together: smooth scrolling, every scene's timeline (built in page
 * order so pinned scenes measure correctly), and the tracker that tells the WebGL world
 * which act of the film is on screen.
 */
export default function SceneManager({ ar }: { ar: boolean }) {
  useGSAP(() => {
    registerMotion();
    let cancelled = false;
    const mm = gsap.matchMedia();
    const cleanups: (() => void)[] = [];

    // pointer → world (mouse only: on touch there is no torch)
    const onMove = (e: PointerEvent) => {
      world.pointer.active = e.pointerType === "mouse";
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      // a soft sheen follows the pointer across a project window
      if (e.pointerType === "mouse") {
        const frame = (e.target as Element | null)?.closest<HTMLElement>(".case-frame");
        if (frame) {
          const b = frame.getBoundingClientRect();
          frame.style.setProperty("--mx", `${(e.clientX - b.left).toFixed(0)}px`);
          frame.style.setProperty("--my", `${(e.clientY - b.top).toFixed(0)}px`);
        }
      }
    };
    const onLeave = () => (world.pointer.active = false);
    // hovering or focusing a hillside sign lights its building
    const onOver = (e: Event) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-landmark]");
      world.hover = el ? Number(el.dataset.index) : 0;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("focusin", onOver);
    cleanups.push(() => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onOver);
    });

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
              anchors: true,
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

            // scroll speed drives the light (stretch, wider lens) and tilts the big headings a touch
            const skewEls = Array.from(document.querySelectorAll<HTMLElement>(".display, .case-title"));
            const setSkew = skewEls.map((el) => gsap.quickSetter(el, "skewY", "deg") as (v: number) => void);
            let lastSkew = 0;
            let lastY = window.scrollY;
            // measured from the real scroll position, frame to frame (Lenis keeps reporting its
            // last speed after a jump, which would leave the light smeared)
            const velocityTick = (_time: number, deltaTime: number) => {
              const y = window.scrollY;
              const perFrame = ((y - lastY) * 16.7) / Math.max(deltaTime, 8);
              lastY = y;
              const v = gsap.utils.clamp(-1, 1, perFrame / 70);
              world.velocity = v;
              const skew = gsap.utils.clamp(-2.4, 2.4, -v * 3);
              if (Math.abs(skew - lastSkew) > 0.005) {
                lastSkew = skew;
                setSkew.forEach((set) => set(skew));
              }
            };
            gsap.ticker.add(velocityTick);
            local.push(() => {
              gsap.ticker.remove(velocityTick);
              world.velocity = 0;
              gsap.set(skewEls, { clearProps: "transform" });
            });

            // every section in page order: its own scene first, then its generic reveals
            const header = document.querySelector<HTMLElement>("[data-header]");
            if (header) headerBehaviour(header);
            for (const section of document.querySelectorAll<HTMLElement>("[data-scene], [data-footer]")) {
              const id = section.dataset.scene;
              if (id === "hero") {
                const intro = heroScene(section, ctx);
                // after heroScene: it is what splits the name into the letters the torch lights
                if (desktop) local.push(heroTorch(section));
                if (world.revealed) intro.play();
                else {
                  const play = () => intro.play();
                  window.addEventListener(REVEAL_EVENT, play, { once: true });
                  local.push(() => window.removeEventListener(REVEAL_EVENT, play));
                }
                continue;
              }
              if (section.hasAttribute("data-footer")) {
                footerScene(section, ctx);
                continue;
              }
              const result = id ? scenes[id]?.(section, ctx) : undefined;
              if (typeof result === "function") local.push(result as () => void);
              section.querySelectorAll<HTMLElement>("[data-eyebrow]").forEach((el) => revealEyebrow(el, ctx));
              section.querySelectorAll<HTMLElement>("[data-lines]").forEach((el) => revealLines(el));
              section.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => revealBlock(el));
            }
          }

          // which act is on screen: one trigger per section, read every tick
          const tracked = SCENES.map((cfg) => document.getElementById(cfg.id));
          const triggers = tracked.map((el, i) =>
            i === 0 || !el ? null : ScrollTrigger.create({ trigger: el, start: "top 68%", end: "top 8%" })
          );
          let lastKey = "";
          // light spilling through the open door in the process scene
          const raysEl = reduce ? null : document.querySelector<HTMLElement>("[data-rays]");
          const setRays = raysEl ? (gsap.quickSetter(raysEl, "opacity") as (v: number) => void) : null;
          let lastRays = -1;
          const track = () => {
            let f: number = SCENES[0].formation;
            let dim: number = SCENES[0].dim;
            let current = 0;
            triggers.forEach((st, i) => {
              if (!st || st.progress <= 0) return;
              const a = SCENES[i - 1];
              const b = SCENES[i];
              f = a.formation + (b.formation - a.formation) * st.progress;
              dim = a.dim + (b.dim - a.dim) * st.progress;
              if (st.progress > 0.5) current = i;
            });
            world.scene = f;
            world.dim = dim;
            world.current = current;
            if (setRays) {
              const presence = 1 - gsap.utils.clamp(0, 1, Math.abs(f - 3) * 1.6);
              const o = presence * world.open;
              if (Math.abs(o - lastRays) > 0.004) {
                lastRays = o;
                setRays(o);
              }
            }
            if (reduce) {
              // on-demand rendering: ask for a frame only when something visible changed
              const key = `${Math.round(f)}|${window.scrollY}|${world.glow}`;
              if (key !== lastKey) {
                lastKey = key;
                world.invalidate();
              }
            }
          };
          gsap.ticker.add(track);
          local.push(() => gsap.ticker.remove(track));

          ScrollTrigger.sort();
          ScrollTrigger.refresh();
          return () => local.forEach((fn) => fn());
        }
      );
    };

    // line splitting must measure the real fonts
    document.fonts.ready.then(build);
    // pinned scenes need fresh measurements once images have their size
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
