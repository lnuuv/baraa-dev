import type { Copy } from "@/content/copy";
import MobileMenu from "./MobileMenu";

export const Brand = () => (
  <svg viewBox="0 0 24 30" width="18" height="22" aria-hidden="true">
    <path d="M1 30V12a11 11 0 0 1 22 0v18z" fill="currentColor" />
  </svg>
);

export default function Header({ t }: { t: Copy }) {
  const links: [string, string][] = [
    ["#work", t.nav.work],
    ["#services", t.nav.services],
    ["#process", t.nav.process],
    ["#about", t.nav.about],
  ];
  return (
    <header className="header" data-header>
      <a href="#top" className="brand" aria-label={t.brandAria} data-magnetic>
        <span className="brand-mark">
          <Brand />
        </span>
        <span className="brand-name">{t.hero.first}</span>
      </a>
      <nav aria-label={t.nav.aria} className="nav">
        {links.map(([href, label], i) => (
          <a key={href} href={href}>
            <span className="nav-no mono" aria-hidden="true">
              0{i + 1}
            </span>
            <span className="roll" data-text={label}>
              {label}
            </span>
          </a>
        ))}
      </nav>
      <div className="header-end">
        <a className="lang" href={t.other.href} hrefLang={t.other.lang} lang={t.other.lang} aria-label={t.nav.switchAria}>
          {t.other.label}
        </a>
        <a href="#contact" className="btn btn-primary btn-small header-cta" data-magnetic>
          <span className="btn-label" data-text={t.nav.cta}>
            {t.nav.cta}
          </span>
        </a>
        <MobileMenu links={[...links, ["#contact", t.nav.cta]]} label={t.nav.menu} navLabel={t.nav.aria} controls={t.controls} />
      </div>
    </header>
  );
}
