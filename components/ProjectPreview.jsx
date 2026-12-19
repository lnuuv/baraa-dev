import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import ProjectViewer from "@/components/ProjectViewer";

/**
 * The site shown as a wide "browser" frame: the promotional artwork, display only.
 * The expand button opens the real, interactive site in a pop-up on the same page.
 */
export default function ProjectPreview({ project, lang, t }) {
  const x = project.text[lang];
  const hasImage = fs.existsSync(path.join(process.cwd(), "public", project.image.src));
  const host = new URL(project.url).host;
  return (
    <figure className="site">
      <div className="site-bar" aria-hidden="true" dir="ltr">
        <i /><i /><i />
        <span>{host}</span>
      </div>
      <div className="site-body">
        {hasImage ? (
          <>
            <Image className="site-back" src={project.image.src} alt="" fill sizes="30vw" aria-hidden="true" />
            <Image className="site-front" src={project.image.src} alt={x.alt} fill sizes="(min-width: 900px) 70vw, 100vw" />
          </>
        ) : (
          <span className="card card-am"><span className="card-big">{x.name}</span></span>
        )}
        <ProjectViewer url={project.url} name={x.name} host={host} t={t.work} />
      </div>
      <figcaption>{t.work.caption}</figcaption>
    </figure>
  );
}
