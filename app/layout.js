import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/reem-kufi";
import "./globals.css";

export const metadata = {
  title: "Albaraa Ammar — Vibe coder in Jordan",
  description: "Freelance websites and web experiences for businesses, organizations and individuals, from design to database.",
};
export const viewport = { themeColor: "#1b1b45" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
