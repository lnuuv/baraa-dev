import { site, whatsappLink } from "@/config/site";
import { WhatsAppIcon } from "./Icons";

/** Small floating WhatsApp circle, fixed to the corner. A plain link, so it works without JavaScript. */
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
    </a>
  );
}
