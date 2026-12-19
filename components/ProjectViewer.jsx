"use client";
import { useEffect, useRef, useState } from "react";

/** Expand button + pop-up that shows the live site inside this page, fully usable. */
export default function ProjectViewer({ url, name, host, t }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const close = () => {
    dialog.current?.close();
  };

  return (
    <>
      <button type="button" className="expand" onClick={() => { setLoaded(false); setOpen(true); }} aria-haspopup="dialog" aria-label={t.expandAria.replace("{name}", name)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
        </svg>
        <span>{t.expand}</span>
      </button>
      <dialog
        ref={dialog}
        className="viewer"
        aria-label={name}
        onClose={() => setOpen(false)}
        onClick={(e) => { if (e.target === dialog.current) close(); }}
      >
        <div className="viewer-box">
          <div className="viewer-bar">
            <p className="viewer-host" dir="ltr">{host}</p>
            <a className="btn btn-small" href={url} target="_blank" rel="noreferrer">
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
                {!loaded && <p className="viewer-loading" role="status">{t.loading}</p>}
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
