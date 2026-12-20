/**
 * The one place to edit contact details. Everything on the site reads from here.
 */
export const site = {
  name: "Albaraa Ammar",
  arabicName: "البراء عمّار", // confirm this spelling
  email: "bammar092@gmail.com", // contact-form messages are delivered here
  whatsapp: "962797344814", // international format, digits only (0797344814 → +962 79 734 4814)
  whatsappDisplay: "+962 79 734 4814",
  instagram: "https://www.instagram.com/_lnuuv/",
  snapchat: "https://www.snapchat.com/@l_nuuv",
  url: "https://dev-baraa.vercel.app", // public address (Vercel production domain)
  city: { timeZone: "Asia/Amman", coords: "31.95° N · 35.91° E" },
} as const;

export const whatsappLink = (text = "") =>
  `https://wa.me/${site.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
