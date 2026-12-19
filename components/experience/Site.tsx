import Experience from "@/components/experience/Experience";
import Scene01Hero from "@/components/experience/scenes/Scene01Hero";
import Scene02Manifesto from "@/components/experience/scenes/Scene02Manifesto";
import Scene03Work from "@/components/experience/scenes/Scene03Work";
import Scene04Services from "@/components/experience/scenes/Scene04Services";
import Scene05Process from "@/components/experience/scenes/Scene05Process";
import Scene06About from "@/components/experience/scenes/Scene06About";
import Scene07Contact from "@/components/experience/scenes/Scene07Contact";
import Footer from "@/components/ui/Footer";
import Header from "@/components/ui/Header";
import WhatsAppButton from "@/components/ui/WhatsAppButton";
import { copy, type Lang } from "@/content/copy";

/**
 * The whole page as one film in seven acts. `lang` picks the language; English is primary.
 * Scenes are server-rendered content; <Experience> adds the WebGL world and the choreography.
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
        <Scene01Hero t={t} ar={ar} />
        <Scene02Manifesto t={t} />
        <Scene03Work t={t} lang={lang} />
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
