// Only confirmed facts belong here. No metrics, outcomes or quotes without evidence.
// Language-neutral data lives on the project; every sentence lives under `text.en` / `text.ar`.
import type { Lang } from "./copy";

export interface ProjectText {
  name: string;
  kind: string;
  summary: string;
  role: string;
  highlights: string[];
  context: string;
  alt: string;
}

export interface Project {
  id: string;
  url: string;
  /** Light colour of the project's window in the 3D world: warm amber or cool blue. */
  tone: "warm" | "cool";
  /** False when the site forbids being shown inside other pages (X-Frame-Options / frame-ancestors). */
  embeddable: boolean;
  image: { src: string; width: number; height: number };
  stack: string[];
  text: Record<Lang, ProjectText>;
}

export const projects: Project[] = [
  {
    id: "marj-al-hamam",
    url: "https://marj-alhamam.vercel.app/",
    tone: "warm",
    embeddable: false, // sends X-Frame-Options: DENY, so no live preview, only the link
    image: { src: "/projects/marj-al-hamam.jpg", width: 1254, height: 1254 },
    stack: ["Next.js", "Three.js", "JavaScript", "HTML", "CSS", "Supabase", "Vercel"],
    text: {
      en: {
        name: "Al-Ban Marj Al-Hamam",
        kind: "Client project · dairy and food shop",
        summary:
          "An online shop for a business that sells dairy, cheese, olives and pantry staples. It opens in Arabic, offers an English switch, and takes orders that are paid in cash on delivery.",
        role: "Everything: UI/UX design, frontend, backend and database.",
        highlights: [
          "A 3D model near the start of the site",
          "Products sorted into categories, with a cart",
          "Customer accounts and order tracking",
          "Arabic-first, right-to-left layout",
        ],
        context: "The timeline was short and some of the technology was new to me. I learned it while building the real thing.",
        alt: "Promotional artwork for the Al-Ban Marj Al-Hamam website: a milk bottle wrapped in a swirl of milk on a deep green background.",
      },
      ar: {
        name: "ألبان مرج الحمام",
        kind: "مشروع لعميل · متجر ألبان وأغذية",
        summary:
          "متجر إلكتروني لنشاط تجاري يبيع الألبان والأجبان والزيتون والمواد الغذائية. يفتح الموقع بالعربية مع إمكانية التحويل إلى الإنجليزية، وتُدفع الطلبات نقداً عند الاستلام.",
        role: "كل شيء: تصميم تجربة المستخدم والواجهة، والواجهة الأمامية، والخلفية، وقاعدة البيانات.",
        highlights: [
          "مجسّم ثلاثي الأبعاد في بداية الموقع",
          "منتجات مرتبة في فئات مع سلة مشتريات",
          "حسابات للعملاء وتتبّع للطلبات",
          "تصميم عربي أولاً بتخطيط من اليمين إلى اليسار",
        ],
        context: "كانت المدة قصيرة وبعض التقنيات جديدة عليّ، فتعلّمتها أثناء بناء مشروع حقيقي.",
        alt: "صورة إعلانية لموقع ألبان مرج الحمام: زجاجة حليب يلتف حولها تموّج من الحليب على خلفية خضراء داكنة.",
      },
    },
  },
  {
    id: "am-agency",
    url: "https://agency-web-ljsh.onrender.com",
    tone: "cool",
    embeddable: true,
    image: { src: "/projects/am-agency.jpg", width: 1254, height: 1254 },
    stack: [],
    text: {
      en: {
        name: "AM Agency",
        kind: "Client project · startup agency",
        summary:
          "A promotional website for a new media marketing and content agency, built to introduce its services to the people who might hire it.",
        role: "UI design and frontend development.",
        highlights: [
          "Designed and built from the interface up",
          "Focused on presenting the agency's services",
          "Frontend only, with no backend",
        ],
        context: "",
        alt: "Promotional artwork for the AM Agency website: a laptop showing the site on a dark purple and magenta background.",
      },
      ar: {
        name: "AM Agency",
        kind: "مشروع لعميل · وكالة ناشئة",
        summary: "موقع ترويجي لوكالة ناشئة في التسويق الإعلامي وصناعة المحتوى، يعرّف بخدماتها لمن قد يتعاقد معها.",
        role: "تصميم الواجهة وتطوير الواجهة الأمامية.",
        highlights: [
          "صُمّم وبُني من الواجهة حتى الكود",
          "يركّز على عرض خدمات الوكالة",
          "واجهة أمامية فقط بدون خلفية",
        ],
        context: "",
        alt: "صورة إعلانية لموقع AM Agency: حاسوب محمول يعرض الموقع على خلفية بنفسجية داكنة.",
      },
    },
  },
];
