import Image from "next/image";
import LivePreview from "@/components/ui/LivePreview";
import ProjectViewer from "@/components/ui/ProjectViewer";
import type { Copy, Lang } from "@/content/copy";
import { projects } from "@/content/projects";

const pad = (n: number) => String(n).padStart(2, "0");

/** Act 3 · Two lit windows — each project's arched window opens into the real, live site. */
export default function Scene03Work({ t, lang }: { t: Copy; lang: Lang }) {
  return (
    <section id="work" className="scene work" aria-labelledby="work-title" data-scene="work">
      <header className="scene-head">
        <p className="eyebrow" data-eyebrow>
          (02) {t.work.eyebrow}
        </p>
        <h2 id="work-title" className="display" data-lines>
          {t.work.title}
        </h2>
        <p className="scene-intro" data-reveal>
          {t.work.intro}
        </p>
      </header>

      {projects.map((p, i) => {
        const x = p.text[lang];
        const host = new URL(p.url).host;
        const caption = p.embeddable ? t.work.caption : t.work.captionArt;
        return (
          <article key={p.id} id={p.id} className={`case case-${p.tone}`} data-case data-live={p.embeddable || undefined} aria-labelledby={`${p.id}-title`}>
            <div className="case-stage" data-case-stage>
              <div className="case-info" data-case-info>
                <p className="case-index mono">
                  {pad(i + 1)}
                  <span>/{pad(projects.length)}</span>
                </p>
                <h3 id={`${p.id}-title`} className="case-title">
                  {x.name}
                </h3>
                <p className="case-kind">{x.kind}</p>
              </div>

              <figure className="case-frame" data-case-frame>
                <div className="frame-bar" dir="ltr" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <span>{host}</span>
                </div>
                <div className="frame-body" data-cursor={p.embeddable ? t.cursor.view : undefined}>
                  {p.embeddable && <LivePreview url={p.url} loading={t.work.loading} />}
                  <div className="case-art" data-case-art>
                    <Image src={p.image.src} alt={x.alt} fill sizes="(min-width: 900px) 92vw, 100vw" priority={i === 0} />
                  </div>
                </div>
                <figcaption className="sr-only">{caption}</figcaption>
              </figure>
            </div>

            <div className="case-details">
              <p className="case-summary" data-reveal>
                {x.summary}
              </p>
              <dl className="case-facts" data-reveal aria-label={t.work.toolsHeading}>
                <div>
                  <dt>{t.work.myPart}</dt>
                  <dd>{x.role}</dd>
                </div>
                <div>
                  <dt>{t.work.inside}</dt>
                  <dd>
                    <ul className="inside">
                      {x.highlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
                {x.context && (
                  <div>
                    <dt>{t.work.challenge}</dt>
                    <dd>{x.context}</dd>
                  </div>
                )}
                <div>
                  <dt>{t.work.builtWith}</dt>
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
              </dl>
              <div className="case-actions" data-reveal>
                <a className="btn btn-primary" href={p.url} target="_blank" rel="noreferrer" data-magnetic data-cursor={t.cursor.open}>
                  <span className="btn-label" data-text={t.work.visit}>
                    {t.work.visit}
                  </span>
                  <span aria-hidden="true">↗</span>
                  <span className="sr-only">{t.work.newTab}</span>
                </a>
                {p.embeddable && <ProjectViewer url={p.url} name={x.name} host={host} t={t.work} />}
                <p className="case-caption">{caption}</p>
              </div>
            </div>
          </article>
        );
      })}

      <aside className="plot" aria-labelledby="plot-title" data-reveal>
        <p className="plot-note mono">{t.work.plot.note}</p>
        <h3 id="plot-title" className="plot-title">
          {t.work.plot.title}
        </h3>
        <p className="plot-text">{t.work.plot.text}</p>
        <a className="btn btn-primary" href="#contact" data-magnetic>
          <span className="btn-label" data-text={t.work.plot.cta}>
            {t.work.plot.cta}
          </span>
        </a>
      </aside>
    </section>
  );
}
