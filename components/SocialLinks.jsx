import { site, whatsappLink } from "@/config/site";
import { InstagramIcon, MailIcon, SnapchatIcon, WhatsAppIcon } from "./Icons";

// Each logo sits on its brand colour, the way the apps show them.
const items = (t) => [
  { label: t.email, detail: site.email, href: `mailto:${site.email}`, Icon: MailIcon, bg: "#ffffff", fg: "#ea4335" },
  { label: t.whatsapp, detail: site.whatsappDisplay, href: whatsappLink(), Icon: WhatsAppIcon, bg: "#25d366", fg: "#ffffff", external: true },
  {
    label: t.instagram,
    detail: "@_lnuuv",
    href: site.instagram,
    Icon: InstagramIcon,
    bg: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)",
    fg: "#ffffff",
    external: true,
  },
  {
    label: t.snapchat,
    detail: "@l_nuuv",
    href: site.snapchat,
    Icon: SnapchatIcon,
    bg: "#fffc00",
    fg: "#ffffff",
    iconProps: { stroke: "#000", strokeWidth: 0.9, strokeLinejoin: "round" },
    external: true,
  },
];

/** `detailed` adds the handle beside each logo (contact section); otherwise logos only (footer). */
export default function SocialLinks({ t, detailed = false }) {
  return (
    <ul className={`socials ${detailed ? "socials-detailed" : ""}`}>
      {items(t).map(({ label, detail, href, Icon, bg, fg, iconProps, external }) => (
        <li key={href}>
          <a
            href={href}
            {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
            aria-label={detailed ? undefined : `${label}: ${detail}${external ? ` ${t.newTab}` : ""}`}
          >
            <span className="badge" style={{ background: bg, color: fg }}>
              <Icon width="22" height="22" {...iconProps} />
            </span>
            {detailed && (
              <span className="s-text">
                <strong>{label}</strong>
                <small><bdi dir="ltr">{detail}</bdi></small>
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
