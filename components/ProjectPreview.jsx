import fs from "node:fs";
import path from "node:path";
import Image from "next/image";

/** Shows a real screenshot if one exists in /public/projects, otherwise an honest typographic card. */
export default function ProjectPreview({ project }) {
  const hasShot = fs.existsSync(path.join(process.cwd(), "public", project.screenshot));
  const host = new URL(project.url).host;
  return (
    <figure className="preview">
      <a href={project.url} target="_blank" rel="noreferrer" className="window" aria-label={`Open the ${project.name} website in a new tab`}>
        <span className="window-bar" aria-hidden="true">{host}</span>
        {hasShot ? (
          <Image src={project.screenshot} alt={`Screenshot of the ${project.name} website`} width={1440} height={900} sizes="(min-width: 900px) 55vw, 100vw" />
        ) : project.id === "marj-al-hamam" ? (
          <span className="card card-marj">
            <span className="card-top">Marj Alhamam Dairy</span>
            <span lang="ar" dir="rtl" className="card-ar">الألبان التي تعرفها،<br />اطلبها أونلاين.</span>
            <span className="card-foot">“The dairy you know, order it online.”</span>
          </span>
        ) : (
          <span className="card card-am">
            <span className="card-top">Promotional website</span>
            <span className="card-big">AM<br />Agency</span>
            <span className="card-foot">Visit the live site to see it →</span>
          </span>
        )}
      </a>
      {!hasShot && <figcaption>Title card, not a screenshot. Open the live site for the real thing.</figcaption>}
    </figure>
  );
}
