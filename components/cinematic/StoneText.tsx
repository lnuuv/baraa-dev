import Image from "next/image";
import type { ReactNode } from "react";
import type { Copy } from "@/content/copy";
import type { StoneId } from "@/lib/cinematic/stones";
import { stills } from "@/lib/stills";

const pad = (n: number) => String(n).padStart(2, "0");

/** Which stone carries which service, in the order of `services.floors`. */
const FLOORS: readonly StoneId[] = ["interface", "websites", "database", "apps", "security"];

/** One piece of writing on a stone. */
function Stone({ of, children, className = "", ...rest }: { of: StoneId; children: ReactNode; className?: string; id?: string; "data-chapter"?: string }) {
  return (
    <div className={`wall-item stone ${className}`} data-stone={of} {...rest}>
      {children}
    </div>
  );
}

/**
 * The services and the 3D work. In the film each stands on one of the stones that fly out of the wall
 * (components/cinematic/canvas/StoneLayer.tsx lays it there), and the camera decides in which order they
 * are read (lib/cinematic/stones.ts); on the simple page they are two ordinary sections.
 */
export default function StoneText({ t }: { t: Copy }) {
  const count = t.services.floors.length;
  return (
    <div className="stones" data-stones>
      <section aria-labelledby="services-title">
        <Stone of="services" id="services" data-chapter="services" className="wall-head">
          <p className="eyebrow" data-eyebrow>
            {t.services.eyebrow}
          </p>
          <h2 id="services-title" className="wall-title" data-lines>
            {t.services.title}
          </h2>
          <p className="wall-lead" data-reveal>
            {t.services.intro}
          </p>
        </Stone>
        {t.services.floors.map(([floor, title, text], i) => (
          <Stone key={title} of={FLOORS[i]} className="wall-service">
            <p className="wall-note mono">
              <span className="wall-count" dir="ltr">
                {pad(i + 1)} / {pad(count)}
              </span>
              <span>{floor}</span>
            </p>
            <h3 className="wall-big">{title}</h3>
            <p className="wall-text">{text}</p>
          </Stone>
        ))}
      </section>

      <section aria-labelledby="design-title">
        <Stone of="design" id="design" className="wall-design">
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
            <Image className="still-img" src={stills.corridor} alt="" width={1600} height={900} sizes="(min-width: 900px) 62vw, 112vw" data-still-img />
          </div>
        </Stone>
      </section>
    </div>
  );
}
