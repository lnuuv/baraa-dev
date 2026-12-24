"use client";
import dynamic from "next/dynamic";
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { canDraw, failFilm } from "@/lib/cinematic/fail";
import { isCine } from "@/lib/view";
import { FAIL_EVENT, VIEW_EVENT } from "@/lib/world";

/** If the 3D stage throws (no context, a driver error), the page falls back to its stills. */
class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    failFilm(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// The 3D world is the heaviest part of the page: never on the server, loaded after hydration.
// Where WebGL 2 turns out not to work it is not even downloaded.
const CinematicCanvas = dynamic<{ arabic: boolean; active: boolean }>(
  async () => (canDraw() ? import("./canvas/CinematicCanvas") : { default: NoStage }),
  { ssr: false }
);

function NoStage() {
  useEffect(() => failFilm("WebGL 2 is not available.", true), []);
  return null;
}

// `cine` is set on <html> before first paint (components/RootDocument.tsx) or when the visitor picks the
// 3D version at the start (lib/view.ts); it is removed again if the GPU fails later.
const subscribe = (cb: () => void) => {
  window.addEventListener(FAIL_EVENT, cb);
  window.addEventListener(VIEW_EVENT, cb);
  return () => {
    window.removeEventListener(FAIL_EVENT, cb);
    window.removeEventListener(VIEW_EVENT, cb);
  };
};

/** Mounts the WebGL stage of the film, and renders it only while the film is on screen. */
export default function CinematicStage({ arabic }: { arabic: boolean }) {
  const cine = useSyncExternalStore(subscribe, isCine, () => false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!cine) return;
    const reel = document.querySelector("[data-reel]");
    if (!reel) return;
    const io = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { rootMargin: "100px 0px" });
    io.observe(reel);
    return () => io.disconnect();
  }, [cine]);

  if (!cine) return null;
  return (
    <div className="reel-canvas" aria-hidden="true">
      <StageBoundary>
        <CinematicCanvas arabic={arabic} active={active} />
      </StageBoundary>
    </div>
  );
}
