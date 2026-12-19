import type { Copy } from "@/content/copy";

/** Act 5 · From empty plot to open door — four steps slide past while the door swings open. */
export default function Scene05Process({ t }: { t: Copy }) {
  return (
    <section id="process" className="scene process" aria-labelledby="process-title" data-scene="process">
      <div className="process-pin" data-process-pin>
        <header className="scene-head">
          <p className="eyebrow" data-eyebrow>
            (04) {t.process.eyebrow}
          </p>
          <h2 id="process-title" className="display" data-lines>
            {t.process.title}
          </h2>
          <p className="scene-intro" data-reveal>
            {t.process.intro}
          </p>
        </header>
        <div className="process-viewport">
          <ol className="process-track" data-track>
            {t.process.steps.map(([title, text], i) => (
              <li key={title} className="step" data-step>
                <span className="step-no" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="process-progress" aria-hidden="true">
          <span data-progress />
        </div>
      </div>
    </section>
  );
}
