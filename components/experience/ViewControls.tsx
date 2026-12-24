"use client";
import { useSyncExternalStore } from "react";
import type { Copy } from "@/content/copy";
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
  window.addEventListener(FAIL_EVENT, cb);
  window.addEventListener(VIEW_EVENT, cb);
  return () => {
    window.removeEventListener(MOTION_EVENT, cb);
    window.removeEventListener(FAIL_EVENT, cb);
    window.removeEventListener(VIEW_EVENT, cb);
  };
};
const has = (name: string) => () => document.documentElement.classList.contains(name);
const never = () => false;

/** Two quiet switches: pause ambient motion, and leave the 3D for a simple page (or come back). */
export default function ViewControls({ t, labelled = false }: { t: Copy["controls"]; labelled?: boolean }) {
  const paused = useSyncExternalStore(subscribe, has("motion-paused"), never);
  const cine = useSyncExternalStore(subscribe, has("cine"), never);
  const canFilm = useSyncExternalStore(subscribe, has("can-film"), never);
  const choosing = useSyncExternalStore(subscribe, has("choosing"), never);
  if (choosing || (!cine && !canFilm)) return null;
  const motion = paused ? t.play : t.pause;
  const view = cine ? t.still : t.film;
  return (
    <div className={`view-controls${labelled ? " view-controls-labelled" : ""}`} role="group" aria-label={t.aria}>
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
