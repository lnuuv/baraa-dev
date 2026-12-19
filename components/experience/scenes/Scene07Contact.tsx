import ContactForm from "@/components/ui/ContactForm";
import SocialLinks from "@/components/ui/SocialLinks";
import type { Copy } from "@/content/copy";

/** Act 7 · Let's light your window — the form powers the lamp in the 3D world. */
export default function Scene07Contact({ t }: { t: Copy }) {
  return (
    <section id="contact" className="scene contact" aria-labelledby="contact-title" data-scene="contact">
      <header className="scene-head">
        <p className="eyebrow" data-eyebrow>
          (06) {t.contact.eyebrow}
        </p>
        <h2 id="contact-title" className="display contact-title" data-lines>
          {t.contact.title}
        </h2>
        <p className="scene-intro" data-reveal>
          {t.contact.intro}
        </p>
      </header>
      <ContactForm t={t.contact.form} send={t.cursor.send} />
      <div className="direct" data-reveal>
        <h3 className="mono">{t.contact.direct}</h3>
        <SocialLinks t={t.social} detailed />
      </div>
    </section>
  );
}
