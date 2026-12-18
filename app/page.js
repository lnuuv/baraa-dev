import Header from "@/components/Header";
import Hillside from "@/components/Hillside";
import HillsideFlat from "@/components/HillsideFlat";
import Motion from "@/components/Motion";
import ProjectPreview from "@/components/ProjectPreview";
import ContactForm from "@/components/ContactForm";
import SocialLinks from "@/components/SocialLinks";
import WhatsAppButton from "@/components/WhatsAppButton";
import { projects } from "@/content/projects";
import { site } from "@/config/site";

const floors = [
  ["The front window", "UI/UX design", "What your customers see and tap first: clear pages, easy paths, comfortable on a phone."],
  ["The shop floor", "Custom websites and frontend", "A site for your business, product, service or yourself, built for what you actually do."],
  ["The back room", "Backend and database", "Where products, orders, accounts or content are kept, so the site does real work."],
  ["The extra floor", "Web applications", "Tools that go beyond pages, within a scope I can deliver well. Mobile apps only in a limited way."],
  ["The lock on the door", "Security for what I build", "I look after the security of my own projects. Payment systems are not my specialty, so if you need them we talk about that first."],
];

const steps = [
  ["Talk", "You tell me about your business, your customers and what is not working today."],
  ["Shape", "We agree on what to build. I sketch the pages and the look before building them."],
  ["Build", "I build it and share progress, so you can react while changes are still easy."],
  ["Open the door", "We check it together on real screens, then put it online and go through how it works."],
];

export default function Home() {
  return (
    <>
      <a href="#work" className="skip">Skip to the work</a>
      <Header />
      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="hello"><span lang="ar" dir="rtl">{site.arabicName}</span> · Vibe coder in Jordan</p>
            <h1 id="hero-title">
              <span className="mask"><span className="name-word">Albaraa</span></span>{" "}
              <span className="mask"><span className="name-word name-last">Ammar</span></span>
            </h1>
            <div className="hero-row">
              <p className="lead">I build websites that switch the lights on for a business: what customers see, and everything working behind it.</p>
              <div className="actions">
                <a className="btn" href="#work">View work</a>
                <a className="btn btn-ghost" href="#contact">Start a project</a>
              </div>
            </div>
          </div>
          <Hillside><HillsideFlat /></Hillside>
        </section>

        <section id="work" className="section work" aria-labelledby="work-title">
          <header className="section-head" data-reveal>
            <h2 id="work-title">Two lit windows</h2>
            <p>Two client projects, both live. Go in and look around.</p>
          </header>
          {projects.map((p, i) => (
            <article key={p.id} id={p.id} className="case" data-reveal aria-labelledby={`${p.id}-title`}>
              <ProjectPreview project={p} />
              <div className="case-text">
                <p className="kind">Project {i + 1} · {p.kind}</p>
                <h3 id={`${p.id}-title`}>{p.name}</h3>
                <p className="summary">{p.summary}</p>
                <dl>
                  <dt>My part</dt><dd>{p.role}</dd>
                  <dt>Inside</dt><dd><ul>{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul></dd>
                  {p.context && <><dt>The challenge</dt><dd>{p.context}</dd></>}
                  {p.stack.length > 0 && <><dt>Built with</dt><dd><ul className="tags">{p.stack.map((s) => <li key={s}>{s}</li>)}</ul></dd></>}
                </dl>
                <a className="btn" href={p.url} target="_blank" rel="noreferrer">Visit the live site <span aria-hidden="true">↗</span><span className="sr-only">(opens in a new tab)</span></a>
              </div>
            </article>
          ))}
        </section>

        <section id="services" className="section services" aria-labelledby="services-title">
          <header className="section-head" data-reveal>
            <h2 id="services-title">The whole building, not just the facade</h2>
            <p>For businesses with no website, businesses whose site is letting them down, and people who need a place of their own.</p>
          </header>
          <ul className="building">
            {floors.map(([floor, title, text]) => (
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
            <h2 id="process-title">From empty plot to open door</h2>
            <p>How working together goes. Timing depends on the project, so we settle it once we know what it is.</p>
          </header>
          <div className="steps">
            <span className="steps-line" aria-hidden="true" />
            <ol>
              {steps.map(([title, text]) => (
                <li key={title} data-reveal><h3>{title}</h3><p>{text}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section id="about" className="section about" aria-labelledby="about-title">
          <h2 id="about-title" data-reveal>Yes, I call it vibe coding.</h2>
          <div data-reveal>
            <p className="big">I’m Albaraa, a freelancer in Jordan. I start from how something should feel to the person using it, then experiment and build until it works that way.</p>
            <p>I’m independent, so the person you talk to is the person building your site. When a project asks for something I haven’t used yet, I say so, and I learn it on the job, as I did on Marj Al-Hamam.</p>
            <h3>Tools I’ve built with</h3>
            <ul className="tags">{["Next.js", "React", "Three.js", "GSAP", "JavaScript", "HTML", "CSS", "Tailwind CSS", "Supabase", "Firebase", "Git", "Figma"].map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </section>

        <section id="contact" className="section contact" aria-labelledby="contact-title">
          <header className="section-head" data-reveal>
            <h2 id="contact-title">Let’s light your window</h2>
            <p>Tell me what you do and what you need. A few lines is enough to start.</p>
          </header>
          <ContactForm />
          <div className="direct">
            <h3>Or reach me directly</h3>
            <SocialLinks detailed />
          </div>
        </section>
      </main>
      <footer className="footer">
        <p className="footer-ar" lang="ar" dir="rtl">{site.arabicName}</p>
        <p>© {new Date().getFullYear()} {site.name} · Jordan</p>
        <SocialLinks />
        <a href="#top">Back to the hillside ↑</a>
      </footer>
      <WhatsAppButton />
      <Motion />
    </>
  );
}
