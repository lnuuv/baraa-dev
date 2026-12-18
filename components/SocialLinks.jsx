import { site, whatsappLink } from "@/config/site";
import { InstagramIcon, MailIcon, SnapchatIcon, WhatsAppIcon } from "./Icons";

const items = () => [
  { label: "Email", detail: site.email, href: `mailto:${site.email}`, Icon: MailIcon },
  { label: "WhatsApp", detail: site.whatsappDisplay, href: whatsappLink(), Icon: WhatsAppIcon, external: true },
  { label: "Instagram", detail: "@_lnuuv", href: site.instagram, Icon: InstagramIcon, external: true },
  { label: "Snapchat", detail: "@l_nuuv", href: site.snapchat, Icon: SnapchatIcon, external: true },
];

/** `detailed` shows the handle next to each icon (contact section); otherwise icons only (footer). */
export default function SocialLinks({ detailed = false }) {
  return (
    <ul className={`socials ${detailed ? "socials-detailed" : ""}`}>
      {items().map(({ label, detail, href, Icon, external }) => (
        <li key={label}>
          <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} aria-label={detailed ? undefined : `${label}: ${detail}${external ? " (opens in a new tab)" : ""}`}>
            <Icon width="22" height="22" />
            {detailed && (
              <span>
                <strong>{label}</strong>
                <small dir="ltr">{detail}</small>
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
