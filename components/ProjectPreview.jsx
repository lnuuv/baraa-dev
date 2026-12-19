import LivePreview from "@/components/LivePreview";
import ProjectViewer from "@/components/ProjectViewer";

/**
 * The site shown as a wide "browser" frame with the real site inside, display only.
 * The expand button opens the same site in a pop-up on this page, where it can be used.
 */
export default function ProjectPreview({ project, lang, t }) {
  const x = project.text[lang];
  const host = new URL(project.url).host;
  return (
    <figure className="site">
      <div className="site-bar" aria-hidden="true" dir="ltr">
        <i /><i /><i />
        <span>{host}</span>
      </div>
      <div className="site-body">
        <LivePreview url={project.url} />
        <ProjectViewer url={project.url} name={x.name} host={host} t={t.work} />
      </div>
      <figcaption>{t.work.caption}</figcaption>
    </figure>
  );
}
