"use client";
import { useSyncExternalStore } from "react";
import type { Copy } from "@/content/copy";
import { SOUND_EVENT, isMuted, setMuted } from "@/lib/sound/switch";
import { rememberView } from "@/lib/view";
import { FAIL_EVENT, MOTION_EVENT, VIEW_EVENT, world } from "@/lib/world";

const MOTION_KEY = "motion";

const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode: the choice simply lasts for this visit */
  }
};

/** Stops or resumes everything that moves on its own. Scrolling still moves the camera. */
function setPaused(paused: boolean) {
  world.paused = paused;
  document.documentElement.classList.toggle("motion-paused", paused);
  store(MOTION_KEY, paused ? "paused" : null);
  window.dispatchEvent(new Event(MOTION_EVENT));
}

/** Switches between the 3D film and the simple page (components/RootDocument.tsx reads the choice). */
function setView(simple: boolean) {
  rememberView(simple ? "simple" : "film");
  if (simple) document.documentElement.classList.remove("cine");
  // an address that asks for one version (?view=film) would win over the choice just made
  const url = new URL(window.location.href);
  if (!url.searchParams.has("view")) return window.location.reload();
  url.searchParams.delete("view");
  window.location.replace(url);
}

const subscribe = (cb: () => void) => {
  if (!world.paused && document.documentElement.classList.contains("motion-paused")) world.paused = true;
  window.addEventListener(MOTION_EVENT, cb);
  window.addEventListener(SOUND_EVENT, cb);
  window.addEventListener(FAIL_EVENT, cb);
  window.addEventListener(VIEW_EVENT, cb);
  return () => {
    window.removeEventListener(MOTION_EVENT, cb);
    window.removeEventListener(SOUND_EVENT, cb);
    window.removeEventListener(FAIL_EVENT, cb);
    window.removeEventListener(VIEW_EVENT, cb);
  };
};
const has = (name: string) => () => document.documentElement.classList.contains(name);
const never = () => false;

/** Three quiet switches: the sound, ambient motion, and leaving the 3D for a simple page (or coming back). */
export default function ViewControls({ t, labelled = false }: { t: Copy["controls"]; labelled?: boolean }) {
  const paused = useSyncExternalStore(subscribe, has("motion-paused"), never);
  const muted = useSyncExternalStore(subscribe, isMuted, never);
  const cine = useSyncExternalStore(subscribe, has("cine"), never);
  const canFilm = useSyncExternalStore(subscribe, has("can-film"), never);
  const choosing = useSyncExternalStore(subscribe, has("choosing"), never);
  if (choosing || (!cine && !canFilm)) return null;
  const motion = paused ? t.play : t.pause;
  const sound = muted ? t.unmute : t.mute;
  const view = cine ? t.still : t.film;
  return (
    <div className={`view-controls${labelled ? " view-controls-labelled" : ""}`} role="group" aria-label={t.aria}>
      {cine && (
        <button type="button" onClick={() => setMuted(!muted)} aria-pressed={muted} aria-label={labelled ? undefined : t.mute} title={labelled ? undefined : sound}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M1.5 5.8h2.6L8 2.6v10.8L4.1 10.2H1.5z" />
            <path d={muted ? "M10.6 6l3.9 4M14.5 6l-3.9 4" : "M10.3 5.6a3.4 3.4 0 0 1 0 4.8M12.3 3.6a6.2 6.2 0 0 1 0 8.8"} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          {labelled && <span>{sound}</span>}
        </button>
      )}
      {cine && (
        <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused} aria-label={labelled ? undefined : t.pause} title={labelled ? undefined : motion}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />}
          </svg>
          {labelled && <span>{motion}</span>}
        </button>
      )}
      <button type="button" onClick={() => setView(cine)} aria-label={labelled ? undefined : view} title={labelled ? undefined : view}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          {cine ? <path d="M2 3h12v2H2zM2 7h12v2H2zM2 11h8v2H2z" /> : <path d="M8 1l6 3.4v7.2L8 15l-6-3.4V4.4zM8 3.2L4.6 5.1 8 7l3.4-1.9zM4 6.7v3.8l3 1.7V8.4zM12 6.7L9 8.4v3.8l3-1.7z" />}
        </svg>
        {labelled && <span>{view}</span>}
      </button>
    </div>
  );
}
