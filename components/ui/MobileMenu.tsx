"use client";
import { useEffect, useId, useRef, useState } from "react";
import ViewControls from "@/components/experience/ViewControls";
import type { Copy } from "@/content/copy";
import { getLenis } from "@/lib/scroll";

/** Small screens: a menu button that opens the sections as large, full-screen links. */
export default function MobileMenu({ links, label, navLabel, controls }: { links: [string, string][]; label: string; navLabel: string; controls: Copy["controls"] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    getLenis()?.stop();
    document.documentElement.classList.add("menu-open");
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("menu-open");
      getLenis()?.start();
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`menu-button${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        <i />
        <i />
      </button>
      <div ref={panel} id={id} className={`menu-panel${open ? " is-open" : ""}`} hidden={!open}>
        <nav aria-label={navLabel}>
          {links.map(([href, text], i) => (
            <a
              key={href}
              href={href}
              onClick={() => {
                // resume smooth scroll first, so it can carry the jump to the section
                getLenis()?.start();
                setOpen(false);
              }}
            >
              <span className="mono">0{i + 1}</span>
              {text}
            </a>
          ))}
        </nav>
        <ViewControls t={controls} labelled />
      </div>
    </>
  );
}
