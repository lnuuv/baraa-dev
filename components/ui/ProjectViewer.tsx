"use client";
import { useEffect, useRef, useState } from "react";
import type { Copy } from "@/content/copy";
import { getLenis } from "@/lib/scroll";

interface Props {
  url: string;
  name: string;
  host: string;
  t: Copy["work"];
}

/** Expand button + pop-up that shows the live site inside this page, fully usable. */
export default function ProjectViewer({ url, name, host, t }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const d = dialog.current;
    if (!d || !open) return;
    if (!d.open) d.showModal();
    // pause the page's smooth scroll while the site inside is being browsed
    getLenis()?.stop();
    document.documentElement.style.overflow = "hidden";
    return () => {
      getLenis()?.start();
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost expand"
        onClick={() => {
          setLoaded(false);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-label={t.expandAria.replace("{name}", name)}
        data-magnetic
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
        </svg>
        <span className="btn-label" data-text={t.expand}>
          {t.expand}
        </span>
      </button>
      <dialog
        ref={dialog}
        className="viewer"
        aria-label={name}
        data-lenis-prevent
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <div className="viewer-box">
          <div className="viewer-bar">
            <p className="viewer-host mono" dir="ltr">
              {host}
            </p>
            <a className="btn btn-primary btn-small" href={url} target="_blank" rel="noreferrer">
              {t.visit} <span aria-hidden="true">↗</span>
              <span className="sr-only">{t.newTab}</span>
            </a>
            <button type="button" className="btn btn-small btn-ghost" onClick={close}>
              <span aria-hidden="true">✕</span> {t.close}
            </button>
          </div>
          <div className="viewer-frame">
            {open && (
              <>
                {!loaded && (
                  <p className="viewer-loading mono" role="status">
                    {t.loading}
                  </p>
                )}
                <iframe
                  title={name}
                  src={url}
                  onLoad={() => setLoaded(true)}
                  allow="fullscreen; clipboard-write"
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals"
                />
              </>
            )}
          </div>
          <p className="viewer-note">{t.viewerNote}</p>
        </div>
      </dialog>
    </>
  );
}
