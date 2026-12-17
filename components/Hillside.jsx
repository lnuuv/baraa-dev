"use client";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import { landmarks } from "@/lib/city";

const Scene = dynamic(() => import("./HillsideScene"), { ssr: false });

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function canUseWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** `children` is the server-rendered flat drawing. 3D is layered on top when it can be. */
export default function Hillside({ children }) {
  const root = useRef(null);
  const labels = useRef({});
  const [supported, setSupported] = useState(false);
  const [wants3d, setWants3d] = useState(true);
  const [ready, setReady] = useState(false);
  const [still, setStill] = useState(false);
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const timer = setTimeout(() => setSupported(canUseWebGL()), 150);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(root.current);
    return () => { mq.removeEventListener("change", sync); clearTimeout(timer); io.disconnect(); };
  }, []);

  const fail = useCallback(() => { setSupported(false); setReady(false); }, []);
  const show3d = supported && wants3d;
  const live = show3d && ready;

  return (
    <div ref={root} className={`stage ${live ? "is-3d" : "is-flat"}`}>
      {children}
      {show3d && (
        <div className="stage-canvas">
          <Boundary onFail={fail}>
            <Scene still={still} running={visible} labels={labels} active={active} onHover={setActive} onReady={() => setReady(true)} onFail={fail} />
          </Boundary>
        </div>
      )}
      <nav className="signs" aria-label="Places on the hillside">
        {landmarks.map((b) => (
          <a
            key={b.id}
            ref={(el) => { labels.current[b.id] = el; }}
            href={b.href}
            className={`sign ${b.empty ? "sign-empty" : ""} ${active === b.id ? "is-active" : ""}`}
            style={{ "--light": b.light }}
            onMouseEnter={() => setActive(b.id)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(b.id)}
            onBlur={() => setActive(null)}
          >
            <small>{b.note}</small>
            <span>{b.label}</span>
          </a>
        ))}
      </nav>
      {supported && (
        <button type="button" className="view-toggle" aria-pressed={!wants3d} onClick={() => { setWants3d((v) => !v); setReady(false); }}>
          {wants3d ? "Switch to flat view" : "Switch to 3D view"}
        </button>
      )}
    </div>
  );
}
