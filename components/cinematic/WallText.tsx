import Image from "next/image";
import type { ReactNode } from "react";
import AmmanTime from "@/components/ui/AmmanTime";
import ContactForm from "@/components/ui/ContactForm";
import SocialLinks from "@/components/ui/SocialLinks";
import type { Copy } from "@/content/copy";

const pad = (n: number) => String(n).padStart(2, "0");

/** "Next.js, React" → each name isolated left-to-right, so Arabic lines keep their order. */
const Names = ({ list }: { list: string }) => (
  <ul className="wall-names">
    {list.split(", ").map((n) => (
      <li key={n}>
        <bdi dir="ltr">{n}</bdi>
      </li>
    ))}
  </ul>
);

/** One piece of writing on the wall. It rises, rests where it can be read, and leaves through the top. */
function Item({ children, className = "", ...rest }: { children: ReactNode; className?: string; id?: string; "data-chapter"?: string; "data-wall-model"?: boolean }) {
  return (
    <div className={`wall-item ${className}`} data-wall-item {...rest}>
      {children}
    </div>
  );
}

/**
 * Everything written on the wall of the final room: services, 3D, process, about, tools, contact and
 * what a page would call its footer. In the film the column travels up the 3D wall with the scroll
 * (lib/cinematic/wall.ts); in the still version it is simply the rest of the page.
 */
export default function WallText({ t }: { t: Copy }) {
  const count = t.services.floors.length;
  return (
    <div className="wall" data-wall>
      <div className="wall-column" data-wall-column>
        <section aria-labelledby="services-title">
          <Item id="services" data-chapter="services" className="wall-head">
            <p className="eyebrow" data-eyebrow>
              {t.services.eyebrow}
            </p>
            <h2 id="services-title" className="wall-title" data-lines>
              {t.services.title}
            </h2>
            <p className="wall-lead" data-reveal>
              {t.services.intro}
            </p>
          </Item>
          {t.services.floors.map(([floor, title, text], i) => (
            <Item key={title} className="wall-service">
              <p className="wall-note mono">
                <span className="wall-count" dir="ltr">
                  {pad(i + 1)} / {pad(count)}
                </span>
                <span>{floor}</span>
              </p>
              <h3 className="wall-big">{title}</h3>
              <p className="wall-text">{text}</p>
            </Item>
          ))}
        </section>

        <section aria-labelledby="design-title">
          <Item id="design" data-chapter="design" data-wall-model className="wall-design">
            <p className="eyebrow" data-eyebrow>
              {t.design.eyebrow}
            </p>
            <h2 id="design-title" className="wall-title">
              {t.design.title}
            </h2>
            <p className="wall-lead">{t.design.big}</p>
            <p className="wall-text">
              {t.design.text} <span className="film-only">{t.design.live}</span>
            </p>
            <div className="beat-still still-hall" aria-hidden="true" data-still>
              <Image className="still-img" src="/stills/corridor.webp" alt="" width={1600} height={900} sizes="(min-width: 900px) 62vw, 112vw" data-still-img />
            </div>
          </Item>
        </section>

        <section aria-labelledby="process-title">
          <Item id="process" data-chapter="process" className="wall-head">
            <p className="eyebrow" data-eyebrow>
              {t.process.eyebrow}
            </p>
            <h2 id="process-title" className="wall-title" data-lines>
              {t.process.title}
            </h2>
            <p className="wall-lead" data-reveal>
              {t.process.intro}
            </p>
          </Item>
          {t.process.steps.map(([title, text], i) => (
            <Item key={title} className="wall-step">
              <span className="wall-no" aria-hidden="true">
                {pad(i + 1)}
              </span>
              <div>
                <h3 className="wall-big">{title}</h3>
                <p className="wall-text">{text}</p>
              </div>
            </Item>
          ))}
        </section>

        <section aria-labelledby="about-title">
          <Item id="about" data-chapter="about" className="wall-about">
            <p className="eyebrow" data-eyebrow>
              {t.about.eyebrow}
            </p>
            <h2 id="about-title" className="wall-statement">
              {t.about.title}
            </h2>
            <p className="wall-lead">{t.about.big}</p>
            <p className="wall-text">{t.about.body}</p>
          </Item>
        </section>

        <section aria-labelledby="tools-title">
          <Item id="tools" data-chapter="tools" className="wall-tools">
            <p className="eyebrow" data-eyebrow>
              {t.tools.eyebrow}
            </p>
            <h2 id="tools-title" className="wall-statement">
              {t.tools.title}
            </h2>
            <dl className="wall-groups">
              {t.tools.groups.map(([label, list]) => (
                <div key={label}>
                  <dt className="mono">{label}</dt>
                  <dd>
                    <Names list={list} />
                  </dd>
                </div>
              ))}
              <div>
                <dt className="mono">{t.tools.spaceTitle}</dt>
                <dd>
                  <ul className="wall-roles">
                    {t.tools.space.map(([name, role]) => (
                      <li key={name}>
                        <b>
                          <bdi dir="ltr">{name}</bdi>
                        </b>
                        <span>{role}</span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
            <p className="wall-text">{t.tools.note}</p>
          </Item>
        </section>

        <section aria-labelledby="contact-title">
          <Item id="contact" data-chapter="contact" className="wall-contact">
            <p className="eyebrow" data-eyebrow>
              {t.contact.eyebrow}
            </p>
            <h2 id="contact-title" className="wall-title">
              <span className="wall-ask">{t.contact.ask}</span> <span>{t.contact.title}</span>
            </h2>
            <p className="wall-text">{t.contact.intro}</p>
            <div className="beat-still still-door" aria-hidden="true" data-still>
              <Image className="still-img" src="/stills/door.webp" alt="" width={1600} height={900} sizes="50vw" data-still-img />
            </div>
            <ContactForm t={t.contact.form} send={t.cursor.send} />
          </Item>
        </section>

        <footer>
          {/* the simple page ends where it began, over the city */}
          <div className="beat-still still-hill" aria-hidden="true" data-still>
            <Image className="still-img" src="/stills/city.webp" alt="" width={1600} height={900} sizes="(max-aspect-ratio: 1/1) 120vw, 100vw" data-still-img />
          </div>
          <Item id="direct" className="wall-foot">
            <h2 className="wall-statement">{t.footer.title}</h2>
            <SocialLinks t={t.social} detailed />
            <dl className="wall-facts">
              <div>
                <dt className="mono">{t.footer.location}</dt>
                <dd>{t.footer.place}</dd>
              </div>
              <div>
                <dt className="mono">{t.footer.time}</dt>
                <dd>
                  <AmmanTime />
                </dd>
              </div>
            </dl>
            <p className="wall-end">
              <span>
                © {new Date().getFullYear()} {t.footer.name}
              </span>
              <a href="#top" data-home>
                {t.footer.top} <span aria-hidden="true">↺</span>
              </a>
            </p>
          </Item>
        </footer>
      </div>
    </div>
  );
}
