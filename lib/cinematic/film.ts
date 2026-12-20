/**
 * The master timeline of the film.
 *
 * One GSAP timeline, scrubbed by the scroll across the tall `[data-reel]` section, owns
 * everything that changes during the film: the timeline time the camera reads (lib/world), the
 * light levels of the 3D world, and the DOM overlays. Every camera keyframe is a label on it
 * (CITY, WINDOW_REVEAL, … CINEMATIC_END), so overlays and lights are placed by name, and scrolling
 * back plays everything in reverse exactly.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { getLenis } from "@/lib/scroll";
import { world } from "@/lib/world";
import { cameraTrack } from "./camera";
import { ANCHORS, BEATS, SHOTS } from "./shots";

let active: { st: ScrollTrigger; duration: number; labels: Record<string, number> } | null = null;

/** Scroll position (px) that shows an in-film anchor, or null when the film is not running. */
export function filmScrollFor(id: string): number | null {
  const a = ANCHORS[id];
  if (!a || !active) return null;
  const { st, duration, labels } = active;
  const time = Math.min(duration, (labels[a.label] ?? 0) + a.offset);
  return st.start + (time / duration) * (st.end - st.start);
}

export const filmRange = () => (active ? { start: active.st.start, end: active.st.end } : null);

interface FilmOptions {
  ar: boolean;
}

export function filmScene(reel: HTMLElement, { ar }: FilmOptions) {
  const track = cameraTrack();
  const L = track.labels;
  const D = track.duration;
  const hold = (label: string) => SHOTS.find((s) => s.label === label)?.hold ?? 0;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => reel.querySelector<T>(sel);

  // the state the film starts from (also what a reload mid-film rebuilds from)
  Object.assign(world, { time: 0, lights: 0, name: 0, spot: 0, focus: 0, doors: 0, hall: 0, p1: 0.55, p2: 0.55, p3: 0.5, exposure: 1 });

  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  for (const [label, time] of Object.entries(L)) tl.addLabel(label, time);
  tl.fromTo(world, { time: 0 }, { time: D, duration: D, ease: "none", immediateRender: false }, 0);

  /* ------------------------------------------------------------ the world's light, scene by scene */
  const ramp = (prop: keyof typeof world, from: number, to: number, a: number, b: number, ease = "sine.inOut") =>
    tl.fromTo(world, { [prop]: from }, { [prop]: to, duration: Math.max(0.01, b - a), ease, immediateRender: false }, a);

  ramp("lights", 0, 1, L.ROOM_REVEAL + 0.55, L.CORRIDOR_ENTER, "power1.inOut");
  ramp("name", 0, 1, L.CHARACTER_REVEAL - 0.7, L.CHARACTER_REVEAL + 0.25, "power2.out");
  ramp("spot", 0, 1, L.CHARACTER_SPOTLIGHT - 1.3, L.CHARACTER_SPOTLIGHT - 0.1);
  ramp("focus", 0, 1, L.CHARACTER_SPOTLIGHT - 1.3, L.CHARACTER_SPOTLIGHT - 0.1);
  ramp("spot", 1, 0, L.CHARACTER_SPOTLIGHT + 0.2, L.CHARACTER_SPOTLIGHT + 1.0);
  ramp("focus", 1, 0, L.CHARACTER_SPOTLIGHT + 0.2, L.CHARACTER_SPOTLIGHT + 1.0);
  ramp("p1", 0.55, 1, L.AL_BAN_APPROACH - 1.5, L.AL_BAN_APPROACH - 0.2);
  ramp("p1", 1, 0.7, L.AL_BAN_RESUME, L.AL_BAN_RESUME + 1);
  ramp("p2", 0.55, 1, L.AGENCY_APPROACH - 1.4, L.AGENCY_APPROACH - 0.2);
  ramp("p2", 1, 0.7, L.AGENCY_RESUME, L.AGENCY_RESUME + 1);
  ramp("p3", 0.5, 1, L.NEW_BUSINESS_REVEAL - 1.3, L.NEW_BUSINESS_REVEAL);
  ramp("doors", 0, 1, L.CORRIDOR_EXIT - 0.9, L.CORRIDOR_OPEN - 0.5, "power2.inOut");
  ramp("hall", 0, 1, L.CORRIDOR_EXIT - 0.4, L.CINEMATIC_END);
  ramp("exposure", 1, 1.12, L.CORRIDOR_OPEN, L.CINEMATIC_END);

  /* ------------------------------------------------------------ the overlays */
  // opacity only (never visibility): hidden overlays stay in the accessibility tree and reachable by
  // keyboard — focusing one scrolls the film to it (components/experience/SceneManager.tsx)
  const beats = Array.from(reel.querySelectorAll<HTMLElement>("[data-beat]"));
  gsap.set(beats, { opacity: 0, pointerEvents: "none" });
  const city = q("[data-beat='city']");
  if (city) gsap.set(city, { opacity: 1, pointerEvents: "auto" });

  const window_ = (sel: string, inA: number, inB: number, outA: number, outB: number) => {
    const el = q(sel);
    if (!el) return;
    if (inB > inA) {
      tl.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: inB - inA, ease: "power2.out", immediateRender: false }, inA);
      tl.set(el, { pointerEvents: "auto" }, (inA + inB) / 2);
    }
    tl.fromTo(el, { opacity: 1, y: 0 }, { opacity: 0, y: -22, duration: outB - outA, ease: "power2.in", immediateRender: false }, outA);
    tl.set(el, { pointerEvents: "none" }, (outA + outB) / 2);
  };

  window_("[data-beat='city']", 0, 0, L.CITY + hold("CITY") * 0.5, L.CITY + hold("CITY") + 0.35);
  window_("[data-beat='studio']", L.ROOM_REVEAL - 0.6, L.ROOM_REVEAL - 0.05, L.ROOM_REVEAL + hold("ROOM_REVEAL") - 0.1, L.ROOM_REVEAL + hold("ROOM_REVEAL") + 0.45);
  window_("[data-beat='developer']", L.CHARACTER_REVEAL - 0.3, L.CHARACTER_REVEAL + 0.15, L.CHARACTER_SPOTLIGHT + 0.25, L.CHARACTER_SPOTLIGHT + 0.75);
  window_("[data-beat='marj']", L.AL_BAN_APPROACH - 0.6, L.AL_BAN_APPROACH, L.AL_BAN_RETURN - 0.35, L.AL_BAN_RETURN + 0.25);
  window_("[data-beat='agency']", L.AGENCY_APPROACH - 0.6, L.AGENCY_APPROACH, L.AGENCY_RETURN - 0.35, L.AGENCY_RETURN + 0.25);
  window_("[data-beat='yours']", L.NEW_BUSINESS_REVEAL - 0.7, L.NEW_BUSINESS_REVEAL - 0.05, L.NEW_BUSINESS_REVEAL + hold("NEW_BUSINESS_REVEAL") - 0.15, L.NEW_BUSINESS_REVEAL + hold("NEW_BUSINESS_REVEAL") + 0.35);

  // the developer: the hint comes up with the torch
  const hint = q(".dev-hint");
  if (hint) tl.fromTo(hint, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, immediateRender: false }, L.CHARACTER_SPOTLIGHT - 1.1);

  // the studio statement lights word by word as the room is revealed
  const statement = q(".studio-text");
  if (statement) {
    const split = SplitText.create(statement, { type: "words", wordsClass: "word" });
    tl.fromTo(split.words, { opacity: 0.16 }, { opacity: 1, duration: 0.6, stagger: 0.7 / split.words.length, immediateRender: false }, L.ROOM_REVEAL - 0.25);
  }
  // BUILD YOUR BUSINESS rises word by word (Arabic stays in whole words)
  const build = q(".build-title");
  if (build) {
    const split = SplitText.create(build, { type: "words", mask: "words", wordsClass: "word" });
    tl.fromTo(split.words, { yPercent: 110 }, { yPercent: 0, duration: 0.55, stagger: 0.12, ease: "power3.out", immediateRender: false }, L.NEW_BUSINESS_REVEAL - 0.45);
  }

  // the end: the hall's light fills the frame, then the page takes over in the same light
  const fade = q("[data-reel-fade]");
  if (fade) tl.fromTo(fade, { autoAlpha: 0 }, { autoAlpha: 1, duration: hold("CINEMATIC_END") * 0.9, ease: "power1.in", immediateRender: false }, L.CINEMATIC_END);
  const skip = q("[data-reel-skip]");
  if (skip) tl.to(skip, { autoAlpha: 0, duration: 0.4, immediateRender: false }, L.CORRIDOR_OPEN);

  // pad the timeline so its duration equals the camera track exactly
  tl.set({}, {}, D);

  const beatStarts = BEATS.map((b) => L[b.from] ?? 0);
  const st = ScrollTrigger.create({
    trigger: reel,
    start: "top top",
    end: "bottom bottom",
    animation: tl,
    scrub: true,
    onUpdate: (self) => {
      world.progress = self.progress;
      let beat = 0;
      for (let i = 0; i < beatStarts.length; i++) if (world.time >= beatStarts[i] - 0.25) beat = i;
      world.beat = beat;
    },
  });
  active = { st, duration: D, labels: L };
  // `?debug`: lets a test step the film to any label (see docs/CINEMATIC.md, "Verification")
  if (new URLSearchParams(window.location.search).has("debug")) {
    const scrollFor = (label: string, offset = 0) => st.start + (((L[label] ?? 0) + offset) / D) * (st.end - st.start);
    const go = (label: string, offset = 0) => {
      const y = scrollFor(label, offset);
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
      return y;
    };
    Object.assign(window, { __film: { labels: L, duration: D, scrollFor, go, world } });
  }
  reel.dataset.direction = ar ? "rtl" : "ltr";

  return () => {
    st.kill();
    tl.kill();
    gsap.set(beats, { clearProps: "all" });
    active = null;
  };
}
