/**
 * The one place to edit contact details.
 *
 * !! REPLACE `email` BEFORE PUBLISHING !!
 * The address below is a deliberate placeholder (".invalid" can never receive mail).
 * While it is in place, the site shows a notice and keeps "Send by email" disabled.
 */
export const site = {
  name: "Albaraa Ammar",
  arabicName: "البراء عمّار", // confirm this spelling
  email: "replace-me@example.invalid",
  whatsapp: "", // international format, digits only, e.g. "9627XXXXXXXX". Empty = hidden.
  url: "", // the final public address, once there is one
};

export const emailIsPlaceholder = site.email.endsWith(".invalid");
