// Official brand logos from the open-source Simple Icons set (CC0), not hand-drawn.
// https://simpleicons.org
import { siGmail, siInstagram, siSnapchat, siWhatsapp } from "simple-icons";

const Glyph = ({ icon, ...props }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" {...props}>
    <path d={icon.path} />
  </svg>
);

export const WhatsAppIcon = (props) => <Glyph icon={siWhatsapp} {...props} />;
export const InstagramIcon = (props) => <Glyph icon={siInstagram} {...props} />;
export const SnapchatIcon = (props) => <Glyph icon={siSnapchat} {...props} />;
export const MailIcon = (props) => <Glyph icon={siGmail} {...props} />;
