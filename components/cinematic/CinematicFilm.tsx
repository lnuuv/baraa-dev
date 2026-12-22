import Image from "next/image";
import type { CSSProperties } from "react";
import HillsideFlat from "@/components/ui/HillsideFlat";
import ProjectViewer from "@/components/ui/ProjectViewer";
import { site } from "@/config/site";
import type { Copy, Lang } from "@/content/copy";
import { projects } from "@/content/projects";
import { FILM_UNITS } from "@/lib/cinematic/shots";
import CinematicStage from "./CinematicStage";
import WallText from "./WallText";

const pad = (n: number) => String(n).padStart(2, "0");

const PINS = [
  { id: "marj-al-hamam", copy: "marj-al-hamam", letter: "A", tone: "warm" },
  { id: "am-agency", copy: "am-agency", letter: "B", tone: "cool" },
  { id: "new-business", copy: "yours", letter: "C", tone: "site" },
] as const;

/**
 * The film: one tall section whose stage stays on screen while the scroll drives the camera from
 * the city, back through the studio window, along the corridor and its three project windows, past
 * the developer into the final room, and out through its door back to the first frame.
 *
 * All of its text is plain server-rendered HTML in reading order. With WebGL and motion it sits
 * over the 3D stage as timed overlays; without them (`html:not(.cine)`) the same markup becomes
 * an ordinary, designed page of stills — nothing is lost.
 */
export default function CinematicFilm({ t, lang }: { t: Copy; lang: Lang }) {
  const ar = lang === "ar";
  const f = t.film;
  return (
    <section id="film" className="reel" aria-label={f.aria} style={{ "--film-units": FILM_UNITS.toFixed(3) } as CSSProperties} data-reel>
      <div className="reel-stage" data-reel-stage>
        <CinematicStage arabic={ar} />
        <div className="reel-shade" aria-hidden="true" />

        {/* 01 · the city */}
        <section className="beat beat-city" data-beat="city" aria-labelledby="hero-title">
          <div className="beat-still beat-still-city" aria-hidden="true">
            <HillsideFlat />
          </div>
          <div className="city-top">
            <p className="mono">
              <span lang={t.other.lang} dir={ar ? "ltr" : "rtl"} className="hero-other">
                {ar ? site.name : site.arabicName}
              </span>
              <span aria-hidden="true"> · </span>
              {t.hero.hello}
            </p>
            <p className="mono city-coords" dir="ltr">
              {site.city.coords}
            </p>
          </div>
          <h1 id="hero-title" className="city-name">
            <span>{t.hero.first}</span> <span className="city-name-lit">{t.hero.last}</span>
          </h1>
          <div className="city-bottom">
            <div className="actions">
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
            <p className="scroll-cue mono" aria-hidden="true">
              <span className="cue-line" />
              {f.scroll}
            </p>
          </div>
          <nav className="pins" aria-label={t.hill.aria}>
            {PINS.map((p) => (
              <a key={p.id} href={`#${p.id}`} className={`pin pin-${p.tone}`} data-pin={p.id}>
                <b aria-hidden="true">{p.letter}</b>
                <span>
                  <small>{t.hill.landmarks[p.copy].note}</small>
                  {t.hill.landmarks[p.copy].label}
                </span>
              </a>
            ))}
          </nav>
        </section>

        {/* 02 · the studio */}
        <section className="beat beat-studio" data-beat="studio" aria-labelledby="manifesto-title">
          <p className="eyebrow">{t.manifesto.eyebrow}</p>
          <h2 id="manifesto-title" className="studio-text">
            {t.manifesto.before} <mark>{t.manifesto.highlight}</mark> {t.manifesto.after}
          </h2>
        </section>

        {/* 03–04 · the first two windows */}
        <div id="work" className="beat-group">
          {projects.map((p, i) => {
            const x = p.text[lang];
            const host = new URL(p.url).host;
            return (
              <article
                key={p.id}
                id={p.id}
                className={`beat beat-case beat-case-${i === 0 ? "start" : "end"} case-${p.tone}`}
                data-beat={i === 0 ? "marj" : "agency"}
                aria-labelledby={`${p.id}-title`}
              >
                <figure className="beat-still beat-still-case">
                  <Image src={p.image.src} alt={x.alt} width={p.image.width} height={p.image.height} sizes="(min-width: 900px) 40vw, 100vw" />
                </figure>
                <div className="case-panel">
                  <p className="eyebrow">
                    {t.work.eyebrow} <span className="mono case-count">{`${pad(i + 1)}/${pad(projects.length)}`}</span>
                  </p>
                  <h3 id={`${p.id}-title`} className="case-title">
                    {x.name}
                  </h3>
                  <p className="case-kind">{x.kind}</p>
                  <dl className="case-facts">
                    <div>
                      <dt>{f.overview}</dt>
                      <dd>{x.summary}</dd>
                    </div>
                    <div>
                      <dt>{f.role}</dt>
                      <dd>{x.role}</dd>
                    </div>
                    <div>
                      <dt>{f.technologies}</dt>
                      <dd>
                        {p.stack.length > 0 ? (
                          <ul className="tags" dir="ltr">
                            {p.stack.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        ) : (
                          t.work.notListed
                        )}
                      </dd>
                    </div>
                    <div className="case-inside">
                      <dt>{t.work.inside}</dt>
                      <dd>
                        <ul className="inside">
                          {x.highlights.map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  </dl>
                  <div className="case-actions">
                    <a className="btn btn-primary" href={p.url} target="_blank" rel="noreferrer" data-magnetic data-cursor={t.cursor.open}>
                      <span className="btn-label" data-text={f.visit}>
                        {f.visit}
                      </span>
                      <span aria-hidden="true">↗</span>
                      <span className="sr-only">{t.work.newTab}</span>
                    </a>
                    {p.embeddable && <ProjectViewer url={p.url} name={x.name} host={host} t={t.work} />}
                  </div>
                </div>
              </article>
            );
          })}

          {/* 05 · the third window: the project that is not built yet */}
          <aside id="new-business" className="beat beat-build" data-beat="yours" aria-labelledby="build-title">
            <p className="mono build-note">{f.build.note}</p>
            <h3 id="build-title" className="build-title">
              {f.build.title}
            </h3>
            <p className="build-line">{f.build.line}</p>
            <p className="build-text">{t.work.plot.text}</p>
            <a className="btn btn-primary" href="#contact" data-magnetic>
              <span className="btn-label" data-text={f.build.cta}>
                {f.build.cta}
              </span>
            </a>
          </aside>
        </div>

        {/* 06 · the developer */}
        <section id="developer" className="beat beat-dev" data-beat="developer" aria-labelledby="dev-title">
          <div className="beat-still beat-still-dev" aria-hidden="true">
            <span className="still-name" dir="ltr">
              <span>ALBARAA</span> <span>AMMAR</span>
            </span>
            {/* a frame of the film itself: the 3D figure in his light */}
            <Image className="still-figure" src="/figure/albaraa.webp" alt="" width={828} height={1035} sizes="(min-width: 900px) 26rem, 70vw" />
          </div>
          <h2 id="dev-title" className="sr-only">
            {t.footer.name}
          </h2>
          <p className="sr-only">{f.developer.alt}</p>
          <div className="dev-caption">
            <p className="eyebrow">{f.developer.eyebrow}</p>
            <p className="dev-line">{f.developer.line}</p>
            <p className="dev-hint mono" aria-hidden="true">
              <span className="hint-mouse">{f.developer.hint}</span>
              <span className="hint-touch">{f.developer.hintTouch}</span>
            </p>
          </div>
        </section>

        <p className="reel-still-note mono">{f.still}</p>

        {/* 07 · the room: everything else is written on its wall */}
        <WallText t={t} />

        {/* 08 · the way out (only the film has a door) */}
        <section className="beat beat-door" data-beat="door" aria-labelledby="door-title">
          <p className="eyebrow">{f.door.eyebrow}</p>
          <h2 id="door-title" className="door-title">
            {f.door.title}
          </h2>
          <a className="btn btn-primary" href="#top" data-home data-magnetic>
            <span className="btn-label" data-text={f.door.cta}>
              {f.door.cta}
            </span>
          </a>
        </section>

        <div className="reel-fade" aria-hidden="true" data-reel-fade />
        <a className="reel-skip mono" href="#services" aria-label={f.skipAria} data-reel-skip>
          {f.skip} <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
  );
}
