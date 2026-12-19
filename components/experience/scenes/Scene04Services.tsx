import type { Copy } from "@/content/copy";

/** Act 4 · The whole building — every service is a floor; floors light up as you reach them. */
export default function Scene04Services({ t }: { t: Copy }) {
  return (
    <section id="services" className="scene services" aria-labelledby="services-title" data-scene="services">
      <header className="scene-head services-head">
        <p className="eyebrow" data-eyebrow>
          (03) {t.services.eyebrow}
        </p>
        <h2 id="services-title" className="display" data-lines>
          {t.services.title}
        </h2>
        <p className="scene-intro" data-reveal>
          {t.services.intro}
        </p>
      </header>
      <ol className="floors" data-floors>
        {t.services.floors.map(([floor, title, text], i) => (
          <li key={title} className="floor" data-floor>
            <span className="floor-light" aria-hidden="true" />
            <span className="floor-no mono" aria-hidden="true">
              F{String(i + 1).padStart(2, "0")}
            </span>
            <div className="floor-body">
              <p className="floor-name">{floor}</p>
              <h3>{title}</h3>
              <p className="floor-text">{text}</p>
            </div>
            <span className="floor-lamp" aria-hidden="true" />
          </li>
        ))}
      </ol>
    </section>
  );
}
