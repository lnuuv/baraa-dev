import type { Copy } from "@/content/copy";

const tools = ["Next.js", "React", "Three.js", "GSAP", "JavaScript", "HTML", "CSS", "Tailwind CSS", "Supabase", "Firebase", "Git", "Figma"];

/** Act 6 · Yes, I call it vibe coding — who builds your site, and with what. */
export default function Scene06About({ t }: { t: Copy }) {
  const loop = [...tools, ...tools];
  return (
    <section id="about" className="scene about" aria-labelledby="about-title" data-scene="about">
      <div className="about-copy">
        <p className="eyebrow" data-eyebrow>
          (05) {t.about.eyebrow}
        </p>
        <h2 id="about-title" className="display about-title" data-lines>
          {t.about.title}
        </h2>
        <div className="about-grid">
          <p className="about-big" data-lines>
            {t.about.big}
          </p>
          <p className="about-body" data-reveal>
            {t.about.body}
          </p>
        </div>
        <h3 className="tools-title mono">{t.about.tools}</h3>
        <ul className="tools-list" dir="ltr">
          {tools.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      {/* the same tools as a moving band; the list above is what assistive tech reads */}
      <div className="marquees" aria-hidden="true" dir="ltr">
        {[0, 1].map((row) => (
          <div key={row} className={`marquee${row ? " marquee-alt" : ""}`} data-marquee>
            <div className="marquee-inner" data-marquee-inner>
              {loop.map((x, i) => (
                <span key={`${x}-${i}`}>
                  {x}
                  <i />
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
