import HillsideFlat from "@/components/ui/HillsideFlat";
import { site } from "@/config/site";
import type { Copy } from "@/content/copy";
import { landmarks } from "@/lib/three/city";

/** Act 1 · Dusk — the name over a hillside of Amman drawn in window lights. */
export default function Scene01Hero({ t, ar }: { t: Copy; ar: boolean }) {
  return (
    <section id="hero" className="scene hero" aria-labelledby="hero-title" data-scene="hero">
      <HillsideFlat />
      <div className="hero-frame" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="hero-top" data-hero-drift>
        <p className="mono" data-hero-fade>
          <span lang={t.other.lang} dir={ar ? "ltr" : "rtl"} className="hero-other">
            {ar ? site.name : site.arabicName}
          </span>
          <span aria-hidden="true"> · </span>
          {t.hero.hello}
        </p>
        <p className="mono hero-coords" data-hero-fade dir="ltr">
          {site.city.coords}
        </p>
      </div>

      <h1 id="hero-title" className="hero-name">
        <span className="hero-line" data-hero-line>
          <span className="mask">
            <span className="hero-word" data-hero-word>
              {t.hero.first}
            </span>
          </span>
        </span>{" "}
        <span className="hero-line hero-line-2" data-hero-line>
          <span className="mask">
            <span className="hero-word hero-word-lit" data-hero-word>
              {t.hero.last}
            </span>
          </span>
        </span>
      </h1>

      <div className="hero-bottom" data-hero-drift>
        <div className="actions" data-hero-fade>
          <a className="btn btn-primary" href="#work" data-magnetic>
            <span className="btn-label" data-text={t.hero.work}>
              {t.hero.work}
            </span>
          </a>
          <a className="btn btn-ghost" href="#contact" data-magnetic>
            <span className="btn-label" data-text={t.hero.start}>
              {t.hero.start}
            </span>
          </a>
        </div>
        <p className="scroll-cue mono" data-hero-fade aria-hidden="true">
          <span className="cue-line" />
          {t.hero.scroll}
        </p>
      </div>

      {/* Signs pinned to the landmarks of the 3D hillside; a simple row when there is no WebGL. */}
      <nav className="signs" aria-label={t.hill.aria}>
        {landmarks.map((b) => (
          <a
            key={b.id}
            href={b.href}
            className={`sign sign-${b.tone}${b.empty ? " sign-empty" : ""}`}
            data-landmark={b.id}
            data-index={b.index}
          >
            <small>{t.hill.landmarks[b.id].note}</small>
            <span>{t.hill.landmarks[b.id].label}</span>
          </a>
        ))}
      </nav>
    </section>
  );
}
