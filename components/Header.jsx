import { site } from "@/config/site";

const links = [["#work", "Work"], ["#services", "Services"], ["#process", "Process"], ["#about", "About"]];

export default function Header() {
  return (
    <header className="header">
      <a href="#top" className="brand" aria-label={`${site.name}, back to top`}>
        <svg viewBox="0 0 24 30" width="20" height="25" aria-hidden="true"><path d="M1 30V12a11 11 0 0 1 22 0v18z" fill="currentColor" /></svg>
        <span>Albaraa</span>
      </a>
      <nav aria-label="Main">
        {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
      </nav>
      <a href="#contact" className="btn btn-small">Start a project</a>
    </header>
  );
}
