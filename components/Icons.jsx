// Small inline icons, so there are no extra dependencies or requests.
const base = { viewBox: "0 0 24 24", "aria-hidden": true, focusable: false };

export const WhatsAppIcon = (props) => (
  <svg {...base} {...props}>
    <path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M9 8.5c.3 2.5 2.7 4.9 5.2 5.4l1.2-1.1-1.7-1-.8.6a4.3 4.3 0 0 1-1.9-1.9l.6-.8-1-1.7z" fill="currentColor" />
  </svg>
);

export const InstagramIcon = (props) => (
  <svg {...base} {...props} fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const SnapchatIcon = (props) => (
  <svg {...base} {...props} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
    <path d="M12 3.5c-2.8 0-4.3 2-4.3 4.4v2c-.6.2-1.4.3-2.2.3.2.5.9.9 1.6 1.1-.3.9-1 1.5-2.3 1.9.4.6 1.2.8 2.1.9.2.4.1.8.7 1 .9.3 1.8-.2 2.5.3.9.6 1.2 1.6 2.9 1.6s2-1 2.9-1.6c.7-.5 1.6 0 2.5-.3.6-.2.5-.6.7-1 .9-.1 1.7-.3 2.1-.9-1.3-.4-2-1-2.3-1.9.7-.2 1.4-.6 1.6-1.1-.8 0-1.6-.1-2.2-.3v-2c0-2.4-1.5-4.4-4.3-4.4z" />
  </svg>
);

export const MailIcon = (props) => (
  <svg {...base} {...props} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m4 7 8 6 8-6" />
  </svg>
);
