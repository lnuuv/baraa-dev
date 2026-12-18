import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/reem-kufi";
import "@fontsource-variable/noto-sans-arabic";
import "../globals.css";
import { copy } from "@/content/copy";

const t = copy.en;
export const metadata = { title: t.meta.title, description: t.meta.description };
export const viewport = { themeColor: "#1b1b45" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" dir="ltr" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
