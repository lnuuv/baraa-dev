"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Brand from "@/components/ui/Brand";
import type { Copy } from "@/content/copy";
import { canDraw, failFilm } from "@/lib/cinematic/fail";
import { unlockSound } from "@/lib/sound/switch";
import { stills } from "@/lib/stills";
import { chooseView, isChoosing, type View } from "@/lib/view";

/** How long the chosen window takes to open before the page takes over (see .entry in globals.css). */
const LEAVE = 750;

/**
 * The start of a visit: two lit windows, the 3D film and the simple page. Server-rendered, and shown
 * by CSS only while `html.choosing` is set (components/RootDocument.tsx), so it never flashes and
 * never stands in the way where there is nothing to choose: no scripts, no WebGL, reduced motion.
 */
export default function EntryChoice({ t }: { t: Copy }) {
  const e = t.entry;
  const root = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<View | null>(null);

  // while the question is open the page behind it is out of reach, for the mouse, the keyboard and screen readers
  useEffect(() => {
    const el = root.current;
    if (!el || !isChoosing()) return;
    if (!canDraw()) {
      // there is only one way in after all
      failFilm("WebGL 2 is not available.", true);
      return chooseView("simple");
    }
    const behind = Array.from(document.body.children).filter((n): n is HTMLElement => n instanceof HTMLElement && n !== el && n.tagName !== "SCRIPT");
    behind.forEach((n) => (n.inert = true));
    el.focus({ preventScroll: true });
    return () => behind.forEach((n) => (n.inert = false));
  }, []);

  // the pictures follow the pointer a little: a window, not a photo on the wall
  const look = (x: number, y: number) => {
    root.current?.style.setProperty("--look-x", x.toFixed(3));
    root.current?.style.setProperty("--look-y", y.toFixed(3));
  };

  // start fetching the 3D world's code the moment the visitor leans toward it
  const warm = () => void import("@/components/cinematic/canvas/CinematicCanvas").catch(() => {});

  const choose = (view: View) => {
    if (leaving) return;
    setLeaving(view);
    if (view === "film") {
      warm();
      unlockSound(); // browsers ask for a click before any sound, and this is it
    }
    window.setTimeout(() => {
      for (const n of document.body.children) if (n instanceof HTMLElement) n.inert = false;
      window.scrollTo(0, 0);
      chooseView(view);
      const top = document.getElementById("top");
      top?.setAttribute("tabindex", "-1");
      top?.focus({ preventScroll: true });
    }, LEAVE);
  };

  const doors = [
    { view: "film", tag: "3D", image: stills.corridor, copy: e.film },
    { view: "simple", tag: "2D", image: stills.city, copy: e.simple },
  ] as const;

  return (
    <div
      ref={root}
      className="entry"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-title"
      aria-describedby="entry-lead"
      tabIndex={-1}
      data-leaving={leaving ?? undefined}
      onPointerMove={(p) => p.pointerType === "mouse" && look((p.clientX / window.innerWidth) * 2 - 1, (p.clientY / window.innerHeight) * 2 - 1)}
    >
      <div className="entry-top">
        <span className="brand">
          <span className="brand-mark">
            <Brand />
          </span>
          <span className="brand-name">{t.hero.first}</span>
        </span>
        <a className="lang" href={t.other.href} hrefLang={t.other.lang} lang={t.other.lang} aria-label={t.nav.switchAria}>
          {t.other.label}
        </a>
      </div>
      <div className="entry-head">
        <h2 id="entry-title" className="entry-title">
          {e.title}
        </h2>
        <p id="entry-lead" className="entry-lead">
          {e.lead}
        </p>
      </div>
      <div className="entry-doors">
        {doors.map(({ view, tag, image, copy }) => (
          <button
            key={view}
            type="button"
            className={`entry-door entry-door-${view}`}
            onClick={() => choose(view)}
            onPointerEnter={view === "film" ? warm : undefined}
            onFocus={view === "film" ? warm : undefined}
          >
            <span className="entry-window" aria-hidden="true">
              <Image src={image} alt="" fill sizes="(min-width: 600px) 54rem, 90vw" loading="lazy" />
              <b className="entry-tag">{tag}</b>
            </span>
            <span className="entry-label">
              <span className="entry-name">
                {copy.name} <bdi className="entry-kind mono">{tag}</bdi>
              </span>
              <span className="entry-text">{copy.text}</span>
              <span className="entry-note mono">{copy.note}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
