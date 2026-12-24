/**
 * The small timelines around the film, kept apart from the markup: the opening title, the header, and
 * the quiet reveals of the still version. The film's own master timeline (camera, light, overlays and
 * the writing on the wall) lives in lib/cinematic/film.ts.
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

/** Pictures of the simple page: each opens like a shutter as it enters, and drifts a little inside its frame. */
export function revealStill(el: HTMLElement) {
  const img = q1(el, "[data-still-img]");
  if (!img) return;
  const top = el.getBoundingClientRect().top + window.scrollY < window.innerHeight * 0.5;
  if (!top) {
    gsap.fromTo(
      el,
      { clipPath: "inset(12% 5% 0% 5%)", autoAlpha: 0 },
      { clipPath: "inset(0% 0% 0% 0%)", autoAlpha: 1, duration: 1.3, clearProps: "clipPath,opacity,visibility", scrollTrigger: { trigger: el, start: "top 86%", once: true } }
    );
  }
  gsap.fromTo(
    q(el, "[data-still-img]"),
    { yPercent: top ? 0 : -4 },
    { yPercent: top ? 9 : 4, ease: "none", scrollTrigger: { trigger: el, start: top ? "top top" : "top bottom", end: "bottom top", scrub: true } }
  );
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
