/**
 * Plays the score (lib/sound/score.ts) along the film.
 *
 * It only reads: the timeline time that the scroll sets (lib/world.ts) and where the camera is. Loops are
 * as loud as the camera is near them, so scrolling back brings back the sound as well. Files are fetched
 * shortly before they are needed and let go of afterwards; decoded sound takes a lot of memory.
 */
import gsap from "gsap";
import { cameraTrack } from "@/lib/cinematic/camera";
import { REVEAL_EVENT, world } from "@/lib/world";
import { FILES, MASTER, PAD, STEPS, score, type Loop, type Single, type SoundFile } from "./score";
import { SOUND_EVENT, isMuted, soundContext, unlockSound } from "./switch";

const db = (x: number) => 10 ** (x / 20);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** How long before a sound is needed it is fetched, and when it is forgotten, in timeline units. */
const FETCH = 5;
const FORGET = 7;
/** A step of the timeline larger than this within one tick is a jump, not a walk: nothing on the way is heard. */
const JUMP = 1.5;
const TICK = 50;

/** How loud a loop is at a time, 0 to 1. The curve keeps two sounds that cross equally loud together. */
function levelAt(loop: Loop, time: number) {
  let level = 0;
  for (const { from, to, fade } of loop.stretches) level = Math.max(level, clamp(Math.min(time - from, to - time) / fade + 0.5));
  return Math.sin((level * Math.PI) / 2);
}

/** How far a time is from where a loop is heard. */
const distance = (loop: Loop, time: number) => Math.min(...loop.stretches.map(({ from, to, fade }) => Math.max(0, from - fade / 2 - time, time - to - fade / 2)));

interface Voice {
  gain: GainNode;
  sources: AudioBufferSourceNode[];
  level: number;
  /** When it became silent, in ms (0: it is heard). */
  silent: number;
}

/** Starts the sound of the film. Returns the way to stop it. */
export function playFilm(): () => void {
  const track = cameraTrack();
  const { loops, shots, steps } = score(track.labels);
  const abort = new AbortController();
  const voices = new Map<Loop, Voice>();
  const groups = new Map<string, { source: AudioBufferSourceNode; gain: GainNode; at: number }>();

  /* ------------------------------------------------------------ files */
  const buffers = new Map<SoundFile, AudioBuffer>();
  const loading = new Set<SoundFile>();
  const failed = new Set<SoundFile>();
  const load = async (file: SoundFile) => {
    if (buffers.has(file) || loading.has(file) || failed.has(file)) return;
    loading.add(file);
    try {
      const res = await fetch(FILES[file], { signal: abort.signal });
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      // the air has nothing above 3 kHz: half the samples say the same in half the memory
      const rate = file.startsWith("air-") ? 24000 : 44100;
      buffers.set(file, await new OfflineAudioContext(2, 1, rate).decodeAudioData(await res.arrayBuffer()));
    } catch (e) {
      // the film goes on without this one
      if (!abort.signal.aborted) {
        failed.add(file);
        console.warn("sound:", e);
      }
    } finally {
      loading.delete(file);
    }
  };
  /** Fetches what comes next, nearest first and two at a time (what is needed here does not queue), and lets go of what is far behind. */
  const provide = (time: number) => {
    const need = new Map<SoundFile, number>();
    const want = (file: SoundFile, away: number) => need.set(file, Math.min(away, need.get(file) ?? Infinity));
    for (const loop of loops) {
      const away = distance(loop, time);
      want(loop.file, away);
      if (loop.opening) want(loop.opening.file, away);
    }
    for (const s of shots) want(s.file, Math.abs(s.at - time));
    const walk = Math.max(0, steps.from - time, time - steps.to);
    for (const file of STEPS.files) want(file, walk);
    for (const [file, away] of [...need].sort((a, b) => a[1] - b[1])) {
      if (away > FORGET) buffers.delete(file);
      else if (away < FETCH && loading.size < (away === 0 ? 5 : 2)) void load(file);
    }
  };

  /* ------------------------------------------------------------ playing */
  let master: GainNode | null = null;
  const output = (ctx: AudioContext) => {
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
    }
    return master;
  };
  const source = (ctx: AudioContext, file: SoundFile, to: AudioNode) => {
    const s = ctx.createBufferSource();
    s.buffer = buffers.get(file) ?? null;
    s.connect(to);
    return s;
  };

  const startLoop = (ctx: AudioContext, loop: Loop): Voice => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(output(ctx));
    const s = source(ctx, loop.file, gain);
    s.loop = true;
    s.loopStart = PAD;
    s.loopEnd = PAD + loop.seconds;
    s.start(0, PAD);
    const sources = [s];
    if (loop.opening) {
      // (in the loop's own scale: both go through one fader)
      const g = ctx.createGain();
      g.gain.value = db(loop.opening.gain - loop.gain);
      g.connect(gain);
      const o = source(ctx, loop.opening.file, g);
      o.start();
      sources.push(o);
    }
    return { gain, sources, level: 0, silent: 0 };
  };
  const endLoop = (loop: Loop) => {
    const v = voices.get(loop);
    if (!v) return;
    voices.delete(loop);
    v.sources.forEach((s) => s.stop());
    v.gain.disconnect();
  };

  const playShot = (ctx: AudioContext, { file, gain, group }: Omit<Single, "at">) => {
    if (!buffers.has(file)) return;
    const now = ctx.currentTime;
    const before = group && groups.get(group);
    if (before) {
      if (group === "wall" && file !== "wall-falls" && now - before.at < 0.3) return;
      if (group === "stone") {
        before.gain.gain.setTargetAtTime(0, now, 0.12);
        before.source.stop(now + 0.8);
      }
    }
    const g = ctx.createGain();
    g.gain.value = db(gain);
    g.connect(output(ctx));
    const s = source(ctx, file, g);
    s.onended = () => g.disconnect();
    s.start();
    if (group) groups.set(group, { source: s, gain: g, at: now });
    heard.push(file);
  };

  /* ------------------------------------------------------------ following the film */
  /** What has been played so far, for tests (`?debug`). */
  const heard: SoundFile[] = [];
  let last = 0;
  let time = world.time;
  let moving = 0;
  let walked = 0;
  let stepAt = 0;
  let step = 0;
  const here = track.sample(time).pos.clone();

  const tick = () => {
    const ctx = soundContext();
    const now = performance.now();
    if (now - last < TICK) return;
    const seconds = Math.min(0.5, (now - last) / 1000);
    last = now;
    const from = time;
    time = world.time;
    const delta = time - from;
    const pos = track.sample(time).pos;
    const metres = here.distanceTo(pos);
    here.copy(pos);
    if (!ctx || ctx.state !== "running" || isMuted() || !world.revealed) return;
    provide(time);

    const jump = Math.abs(delta) > JUMP;
    moving += (clamp(Math.abs(delta) / seconds / 0.3) - moving) * Math.min(1, seconds * 5);

    for (const loop of loops) {
      const place = levelAt(loop, time);
      const level = loop.opening ? (place > 0.7 ? 1 : 0) : place * (loop.moving ? moving : 1);
      let voice = voices.get(loop);
      if (!voice) {
        if (level < 0.01 || !buffers.has(loop.file) || (loop.opening && !buffers.has(loop.opening.file) && !failed.has(loop.opening.file))) continue;
        voices.set(loop, (voice = startLoop(ctx, loop)));
        heard.push(loop.file);
      }
      if (Math.abs(level - voice.level) > 0.004 || (level === 0 && voice.level !== 0)) {
        voice.level = level;
        voice.gain.gain.setTargetAtTime(level * db(loop.gain), ctx.currentTime, 0.22);
      }
      if (level > 0) voice.silent = 0;
      else if (!voice.silent) voice.silent = now;
      else if (now - voice.silent > 1800) endLoop(loop);
    }

    if (!jump && delta > 0) for (const s of shots) if (s.at > from && s.at <= time) playShot(ctx, s);

    if (jump || time < steps.from || time > steps.to) walked = 0;
    else {
      walked += metres;
      if (walked >= STEPS.metres && now - stepAt >= STEPS.seconds * 1000) {
        walked = 0;
        stepAt = now;
        playShot(ctx, { file: STEPS.files[step++ % STEPS.files.length], gain: STEPS.gain });
      }
    }
  };
  gsap.ticker.add(tick);

  /* ------------------------------------------------------------ on, off, out of sight */
  let sleep = 0;
  const wake = () => {
    window.clearTimeout(sleep);
    const ctx = soundContext();
    if (!ctx) return;
    const loud = !isMuted() && !document.hidden && world.revealed;
    // it comes up slowly when the film opens, and leaves quickly
    output(ctx).gain.setTargetAtTime(loud ? db(MASTER) : 0, ctx.currentTime, loud ? 0.5 : 0.1);
    if (loud) unlockSound();
    else if (isMuted() || document.hidden) sleep = window.setTimeout(() => void ctx.suspend().catch(() => {}), 600);
  };
  /** The first click, tap or key wakes the sound where the choice at the start did not. */
  const gesture = () => {
    if (isMuted() || soundContext()?.state === "running") return;
    unlockSound();
    wake();
  };
  const on = (target: EventTarget, type: string, fn: () => void) => target.addEventListener(type, fn, { signal: abort.signal, passive: true, capture: true });
  for (const type of ["click", "pointerup", "touchend", "keydown"]) on(window, type, gesture);
  on(window, SOUND_EVENT, wake);
  on(window, REVEAL_EVENT, wake);
  on(document, "visibilitychange", wake);
  wake();

  if (new URLSearchParams(window.location.search).has("debug")) {
    Object.assign(window, {
      __sound: {
        heard,
        shots,
        state: () => ({ context: soundContext()?.state ?? "none", master: master?.gain.value ?? 0, loops: [...voices].filter(([, v]) => v.level > 0.01).map(([l, v]) => `${l.file} ${v.level.toFixed(2)}`), held: [...buffers.keys()], megabytes: Math.round([...buffers.values()].reduce((n, b) => n + b.length * b.numberOfChannels * 4, 0) / 1e6) }),
        output: () => master,
      },
    });
  }

  return () => {
    abort.abort();
    window.clearTimeout(sleep);
    gsap.ticker.remove(tick);
    [...voices.keys()].forEach(endLoop);
    groups.forEach(({ source: s }) => s.stop());
    master?.disconnect();
    buffers.clear();
  };
}
