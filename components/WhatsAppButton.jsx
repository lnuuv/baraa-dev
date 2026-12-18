import { site, whatsappLink } from "@/config/site";
import { WhatsAppIcon } from "./Icons";

/** Floating WhatsApp button, fixed to the corner on every screen. A plain link, so it works without JavaScript. */
export default function WhatsAppButton() {
  return (
    <a
      className="wa-float"
      href={whatsappLink("Hello Albaraa, I found your portfolio and I'd like to talk about a project.")}
      target="_blank"
      rel="noreferrer"
      aria-label={`Chat with Albaraa on WhatsApp, ${site.whatsappDisplay} (opens in a new tab)`}
    >
      <WhatsAppIcon width="30" height="30" />
      <span className="wa-label">WhatsApp</span>
    </a>
  );
}
