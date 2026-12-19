import { site } from "@/config/site";
import type { Copy } from "@/content/copy";
import AmmanTime from "./AmmanTime";
import SocialLinks from "./SocialLinks";

/** Daylight after the film: the lights are on. A big name, the inbox, and the way back up. */
export default function Footer({ t, ar }: { t: Copy; ar: boolean }) {
  return (
    <footer className="footer" data-footer>
      <div className="footer-top">
        <p className="footer-ask">{t.footer.ask}</p>
        <a className="footer-mail" href={`mailto:${site.email}`} data-magnetic dir="ltr">
          {site.email}
          <span aria-hidden="true"> ↗</span>
        </a>
      </div>
      <div className="footer-grid">
        <div>
          <h2 className="mono footer-label">{t.footer.follow}</h2>
          <SocialLinks t={t.social} />
        </div>
        <div>
          <p className="mono footer-label">{t.footer.time}</p>
          <p className="footer-time">
            <AmmanTime />
          </p>
        </div>
        <div className="footer-end">
          <a href="#top" className="footer-top-link">
            {t.footer.top}
          </a>
        </div>
      </div>
      <p className="wordmark" data-wordmark aria-hidden="true">
        {ar ? site.arabicName : site.name}
      </p>
      <div className="footer-bottom">
        <p lang={t.other.lang} dir={ar ? "ltr" : "rtl"}>
          {ar ? site.name : site.arabicName}
        </p>
        <p>
          © {new Date().getFullYear()} {t.footer.name} · {t.footer.place}
        </p>
      </div>
    </footer>
  );
}
