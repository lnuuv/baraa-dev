// Official brand logos from the open-source Simple Icons set (CC0), not hand-drawn.
// https://simpleicons.org
import type { SVGProps } from "react";
import { siGmail, siInstagram, siSnapchat, siWhatsapp } from "simple-icons";

type IconProps = SVGProps<SVGSVGElement>;

const Glyph = ({ icon, ...props }: IconProps & { icon: { path: string } }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" {...props}>
    <path d={icon.path} />
  </svg>
);

export const WhatsAppIcon = (props: IconProps) => <Glyph icon={siWhatsapp} {...props} />;
export const InstagramIcon = (props: IconProps) => <Glyph icon={siInstagram} {...props} />;
export const SnapchatIcon = (props: IconProps) => <Glyph icon={siSnapchat} {...props} />;
export const MailIcon = (props: IconProps) => <Glyph icon={siGmail} {...props} />;
