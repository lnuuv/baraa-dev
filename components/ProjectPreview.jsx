import fs from "node:fs";
import path from "node:path";
import Image from "next/image";

/** The project's promotional artwork, framed as a window. Falls back to a plain title card if the image is missing. */
export default function ProjectPreview({ project, lang, t }) {
  const x = project.text[lang];
  const hasImage = fs.existsSync(path.join(process.cwd(), "public", project.image.src));
  const host = new URL(project.url).host;
  return (
    <figure className="preview">
      <a href={project.url} target="_blank" rel="noreferrer" className="window" aria-label={t.work.previewOpen.replace("{name}", x.name)}>
        <span className="window-bar" aria-hidden="true" dir="ltr">{host}</span>
        {hasImage ? (
          <Image src={project.image.src} alt={x.alt} width={project.image.width} height={project.image.height} sizes="(min-width: 900px) 45vw, 100vw" />
        ) : (
          <span className="card card-am">
            <span className="card-big">{x.name}</span>
          </span>
        )}
      </a>
      <figcaption>{t.work.caption}</figcaption>
    </figure>
  );
}
