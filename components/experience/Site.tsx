import CinematicFilm from "@/components/cinematic/CinematicFilm";
import EntryChoice from "@/components/experience/EntryChoice";
import Experience from "@/components/experience/Experience";
import Header from "@/components/ui/Header";
import WhatsAppButton from "@/components/ui/WhatsAppButton";
import { copy, type Lang } from "@/content/copy";

/**
 * The whole page is one film through night-time Amman: the city, the studio, the corridor with the
 * projects outside its windows, the developer, and the room whose wall carries everything else.
 * `lang` picks the language; English is primary. Everything is server-rendered content;
 * <Experience> and the film's stage add the motion and the 3D world.
 */
export default function Site({ lang }: { lang: Lang }) {
  const t = copy[lang];
  const ar = lang === "ar";
  return (
    <>
      <EntryChoice t={t} />
      <a href="#work" className="skip">
        {t.skip}
      </a>
      <Header t={t} />
      <main id="top" className="film">
        <CinematicFilm t={t} lang={lang} />
      </main>
      <WhatsAppButton t={t.wa} />
      <Experience t={t} ar={ar} />
    </>
  );
}
