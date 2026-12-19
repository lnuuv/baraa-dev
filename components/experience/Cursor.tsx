"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const INTERACTIVE = "a, button, [data-cursor], label, summary";
const TEXT = "input:not([type=radio]):not([type=checkbox]), textarea";

/** A soft ring that trails the pointer, opens over links and carries a label. Mouse only. */
export default function Cursor() {
  const enabled = useMediaQuery("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  return enabled ? <CursorRing /> : null;
}

function CursorRing() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const r = ring.current;
    const d = dot.current;
    if (!r || !d) return;
    const html = document.documentElement;
    html.classList.add("has-cursor");
    const rx = gsap.quickTo(r, "x", { duration: 0.5, ease: "power3" });
    const ry = gsap.quickTo(r, "y", { duration: 0.5, ease: "power3" });
    const dx = gsap.quickTo(d, "x", { duration: 0.12, ease: "power3" });
    const dy = gsap.quickTo(d, "y", { duration: 0.12, ease: "power3" });
    let magnet: HTMLElement | null = null;

    const release = () => {
      if (!magnet) return;
      gsap.to(magnet, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1, 0.45)" });
      magnet = null;
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      r.classList.add("is-on");
      rx(e.clientX);
      ry(e.clientY);
      dx(e.clientX);
      dy(e.clientY);
      // magnetic buttons lean towards the pointer
      const m = (e.target as Element | null)?.closest<HTMLElement>("[data-magnetic]") ?? null;
      if (m !== magnet) release();
      if (m) {
        magnet = m;
        const b = m.getBoundingClientRect();
        gsap.to(m, { x: (e.clientX - (b.left + b.width / 2)) * 0.28, y: (e.clientY - (b.top + b.height / 2)) * 0.36, duration: 0.45, ease: "power3" });
      }
    };

    const over = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const hit = target?.closest<HTMLElement>(INTERACTIVE);
      const typing = target?.closest(TEXT);
      const label = hit?.dataset.cursor ?? "";
      r.classList.toggle("is-hover", Boolean(hit) && !typing);
      r.classList.toggle("is-label", Boolean(label));
      r.classList.toggle("is-text", Boolean(typing));
      if (text.current) text.current.textContent = label;
    };

    const down = () => r.classList.add("is-down");
    const up = () => r.classList.remove("is-down");
    const leave = () => {
      r.classList.remove("is-on");
      release();
    };

    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerover", over);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    html.addEventListener("pointerleave", leave);
    return () => {
      html.classList.remove("has-cursor");
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", over);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      html.removeEventListener("pointerleave", leave);
      release();
    };
  }, []);

  return (
    <div className="cursor" aria-hidden="true">
      <div className="cursor-ring" ref={ring}>
        <span ref={text} />
      </div>
      <div className="cursor-dot" ref={dot} />
    </div>
  );
}
