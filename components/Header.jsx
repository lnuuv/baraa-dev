export default function Header({ t }) {
  const links = [["#work", t.nav.work], ["#services", t.nav.services], ["#process", t.nav.process], ["#about", t.nav.about]];
  return (
    <header className="header">
      <a href="#top" className="brand" aria-label={t.brandAria}>
        <svg viewBox="0 0 24 30" width="20" height="25" aria-hidden="true"><path d="M1 30V12a11 11 0 0 1 22 0v18z" fill="currentColor" /></svg>
        <span>{t.hero.first}</span>
      </a>
      <nav aria-label={t.nav.aria}>
        {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
      </nav>
      <div className="header-end">
        <a className="lang" href={t.other.href} hrefLang={t.other.lang} lang={t.other.lang} aria-label={t.nav.switchAria}>{t.other.label}</a>
        <a href="#contact" className="btn btn-small">{t.nav.cta}</a>
      </div>
    </header>
  );
}
