/**
 * Every scroll timeline of the film, kept apart from the markup.
 *
 * Scenes are plain server-rendered HTML with data attributes; these functions find their
 * parts and choreograph them. They animate the DOM and the WebGL world (`world`) from the
 * same timelines, so text, light and camera always move together.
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
import { world } from "@/lib/world";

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

/* ------------------------------------------------------------------ 01 · hero */

/** Returns the intro, played when the preloader opens. The name also parts as you scroll away. */
export function heroScene(root: HTMLElement, ctx: MotionContext) {
  const words = q(root, "[data-hero-word]");
  const pieces = words.flatMap((w) => {
    const s = SplitText.create(w, { type: ctx.ar ? "words" : "chars", charsClass: "hero-char", wordsClass: "hero-char" });
    return ctx.ar ? s.words : s.chars;
  });
  const fades = q(root, "[data-hero-fade]");
  const intro = gsap.timeline({ paused: true });
  intro
    .from(pieces, { yPercent: 120, rotate: ctx.ar ? 0 : 6, duration: DUR.hero, stagger: { each: 0.045, from: ctx.dir === 1 ? "start" : "end" } }, 0)
    .from(fades, { y: 22, autoAlpha: 0, duration: 1.1, stagger: 0.08 }, 0.45);

  // scrolling away: the two names drift apart and dim, like headlights passing
  const [first, last] = q(root, "[data-hero-line]");
  const out = gsap.timeline({ scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.6 } });
  if (first) out.to(first, { xPercent: -14 * ctx.dir, autoAlpha: 0.15, ease: "none" }, 0);
  if (last) out.to(last, { xPercent: 14 * ctx.dir, autoAlpha: 0.15, ease: "none" }, 0);
  out.to(q(root, "[data-hero-drift]"), { yPercent: -60, autoAlpha: 0, ease: "none" }, 0);
  return intro;
}

/**
 * The cursor is a torch, and the name in the hero is lit by it: letters near the pointer warm up
 * and lift a little, then cool down again as it leaves. Colour and a tiny lift only, so the
 * letters never change width and nothing reflows. Mouse only; returns its own clean-up.
 */
export function heroTorch(root: HTMLElement) {
  const chars = q(root, ".hero-char");
  if (!chars.length) return () => {};
  const lit = chars.map(() => 0);
  const tick = () => {
    const hot = world.pointer.active && window.scrollY < window.innerHeight * 0.9;
    if (!hot && lit.every((v) => v === 0)) return;
    const px = ((world.pointer.x + 1) / 2) * window.innerWidth;
    const py = ((1 - world.pointer.y) / 2) * window.innerHeight;
    const reach = Math.max(130, window.innerWidth * 0.12);
    // read every position first, then write: the letters move (intro, scroll), so they are
    // measured as they are right now, in one pass, with no layout thrashing
    const boxes = hot ? chars.map((el) => el.getBoundingClientRect()) : [];
    chars.forEach((el, i) => {
      let target = 0;
      if (hot) {
        const b = boxes[i];
        const d = Math.hypot(b.left + b.width / 2 - px, b.top + b.height / 2 - py);
        const t = 1 - gsap.utils.clamp(0, 1, d / reach);
        target = t * t * (3 - 2 * t);
      }
      const prev = lit[i];
      lit[i] += (target - lit[i]) * (target > lit[i] ? 0.22 : 0.07);
      if (lit[i] < 0.002) lit[i] = 0;
      if (lit[i] !== prev) el.style.setProperty("--lit", lit[i].toFixed(3));
    });
  };
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    chars.forEach((el) => el.style.removeProperty("--lit"));
  };
}

/* ------------------------------------------------------------------ 02 · manifesto */

/** The statement switches on word by word while the camera glides into the city. */
export function manifestoScene(root: HTMLElement, ctx: MotionContext) {
  const text = q1(root, "[data-manifesto]");
  if (!text) return;
  const split = SplitText.create(text, { type: "words", wordsClass: "m-word" });
  const tl = gsap.timeline({
    scrollTrigger: ctx.desktop
      ? { trigger: root, start: "top top", end: "+=150%", pin: true, scrub: 0.5 }
      : { trigger: text, start: "top 80%", end: "bottom 45%", scrub: 0.5 },
  });
  tl.fromTo(split.words, { opacity: 0.12 }, { opacity: 1, stagger: 0.12, duration: 0.5, ease: "none" }, 0);
  const mark = q1(root, "mark");
  if (mark) tl.fromTo(mark, { "--glow": 0 }, { "--glow": 1, duration: 0.6, ease: "none" }, tl.duration() * 0.55);
  tl.fromTo(world, { dolly: 0 }, { dolly: ctx.desktop ? 1 : 0.6, duration: tl.duration(), ease: "none" }, 0);
}

/* ------------------------------------------------------------------ 03 · work */

/** Each project's arched window opens into the real, live site. */
export function workScene(root: HTMLElement, ctx: MotionContext) {
  const cases = q(root, "[data-case]");
  cases.forEach((c) => {
    const stage = q1(c, "[data-case-stage]");
    const frame = q1(c, "[data-case-frame]");
    const art = q1(c, "[data-case-art]");
    const info = q1(c, "[data-case-info]");
    if (!stage || !frame) return;
    if (ctx.desktop) {
      const from =
        ctx.dir === 1 ? "inset(10% 6% 5% 58% round 999px 999px 14px 14px)" : "inset(10% 58% 5% 6% round 999px 999px 14px 14px)";
      const tl = gsap.timeline({ scrollTrigger: { trigger: stage, start: "top top", end: "+=130%", pin: true, scrub: 0.6, anticipatePin: 1 } });
      tl.fromTo(frame, { clipPath: from }, { clipPath: "inset(0% 0% 0% 0% round 18px 18px 18px 18px)", duration: 1, ease: "power2.inOut" }, 0);
      if (art) {
        tl.fromTo(art, { scale: 1.3 }, { scale: 1, duration: 1, ease: "none" }, 0);
        // the artwork gives way to the live site only where the site can be shown in a frame
        if (c.dataset.live !== undefined) tl.to(art, { autoAlpha: 0, duration: 0.22, ease: "none" }, 0.86);
      }
      if (info) tl.to(info, { xPercent: -22 * ctx.dir, autoAlpha: 0, duration: 0.45, ease: EASE.in }, 0.3);
      tl.to({}, { duration: 0.3 });
    } else {
      gsap.fromTo(
        frame,
        { clipPath: "inset(8% 18% 0% 18% round 999px 999px 12px 12px)" },
        { clipPath: "inset(0% 0% 0% 0% round 14px 14px 14px 14px)", duration: 1.4, ease: EASE.inOut, scrollTrigger: { trigger: frame, start: "top 85%", once: true } }
      );
    }
  });
  // while a project's text is on screen the light behind it steps back, so the copy stays readable
  cases.forEach((c) => {
    const details = q1(c, ".case-details");
    if (!details) return;
    gsap
      .timeline({ scrollTrigger: { trigger: details, start: "top 92%", end: "bottom 12%", scrub: true } })
      .fromTo(world, { mute: 0 }, { mute: 1, duration: 0.22, ease: "none" })
      .to(world, { mute: 1, duration: 0.56, ease: "none" })
      .to(world, { mute: 0, duration: 0.22, ease: "none" });
  });
  // the warm window is lit for the first project, the cool one for the second
  if (cases[1])
    gsap.fromTo(world, { focus: 0 }, { focus: 1, ease: "none", scrollTrigger: { trigger: cases[1], start: "top 75%", end: "top 25%", scrub: true } });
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
  gsap.fromTo(world, { floor: 0 }, { floor: floors.length, ease: "none", scrollTrigger: { trigger: list, start: "top 70%", end: "bottom 55%", scrub: true } });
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
    tl.fromTo(world, { open: 0 }, { open: 1, ease: "none", duration: 1 }, 0);
  } else {
    gsap.fromTo(world, { open: 0 }, { open: 1, ease: "none", scrollTrigger: { trigger: root, start: "top 50%", end: "bottom 60%", scrub: true, onUpdate: (self) => setActive(self.progress) } });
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
