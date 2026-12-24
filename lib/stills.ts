/**
 * Frames of the film, for the simple page and the first screen (scripts/film/stills.mjs shoots them).
 * They are imported, not named by path: a new picture then gets a new address, and no cache keeps showing the old one.
 */
import agency from "@/public/stills/agency.webp";
import city from "@/public/stills/city.webp";
import corridor from "@/public/stills/corridor.webp";
import developer from "@/public/stills/developer.webp";
import developerAr from "@/public/stills/developer-ar.webp";
import door from "@/public/stills/door.webp";
import marj from "@/public/stills/marj.webp";
import portrait from "@/public/stills/portrait.webp";
import studio from "@/public/stills/studio.webp";
import yours from "@/public/stills/yours.webp";
import yoursAr from "@/public/stills/yours-ar.webp";

export const stills = {
  agency,
  city,
  corridor,
  developer,
  "developer-ar": developerAr,
  door,
  marj,
  portrait,
  studio,
  yours,
  "yours-ar": yoursAr,
};
