/**
 * The sound's switch, and the one audio context of the page.
 *
 * Browsers let a page make sound only after a click, a tap or a key. Choosing the 3D film at the start is
 * such a click (components/experience/EntryChoice.tsx); a visitor who arrives without that question gets
 * the sound with the first click anywhere (lib/sound/player.ts).
 */
const KEY = "sound";

/** The visitor turned the sound off or on. */
export const SOUND_EVENT = "film:sound";

let muted: boolean | null = null;
export function isMuted(): boolean {
  if (muted === null) {
    try {
      muted = localStorage.getItem(KEY) === "off";
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function setMuted(off: boolean) {
  muted = off;
  try {
    if (off) localStorage.setItem(KEY, "off");
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the choice simply lasts for this page */
  }
  if (!off) unlockSound();
  window.dispatchEvent(new Event(SOUND_EVENT));
}

let context: AudioContext | null = null;
export const soundContext = () => context;

/** Wakes the sound up. Call it from a click, a tap or a key press. */
export function unlockSound() {
  if (isMuted() || typeof AudioContext === "undefined") return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    /* no sound device: the film is silent */
  }
}
