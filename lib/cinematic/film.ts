/**
 * The master timeline of the film.
 *
 * One GSAP timeline owns everything that changes during the film: the timeline time the camera reads
 * (lib/world), the light levels of the 3D world, and the DOM overlays. Every camera keyframe is a label
 * on it (CITY, WINDOW_REVEAL, … HOME), so overlays and lights are placed by name, and scrolling back
 * plays everything in reverse exactly.
 *
 * One ScrollTrigger drives it through a scroll map: equal scroll per timeline unit everywhere, except
 * during the reading hold in the final room, whose length is however long the writing on the wall is
 * (lib/cinematic/wall.ts). The map is invertible, so any anchor has exactly one scroll position.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { getLenis } from "@/lib/scroll";
import { world } from "@/lib/world";
import { cameraTrack } from "./camera";
import { ANCHORS, BEATS, BURST, FALL_HOLD, READ_UNITS, SHOTS } from "./shots";
import { STONES, stoneLabel } from "./stones";
import { buildWallTrack, type WallTrack } from "./wall";

interface ActiveFilm {
  st: ScrollTrigger;
  labels: Record<string, number>;
  duration: number;
  /** Scroll offset (px from the reel's start) that shows a timeline time. */
  scrollOf: (time: number) => number;
  wall: () => WallTrack | null;
  /** Scroll offset at which the reading starts. */
  readStart: () => number;
}

let active: ActiveFilm | null = null;

/** The wall item that contains an element. */
const itemOf = (film: ActiveFilm, el: Element | null) => film.wall()?.items.find((i) => el !== null && i.el.contains(el)) ?? null;

/** Scroll position (px) that shows an anchor of the film or of the writing on the wall, or null. */
export function filmScrollFor(id: string): number | null {
  if (!active) return null;
  const { st, labels, duration } = active;
  const a = ANCHORS[id];
  if (a) return st.start + active.scrollOf(Math.min(duration, (labels[a.label] ?? 0) + a.offset));
  const el = document.getElementById(id);
  return el ? wallScrollFor(el) : null;
}

/** Scroll position that brings an element written on the wall into the readable band. */
export function wallScrollFor(el: Element): number | null {
  if (!active) return null;
  const track = active.wall();
  const item = itemOf(active, el);
  if (!track || !item) return null;
  const vh = window.innerHeight;
  // inside a tall item (the contact form) aim at the element itself, not only at its item
  let local = item.from + Math.min(vh * 0.12, (item.to - item.from) * 0.3);
  if (el !== item.el && item.el.offsetHeight > vh * 0.6) {
    const box = el.getBoundingClientRect();
    const base = item.el.getBoundingClientRect();
    const middle = item.el.offsetTop + (box.top - base.top) + box.height / 2;
    let lo = item.from;
    let hi = item.to;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (track.offsetAt(mid) + middle > vh * 0.46) lo = mid;
      else hi = mid;
    }
    local = (lo + hi) / 2;
  }
  return active.st.start + active.readStart() + local;
}

/** Start and end of the film on the page, in px. */
export const filmRange = () => (active ? { start: active.st.start, end: active.st.end } : null);

/** Every chapter of the film in order, with the scroll position where it begins. */
export function filmChapters(): { id: string; at: number }[] {
  if (!active) return [];
  const film = active;
  const beats = BEATS.map((b) => ({ id: b.id as string, at: film.st.start + film.scrollOf(Math.max(0, (film.labels[b.from] ?? 0) - 0.3)) }));
  const wall = (film.wall()?.items ?? [])
    .filter((i) => i.el.dataset.chapter)
    .map((i) => ({ id: i.el.dataset.chapter as string, at: film.st.start + film.readStart() + i.from - window.innerHeight * 0.3 }));
  return [...beats, ...wall].sort((a, b) => a.at - b.at);
}

export function filmScene(reel: HTMLElement) {
  const track = cameraTrack();
  const L = track.labels;
  const D = track.duration;
  const hold = (label: string) => SHOTS.find((s) => s.label === label)?.hold ?? 0;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => reel.querySelector<T>(sel);
  const READ = L.ROOM_READ;
  const READ_END = READ + READ_UNITS;

  // the state the film starts from (also what a reload mid-film rebuilds from)
  Object.assign(world, {
    time: 0, progress: 0, exposure: 1, lights: 0, dark: 0, p1: 0.4, p2: 0.4, p3: 0.4, cue1: 0, cue2: 0, cue3: 0, back: 0, reveal: 0, name: 0, spot: 0,
    sand: 0, wall: 0, visit: 0, rubble: 0, hall: 0, reading: 0, read: 0, model: 0, exitLight: 0, exitDoor: 0, lane: 0, backDoor: 0,
  });

  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  for (const [label, time] of Object.entries(L)) tl.addLabel(label, time);
  tl.fromTo(world, { time: 0 }, { time: D, duration: D, ease: "none", immediateRender: false }, 0);

  /* ------------------------------------------------------------ the world's light, scene by scene */
  const ramp = (prop: keyof typeof world, from: number, to: number, a: number, b: number, ease = "sine.inOut") =>
    tl.fromTo(world, { [prop]: from }, { [prop]: to, duration: Math.max(0.01, b - a), ease, immediateRender: false }, a);

  ramp("lights", 0, 1, L.ROOM_REVEAL + 0.6, L.CORRIDOR_ENTER, "power1.inOut");
  ramp("dark", 0, 1, L.CORRIDOR_TURN - 0.8, L.CORRIDOR_ENTER);
  ramp("dark", 1, 0, L.ROOM_ENTER - 1, L.ROOM_READ);

  // the far end: a wall washed with light, and somebody in front of it
  ramp("back", 0, 0.7, L.CORRIDOR_TURN - 0.6, L.CORRIDOR_ENTER);
  ramp("back", 0.7, 1, L.CORRIDOR_ENTER + 0.4, L.CHARACTER_GLIMPSE);
  ramp("back", 1, 0.7, L.CHARACTER_GLIMPSE + hold("CHARACTER_GLIMPSE"), L.CORRIDOR_WALK);
  ramp("back", 0.7, 0.45, L.CHARACTER_REVEAL - 1.6, L.CHARACTER_REVEAL + 0.2);
  ramp("back", 0.45, 0.62, L.CHARACTER_SAND + hold("CHARACTER_SAND") * 0.6, L.WALL_BREAK);

  // before each window, inside the corridor, coloured light calls while the camera walks up to it.
  // It is out before the camera turns, and stays out
  const windows = [
    { n: 1, id: "MARJ", from: L.CORRIDOR_WALK + hold("CORRIDOR_WALK") },
    { n: 2, id: "AGENCY", from: L.MARJ_RESUME + hold("MARJ_RESUME") },
    { n: 3, id: "YOURS", from: L.AGENCY_RESUME + hold("AGENCY_RESUME") },
  ] as const;
  for (const w of windows) {
    const arrive = L[`${w.id}_ARRIVE`];
    const turn = L[`${w.id}_TURN`];
    const back = L[`${w.id}_RETURN`];
    const p = `p${w.n}` as "p1" | "p2" | "p3";
    const cue = `cue${w.n}` as "cue1" | "cue2" | "cue3";
    const walk = arrive - w.from;
    ramp(cue, 0, 1, w.from + walk * 0.3, w.from + walk * 0.42);
    ramp(cue, 1, 0, arrive - 0.05, arrive + 0.35);
    ramp(p, 0.4, 1, arrive - 0.4, turn + 0.6);
    ramp(p, 1, 0.4, back + 0.3, L[`${w.id}_RESUME`]);
  }

  // the light reaches him; he is there for a while; he runs away like sand
  ramp("reveal", 0, 1, L.CHARACTER_REVEAL - 1.7, L.CHARACTER_REVEAL + 0.1);
  ramp("name", 0, 1, L.CHARACTER_REVEAL - 0.8, L.CHARACTER_REVEAL + 0.4, "power2.out");
  ramp("spot", 0, 1, L.CHARACTER_REVEAL + 0.1, L.CHARACTER_PORTRAIT - 0.6);
  const portraitEnd = L.CHARACTER_PORTRAIT + hold("CHARACTER_PORTRAIT");
  // the name steps back for the portrait and is there again when he is not
  ramp("name", 1, 0.25, L.CHARACTER_PORTRAIT - 1.4, L.CHARACTER_PORTRAIT - 0.5);
  ramp("name", 0.25, 1, portraitEnd + 0.5, L.CHARACTER_SAND, "power2.out");
  ramp("spot", 1, 0, portraitEnd, portraitEnd + 0.9);
  ramp("sand", 0, 1, L.CHARACTER_SAND - 0.25, L.CHARACTER_SAND + hold("CHARACTER_SAND"), "none");

  // the wall: one crack, another, a third … then its middle bursts open and hangs in the air
  const burst = L.WALL_BREAK + BURST;
  const hang = L.WALL_BREAK + hold("WALL_BREAK");
  ramp("wall", 0, 0.5, L.WALL_BREAK - 0.35, burst, "none");
  ramp("wall", 0.5, 1, burst, hang, "none");
  ramp("name", 1, 0, burst, burst + 0.9);
  ramp("hall", 0, 0.5, burst - 0.3, hang);
  // the stones are visited one after another; when the last has been read, everything comes down
  const last = stoneLabel(STONES[STONES.length - 1].id);
  const fall = L[last] + hold(last) + 0.35;
  ramp("visit", 0, 1, hang, fall, "none");
  ramp("rubble", 0, 1, fall, L.STONES_FALL + FALL_HOLD, "none");
  ramp("hall", 0.5, 1, L.STONES_FALL, L.ROOM_READ);

  // the room: still while the writing is read, then the light finds the door
  ramp("reading", 0, 1, READ - 0.3, READ);
  ramp("reading", 1, 0, READ_END, READ_END + 0.3);
  ramp("exitLight", 0, 1, READ_END - 0.3, L.DOOR_TURN);
  // the corridor goes dark again while nobody is looking, as it was at the beginning
  ramp("lights", 1, 0, READ + 1, READ + 2);
  ramp("exitDoor", 0, 1, L.DOOR_FACE - 0.7, L.DOOR_FACE + hold("DOOR_FACE") * 0.9, "power2.inOut");

  /* ------------------------------------------------------------ the overlays */
  // opacity only (never visibility): hidden overlays stay in the accessibility tree and reachable by
  // keyboard — focusing one scrolls the film to it (components/experience/SceneManager.tsx)
  const beats = Array.from(reel.querySelectorAll<HTMLElement>("[data-beat]"));
  gsap.set(beats, { opacity: 0, pointerEvents: "none" });
  const city = q("[data-beat='city']");
  if (city) gsap.set(city, { opacity: 1, pointerEvents: "auto" });

  const show = (sel: string, a: number, b: number, y = 26) => {
    const el = q(sel);
    if (!el) return;
    tl.fromTo(el, { opacity: 0, y }, { opacity: 1, y: 0, duration: b - a, ease: "power2.out", immediateRender: false }, a);
    tl.set(el, { pointerEvents: "auto" }, (a + b) / 2);
  };
  const hide = (sel: string, a: number, b: number, y = -22) => {
    const el = q(sel);
    if (!el) return;
    tl.fromTo(el, { opacity: 1, y: 0 }, { opacity: 0, y, duration: b - a, ease: "power2.in", immediateRender: false }, a);
    tl.set(el, { pointerEvents: "none" }, (a + b) / 2);
  };

  hide("[data-beat='city']", L.CITY + hold("CITY") * 0.5, L.CITY + hold("CITY") + 0.35);
  show("[data-beat='studio']", L.ROOM_REVEAL - 0.6, L.ROOM_REVEAL - 0.05);
  hide("[data-beat='studio']", L.ROOM_REVEAL + hold("ROOM_REVEAL") - 0.1, L.ROOM_REVEAL + hold("ROOM_REVEAL") + 0.45);
  for (const [beat, id] of [["marj", "MARJ"], ["agency", "AGENCY"], ["yours", "YOURS"]] as const) {
    const sel = `[data-beat='${beat}']`;
    show(sel, L[`${id}_FOCUS`] - 0.55, L[`${id}_FOCUS`]);
    hide(sel, L[`${id}_DETAIL`] + hold(`${id}_DETAIL`) * 0.7, L[`${id}_RETURN`] - 0.2);
  }
  show("[data-beat='developer']", L.CHARACTER_REVEAL - 0.1, L.CHARACTER_REVEAL + 0.35);
  hide("[data-beat='developer']", portraitEnd - 0.05, portraitEnd + 0.4);
  show("[data-beat='door']", L.DOOR_TURN - 0.5, L.DOOR_TURN);
  hide("[data-beat='door']", L.DOOR_TURN + hold("DOOR_TURN") * 0.8, L.DOOR_TURN + hold("DOOR_TURN") + 0.5);
  // home again: the same frame, the same title
  show("[data-beat='city']", L.HOME - 0.55, L.HOME, 0);

  const hint = q(".dev-hint");
  if (hint) tl.fromTo(hint, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, immediateRender: false }, L.CHARACTER_PORTRAIT - 0.6);

  // the studio statement lights word by word as the room is revealed
  const splits: SplitText[] = [];
  const statement = q(".studio-text");
  if (statement) {
    const split = SplitText.create(statement, { type: "words", wordsClass: "word" });
    splits.push(split);
    gsap.set(split.words, { opacity: 0.16 }); // unlit until their turn, whatever the scroll position on arrival
    tl.fromTo(split.words, { opacity: 0.16 }, { opacity: 1, duration: 0.6, stagger: 0.7 / split.words.length, immediateRender: false }, L.ROOM_REVEAL - 0.25);
  }
  // YOUR BUILD rises word by word (Arabic stays in whole words)
  const build = q(".build-title");
  if (build) {
    const split = SplitText.create(build, { type: "words", mask: "words", wordsClass: "word" });
    splits.push(split);
    gsap.set(split.words, { yPercent: 110 });
    tl.fromTo(split.words, { yPercent: 110 }, { yPercent: 0, duration: 0.55, stagger: 0.12, ease: "power3.out", immediateRender: false }, L.YOURS_FOCUS - 0.45);
  }

  const skip = q("[data-reel-skip]");
  if (skip) {
    tl.to(skip, { autoAlpha: 0, duration: 0.4, immediateRender: false }, L.WALL_BREAK);
    // (it stays away on the walk home: there is nothing left to skip)
  }

  // pad the timeline so its duration equals the camera track exactly
  tl.set({}, {}, D);

  /* ------------------------------------------------------------ the scroll map */
  const layer = q("[data-wall]");
  const column = q("[data-wall-column]");
  let unit = 1; // px of scroll per timeline unit
  let readPx = 1; // px of scroll spent reading
  let wall: WallTrack | null = null;

  const layout = () => {
    const vh = window.innerHeight;
    const perUnit = Number(getComputedStyle(reel).getPropertyValue("--unit-vh")) || 44;
    unit = (vh * perUnit) / 100;
    wall = column ? buildWallTrack(column, layer?.clientHeight || vh) : null;
    readPx = Math.max(vh, wall?.length ?? READ_UNITS * unit);
    reel.style.height = `${Math.round((READ + (D - READ_END)) * unit + readPx + vh)}px`;
  };
  const scrollOf = (time: number) => {
    if (time <= READ) return time * unit;
    if (time <= READ_END) return READ * unit + ((time - READ) / READ_UNITS) * readPx;
    return READ * unit + readPx + (time - READ_END) * unit;
  };
  const timeOf = (scroll: number) => {
    const a = READ * unit;
    if (scroll <= a) return Math.max(0, scroll / unit);
    if (scroll <= a + readPx) return READ + ((scroll - a) / readPx) * READ_UNITS;
    return Math.min(D, READ_END + (scroll - a - readPx) / unit);
  };

  // the steps from the empty plot to the open door light the model on the plinth
  const modelItems = () => {
    const lit = wall?.items.filter((i) => i.el.hasAttribute("data-wall-model")) ?? [];
    return lit.length ? { from: lit[0].from, to: lit[lit.length - 1].to } : null;
  };
  let lastOffset = NaN;
  const apply = (self: ScrollTrigger) => {
    const scroll = self.scroll() - self.start;
    tl.time(timeOf(scroll));
    world.progress = self.progress;
    if (!wall || !column) return;
    const local = scroll - READ * unit;
    world.read = Math.min(1, Math.max(0, local / readPx));
    const offset = Math.round(wall.offsetAt(Math.min(readPx, Math.max(0, local))) * 2) / 2;
    if (offset !== lastOffset) {
      lastOffset = offset;
      column.style.transform = `translate3d(0, ${offset}px, 0)`;
    }
    const m = modelItems();
    if (m) {
      const edge = window.innerHeight * 0.35;
      const up = (local - (m.from - edge)) / edge;
      const down = (m.to + edge - local) / edge;
      world.model = Math.min(1, Math.max(0, Math.min(up, down)));
    }
  };

  layout();
  ScrollTrigger.addEventListener("refreshInit", layout);
  const st = ScrollTrigger.create({
    trigger: reel,
    start: "top top",
    end: "bottom bottom",
    onUpdate: apply,
    onRefresh: (self) => {
      lastOffset = NaN;
      apply(self);
    },
  });
  active = { st, labels: L, duration: D, scrollOf, wall: () => wall, readStart: () => READ * unit };

  // `?debug`: lets a test step the film to any label (see docs/CINEMATIC.md, "Verification")
  if (new URLSearchParams(window.location.search).has("debug")) {
    const jump = (y: number) => {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
      return y;
    };
    const scrollFor = (label: string, offset = 0) => st.start + scrollOf((L[label] ?? 0) + offset);
    Object.assign(window, {
      __film: {
        labels: L,
        duration: D,
        world,
        scrollFor,
        go: (label: string, offset = 0) => jump(scrollFor(label, offset)),
        time: (t: number) => jump(st.start + scrollOf(t)),
        read: (item: number, at = 0.5) => {
          const i = wall?.items[item];
          return i ? jump(st.start + READ * unit + i.from + (i.to - i.from) * at) : null;
        },
        items: () => wall?.items.map((i) => ({ id: i.el.id || i.el.dataset.chapter || i.el.className, from: i.from, to: i.to, h: i.el.offsetHeight })),
        chapters: filmChapters,
      },
    });
  }

  return () => {
    ScrollTrigger.removeEventListener("refreshInit", layout);
    st.kill();
    tl.kill();
    splits.forEach((s) => s.revert());
    gsap.set(beats, { clearProps: "all" });
    if (skip) gsap.set(skip, { clearProps: "all" });
    if (column) column.style.transform = "";
    if (layer) layer.removeAttribute("style");
    reel.style.height = "";
    active = null;
  };
}
