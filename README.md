# Albaraa Ammar — portfolio

**Lights On — a film in seven acts.** Amman at night, drawn in light: one WebGL particle world that
re-forms itself as you scroll (hillside → two project windows → a building lighting floor by floor →
an arched door opening → orbits → a lamp powered by the contact form), with the content in plain HTML on top.

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · GSAP 3 (ScrollTrigger, SplitText, ScrambleText) ·
Lenis · three.js with React Three Fiber and Drei.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
```

## Things to fill in
- `config/site.ts` — email, WhatsApp number, Instagram and Snapchat live here. Contact-form messages are delivered to that email through FormSubmit. **The first message ever sent makes FormSubmit email an activation link to that inbox: send a test message after deploying and click it (check spam), or later messages are not delivered.** Confirm the Arabic spelling of the name too.
- `content/projects.ts` — project copy. Add only confirmed facts. Add the AM Agency stack once known. `embeddable: false` marks a site that refuses to be shown inside other pages (Marj Al-Hamam sends `X-Frame-Options: DENY`); it gets its artwork and a link instead of a live preview. If that header is ever removed, set it to `true`.

## Languages
English is the primary site (`/`); Arabic lives at `/ar` (right-to-left) with a language link in the header. All text is in `content/copy.ts` (site) and `content/projects.ts` (projects). Edit both languages there; TypeScript fails the build if one language is missing a key.

## Project images
`public/projects/*.jpg` are the promotional artwork for the two projects (not screenshots), and are captioned that way. `npm run capture` (Node 22.18+, needs `npx playwright install chromium` once) can save real screenshots instead, but it overwrites these files.

## Structure
- `components/experience/Site.tsx` — the page: header, the seven scenes, footer, and the `Experience` layer.
- `components/experience/scenes/Scene01Hero.tsx … Scene07Contact.tsx` — one server component per act, all real HTML.
- `components/experience/SceneManager.tsx` — Lenis smooth scroll, builds every scene's GSAP timeline in page order (desktop and mobile separately via `gsap.matchMedia`) and tells the 3D world which act is on screen.
- `components/experience/Preloader.tsx`, `Hud.tsx`, `Cursor.tsx` — opening title, film HUD (scene, timecode, Amman time), custom cursor with magnetic buttons (fine pointers only).
- `components/three/` — the particle world (`ParticleWorld.tsx`, GLSL in `shaders.ts`) and its canvas. Formations are generated in `lib/three/formations.ts` from the city layout in `lib/three/city.ts`.
- `lib/animations/timelines.ts` — every scroll timeline, one function per scene.
- `lib/world.ts` — the small shared state the timelines write and the render loop reads.
- `components/ui/` — header, mobile menu, contact form, live preview / viewer, footer, icons.

## Motion, devices and fallbacks
- `prefers-reduced-motion: reduce`: no preloader, no smooth scroll, no pinning or scrubbing; the world is drawn once per change instead of every frame and all content is shown as is.
- Phones get a lighter world (6,500 particles instead of 15,000), no pinned scenes, no custom cursor and no HUD.
- No WebGL (or a lost context): the server-rendered SVG hillside (`components/ui/HillsideFlat.tsx`) stays, and the landmark signs become a simple row of links.
- No scroll-jacking: scrolling stays native (Lenis only smooths it), and pinned scenes only hold while you scroll through them.
