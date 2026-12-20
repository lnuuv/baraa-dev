import CinematicFilm from "@/components/cinematic/CinematicFilm";
import Experience from "@/components/experience/Experience";
import Scene04Services from "@/components/experience/scenes/Scene04Services";
import Scene05Process from "@/components/experience/scenes/Scene05Process";
import Scene06About from "@/components/experience/scenes/Scene06About";
import Scene07Contact from "@/components/experience/scenes/Scene07Contact";
import Footer from "@/components/ui/Footer";
import Header from "@/components/ui/Header";
import WhatsAppButton from "@/components/ui/WhatsAppButton";
import { copy, type Lang } from "@/content/copy";

/**
 * The whole page: a film through night-time Amman — the city, the studio, the corridor, the
 * developer and the projects — then the services, process, about and contact sections.
 * `lang` picks the language; English is primary. Everything is server-rendered content;
 * <Experience> and the film's stage add the motion and the 3D world.
 */
export default function Site({ lang }: { lang: Lang }) {
  const t = copy[lang];
  const ar = lang === "ar";
  return (
    <>
      <a href="#work" className="skip">
        {t.skip}
      </a>
      <Header t={t} />
      <main id="top" className="film">
        <CinematicFilm t={t} lang={lang} />
        <Scene04Services t={t} />
        <Scene05Process t={t} />
        <Scene06About t={t} />
        <Scene07Contact t={t} />
      </main>
      <Footer t={t} ar={ar} />
      <WhatsAppButton t={t.wa} />
      <Experience t={t} ar={ar} />
    </>
  );
}
