import { site, whatsappLink } from "@/config/site";
import type { Copy } from "@/content/copy";
import { WhatsAppIcon } from "./Icons";

/** Small floating WhatsApp circle, fixed to the corner. A plain link, so it works without JavaScript. */
export default function WhatsAppButton({ t }: { t: Copy["wa"] }) {
  return (
    <a
      className="wa-float"
      href={whatsappLink(t.text)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${t.aria}, ${site.whatsappDisplay} ${t.newTab}`}
      data-magnetic
    >
      <WhatsAppIcon width="26" height="26" />
    </a>
  );
}
