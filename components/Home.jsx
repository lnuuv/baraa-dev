import Header from "@/components/Header";
import Hillside from "@/components/Hillside";
import HillsideFlat from "@/components/HillsideFlat";
import Motion from "@/components/Motion";
import ProjectPreview from "@/components/ProjectPreview";
import ContactForm from "@/components/ContactForm";
import SocialLinks from "@/components/SocialLinks";
import WhatsAppButton from "@/components/WhatsAppButton";
import { copy } from "@/content/copy";
import { projects } from "@/content/projects";
import { site } from "@/config/site";

const tools = ["Next.js", "React", "Three.js", "GSAP", "JavaScript", "HTML", "CSS", "Tailwind CSS", "Supabase", "Firebase", "Git", "Figma"];

/** The whole page. `lang` picks the language; English is the primary version. */
export default function Home({ lang }) {
  const t = copy[lang];
  const ar = lang === "ar";
  return (
    <>
      <a href="#work" className="skip">{t.skip}</a>
      <Header t={t} />
      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="hello">
              <span lang={t.other.lang} dir={ar ? "ltr" : "rtl"}>{ar ? site.name : site.arabicName}</span> · {t.hero.hello}
            </p>
            <h1 id="hero-title">
              <span className="mask"><span className="name-word">{t.hero.first}</span></span>{" "}
              <span className="mask"><span className="name-word name-last">{t.hero.last}</span></span>
            </h1>
            <div className="hero-row">
              <p className="lead">{t.hero.lead}</p>
              <div className="actions">
                <a className="btn" href="#work">{t.hero.work}</a>
                <a className="btn btn-ghost" href="#contact">{t.hero.start}</a>
              </div>
            </div>
          </div>
          <Hillside labels={t.hill.landmarks} ui={{ aria: t.hill.aria, flat: t.hill.flat, threeD: t.hill.threeD }}>
            <HillsideFlat />
          </Hillside>
        </section>

        <section id="work" className="section work" aria-labelledby="work-title">
          <header className="section-head" data-reveal>
            <h2 id="work-title">{t.work.title}</h2>
            <p>{t.work.intro}</p>
          </header>
          {projects.map((p, i) => {
            const x = p.text[lang];
            return (
              <article key={p.id} id={p.id} className="case" data-reveal aria-labelledby={`${p.id}-title`}>
                <ProjectPreview project={p} lang={lang} t={t} />
                <div className="case-body">
                  <aside className="case-card" aria-label={t.work.toolsHeading}>
                    <dl>
                      <dt>{t.work.myPart}</dt>
                      <dd>{x.role}</dd>
                      <dt>{t.work.builtWith}</dt>
                      <dd>
                        {p.stack.length > 0 ? (
                          <ul className="tags" dir="ltr">{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
                        ) : (
                          t.work.notListed
                        )}
                      </dd>
                    </dl>
                  </aside>
                  <div className="case-text">
                    <p className="kind">{t.work.project} {i + 1} · {x.kind}</p>
                    <h3 id={`${p.id}-title`}>{x.name}</h3>
                    <p className="summary">{x.summary}</p>
                    <h4>{t.work.inside}</h4>
                    <ul className="inside">{x.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
                    {x.context && (
                      <>
                        <h4>{t.work.challenge}</h4>
                        <p className="context">{x.context}</p>
                      </>
                    )}
                    <a className="btn" href={p.url} target="_blank" rel="noreferrer">
                      {t.work.visit} <span aria-hidden="true">↗</span>
                      <span className="sr-only">{t.work.newTab}</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <section id="services" className="section services" aria-labelledby="services-title">
          <header className="section-head" data-reveal>
            <h2 id="services-title">{t.services.title}</h2>
            <p>{t.services.intro}</p>
          </header>
          <ul className="building">
            {t.services.floors.map(([floor, title, text]) => (
              <li key={title} className="floor on">
                <span className="pane" aria-hidden="true" />
                <p className="floor-name">{floor}</p>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="process" className="section process" aria-labelledby="process-title">
          <header className="section-head" data-reveal>
            <h2 id="process-title">{t.process.title}</h2>
            <p>{t.process.intro}</p>
          </header>
          <div className="steps">
            <span className="steps-line" aria-hidden="true" />
            <ol>
              {t.process.steps.map(([title, text]) => (
                <li key={title} data-reveal>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="about" className="section about" aria-labelledby="about-title">
          <h2 id="about-title" data-reveal>{t.about.title}</h2>
          <div data-reveal>
            <p className="big">{t.about.big}</p>
            <p>{t.about.body}</p>
            <h3>{t.about.tools}</h3>
            <ul className="tags" dir="ltr">{tools.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </section>

        <section id="contact" className="section contact" aria-labelledby="contact-title">
          <header className="section-head" data-reveal>
            <h2 id="contact-title">{t.contact.title}</h2>
            <p>{t.contact.intro}</p>
          </header>
          <ContactForm t={t.contact.form} />
          <div className="direct">
            <h3>{t.contact.direct}</h3>
            <SocialLinks t={t.social} detailed />
          </div>
        </section>
      </main>
      <footer className="footer">
        <p className="footer-ar" lang="ar" dir="rtl">{site.arabicName}</p>
        <p>© {new Date().getFullYear()} {t.footer.name} · {t.footer.place}</p>
        <SocialLinks t={t.social} />
        <a href="#top">{t.footer.top}</a>
      </footer>
      <WhatsAppButton t={t.wa} />
      <Motion />
    </>
  );
}
