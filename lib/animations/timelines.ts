/**
 * Every scroll timeline of the film, kept apart from the markup.
 *
 * Scenes are plain server-rendered HTML with data attributes; these functions find their
 * parts and choreograph them. The film's own master timeline (camera, light and overlays)
 * lives in lib/cinematic/film.ts.
 *
 * Rules that hold everywhere:
 * - Without JavaScript or with reduced motion nothing is hidden: CSS shows the end state,
 *   and every tween here starts from a state it sets itself.
 * - Arabic is split into words, never letters, so letters stay joined.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";

export interface MotionContext {
  /** Arabic page: split by words only. */
  ar: boolean;
  /** 1 for left-to-right, -1 for right-to-left. */
  dir: 1 | -1;
  /** Wide screen with motion allowed: pinned, scrubbed scenes. Otherwise lighter scroll reveals. */
  desktop: boolean;
}

export const EASE = { out: "lights", inOut: "drift", in: "power3.in" } as const;
export const DUR = { micro: 0.18, ui: 0.32, reveal: 1.15, hero: 1.5 } as const;

let registered = false;

export function registerMotion() {
  if (registered) return;
  registered = true;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, ScrambleTextPlugin);
  // a long, soft landing: things arrive quickly and settle like a dimmer reaching full
  CustomEase.create("lights", "M0,0 C0.12,0.86 0.26,1 1,1");
  CustomEase.create("drift", "M0,0 C0.6,0 0.25,1 1,1");
  gsap.defaults({ ease: EASE.out, duration: DUR.reveal });
  ScrollTrigger.config({ ignoreMobileResize: true });
}

const q = <T extends Element = HTMLElement>(root: ParentNode, sel: string) => Array.from(root.querySelectorAll<T>(sel));
const q1 = <T extends Element = HTMLElement>(root: ParentNode, sel: string) => root.querySelector<T>(sel);

/* ------------------------------------------------------------------ shared reveals */

/** Titles rise line by line out of a mask as they enter. */
export function revealLines(el: HTMLElement) {
  SplitText.create(el, {
    type: "lines",
    mask: "lines",
    linesClass: "split-line",
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 112,
        duration: DUR.reveal,
        stagger: 0.09,
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      }),
  });
}

/** Small mono labels decode into place (English), or simply fade (Arabic). */
export function revealEyebrow(el: HTMLElement, ctx: MotionContext) {
  const text = el.textContent ?? "";
  const st = { trigger: el, start: "top 92%", once: true };
  if (ctx.ar) {
    gsap.from(el, { autoAlpha: 0, y: 10, duration: 0.9, scrollTrigger: st });
    return;
  }
  gsap.to(el, { duration: 1.2, scrambleText: { text, chars: "01·—/+", speed: 0.6, revealDelay: 0.25 }, scrollTrigger: st, ease: "none" });
}

/** Blocks fade up a little as they enter. */
export function revealBlock(el: HTMLElement) {
  gsap.from(el, { y: 40, autoAlpha: 0, duration: 1, scrollTrigger: { trigger: el, start: "top 90%", once: true } });
}

/* ------------------------------------------------------------------ 01 · the city */

/**
 * The opening title of the film: the name rises letter by letter (whole words in Arabic, so the
 * letters stay joined) and the rest of the city beat follows. Played when the preloader opens.
 */
export function cityIntro(root: HTMLElement, ctx: MotionContext) {
  const words = q(root, ".city-name > span");
  const pieces = words.flatMap((w) => {
    const s = SplitText.create(w, { type: ctx.ar ? "words" : "chars", mask: ctx.ar ? "words" : "chars", charsClass: "city-char", wordsClass: "city-char" });
    return ctx.ar ? s.words : s.chars;
  });
  // (the pins are placed by the 3D camera every frame, so they are left out)
  const rest = q(root, ".city-top, .city-bottom");
  return gsap
    .timeline({ paused: true })
    .from(pieces, { yPercent: 115, duration: DUR.hero, stagger: { each: 0.045, from: ctx.dir === 1 ? "start" : "end" } }, 0)
    .from(rest, { y: 18, autoAlpha: 0, duration: 1.1, stagger: 0.06 }, 0.4);
}

/* ------------------------------------------------------------------ 04 · services */

/** The building switches its floors on one by one as each service reaches the middle of the screen. */
export function servicesScene(root: HTMLElement) {
  const list = q1(root, "[data-floors]");
  const floors = q(root, "[data-floor]");
  if (!list || !floors.length) return;
  floors.forEach((f) =>
    gsap.fromTo(f, { "--on": 0 }, { "--on": 1, ease: "none", scrollTrigger: { trigger: f, start: "top 78%", end: "top 48%", scrub: true } })
  );
}

/* ------------------------------------------------------------------ 05 · process */

/** Four steps slide past (in the reading direction) while the door swings open. */
export function processScene(root: HTMLElement, ctx: MotionContext) {
  const pin = q1(root, "[data-process-pin]");
  const track = q1(root, "[data-track]");
  const bar = q1(root, "[data-progress]");
  const steps = q(root, "[data-step]");
  if (!pin || !track) return;
  const setActive = (p: number) => {
    const idx = Math.min(steps.length - 1, Math.floor(p * steps.length));
    steps.forEach((s, i) => s.classList.toggle("is-active", i <= idx));
  };
  root.dataset.tracking = ""; // the steps light one by one only while this scene drives them
  setActive(0);
  if (ctx.desktop) {
    const distance = () => Math.max(0, track.scrollWidth - pin.clientWidth);
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: pin,
        start: "top top",
        end: () => `+=${distance() + window.innerHeight * 0.4}`,
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: (self) => setActive(self.progress),
      },
    });
    tl.to(track, { x: () => -distance() * ctx.dir, ease: "none", duration: 1 }, 0);
    if (bar) tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: "none", duration: 1 }, 0);
  } else {
    ScrollTrigger.create({ trigger: root, start: "top 50%", end: "bottom 60%", onUpdate: (self) => setActive(self.progress) });
    if (bar) gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: root, start: "top 50%", end: "bottom 60%", scrub: true } });
  }
}

/* ------------------------------------------------------------------ 06 · about */

/** The tools marquee speeds up, and reverses, with the scroll. */
export function aboutScene(root: HTMLElement, ctx: MotionContext) {
  const rows = q(root, "[data-marquee]");
  const loops = rows.map((row, i) => {
    const inner = q1(row, "[data-marquee-inner]");
    if (!inner) return null;
    const sign = (i % 2 === 0 ? -1 : 1) * ctx.dir;
    return gsap.fromTo(inner, { xPercent: sign < 0 ? 0 : -50 }, { xPercent: sign < 0 ? -50 : 0, duration: 38, ease: "none", repeat: -1 });
  });
  let boost = 1;
  ScrollTrigger.create({
    trigger: root,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (self) => {
      boost = gsap.utils.clamp(1, 6, 1 + Math.abs(self.getVelocity()) / 350) * (self.direction < 0 ? -1 : 1);
    },
  });
  const tick = () => {
    boost += (1 - boost) * 0.06;
    for (const l of loops) l?.timeScale(boost);
  };
  gsap.ticker.add(tick);
  return () => gsap.ticker.remove(tick);
}

/* ------------------------------------------------------------------ footer */

export function footerScene(root: HTMLElement, ctx: MotionContext) {
  // daylight: the film's HUD bows out once the footer rises into view
  ScrollTrigger.create({ trigger: root, start: "top 70%", toggleClass: { targets: document.documentElement, className: "at-footer" } });
  const mark = q1(root, "[data-wordmark]");
  if (!mark) return;
  const split = SplitText.create(mark, { type: ctx.ar ? "words" : "chars", charsClass: "wm-char", wordsClass: "wm-char", mask: ctx.ar ? "words" : "chars" });
  gsap.from(ctx.ar ? split.words : split.chars, {
    yPercent: 100,
    ease: "none",
    stagger: 0.04,
    scrollTrigger: { trigger: root, start: "top 85%", end: "bottom bottom", scrub: 0.6 },
  });
}

/* ------------------------------------------------------------------ header */

export function headerBehaviour(header: HTMLElement) {
  ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate: (self) => {
      const y = self.scroll();
      header.classList.toggle("is-hidden", self.direction === 1 && y > window.innerHeight * 0.6);
      header.classList.toggle("is-solid", y > 40);
    },
  });
}
