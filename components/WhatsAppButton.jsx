import { site, whatsappLink } from "@/config/site";
import { WhatsAppIcon } from "./Icons";

/** Small floating WhatsApp circle, fixed to the corner. A plain link, so it works without JavaScript. */
export default function WhatsAppButton({ t }) {
  return (
    <a
      className="wa-float"
      href={whatsappLink(t.text)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${t.aria}, ${site.whatsappDisplay} ${t.newTab}`}
    >
      <WhatsAppIcon width="30" height="30" />
    </a>
  );
}
