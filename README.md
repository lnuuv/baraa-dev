# Albaraa Ammar — portfolio

**A night walk through Amman.** The page is one continuous, scroll-driven 3D journey: the city at night →
a long corridor with three windows, one per project → Albaraa himself, who turns to glass and opens the way →
one room where the services, process, about, tools and contact details travel up the wall → a door that
leads back to the city. All the text is plain server-rendered HTML, and there is a still version for
reduced motion and browsers without WebGL 2. How it is built: `docs/CINEMATIC.md`.

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · GSAP 3 (ScrollTrigger, SplitText, ScrambleText) ·
Lenis · three.js with React Three Fiber and Drei.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
npm run bake:figure   # rebuilds public/models/albaraa*.glb after editing scripts/figure/
```

## Things to fill in
- `config/site.ts` — email, WhatsApp number, Instagram and Snapchat live here. Contact-form messages are delivered to that email through FormSubmit. **The first message ever sent makes FormSubmit email an activation link to that inbox: send a test message after deploying and click it (check spam), or later messages are not delivered.** Confirm the Arabic spelling of the name too.
- `content/projects.ts` — project copy. Add only confirmed facts. Add the AM Agency stack once known. `embeddable: false` marks a site that refuses to be shown inside other pages (Marj Al-Hamam sends `X-Frame-Options: DENY`); it gets its artwork and a link instead of a live preview. If that header is ever removed, set it to `true`.

## Languages
English is the primary site (`/`); Arabic lives at `/ar` (right-to-left) with a language link in the header. All text is in `content/copy.ts` (site) and `content/projects.ts` (projects). Edit both languages there; TypeScript fails the build if one language is missing a key.

## Project images
`public/projects/*.jpg` are the promotional artwork for the two projects (not screenshots), and are captioned that way. `npm run capture` (Node 22.18+, needs `npx playwright install chromium` once) can save real screenshots instead, but it overwrites these files.

## Structure
- `components/experience/Site.tsx`: the page. Header, the journey, and the layer on top of it.
- `components/cinematic/CinematicFilm.tsx`, `WallText.tsx`: the journey's text as real HTML; `WallText` is the last room.
- `components/cinematic/canvas/`: the 3D world. `World.tsx` (staged loading), `CameraRig.tsx`, `lights.ts`, `materials/`, `city/` (Amman), `scenes/` (everything else).
- `lib/cinematic/`: `shots.ts` (camera), `film.ts` (scroll timeline and link targets), `layout.ts` (dimensions), `quality.ts` (device tiers).
- `components/experience/SceneManager.tsx`: smooth scroll, links, keyboard focus, the loop back to the start.
- `components/experience/Preloader.tsx`, `Hud.tsx`, `ViewControls.tsx`, `Cursor.tsx`: opening title, progress readout, pause and simple view, cursor.
- `lib/world.ts`: the small shared state the timeline writes and the render loop reads.
- `components/ui/`: header, mobile menu, contact form, project viewer, icons.
- `scripts/figure/`, `scripts/bake-figure.mjs`: the 3D figure.

## Motion, devices and fallbacks
- The film runs when the browser has WebGL 2 and motion is allowed (the `cine` class on `<html>`, set before first paint).
- Quality is picked per device (`lib/cinematic/quality.ts`) and the resolution steps down if frames drop. `?quality=high|balanced|low` pins a tier for testing.
- Two buttons next to WhatsApp (in the menu on phones) pause ambient motion and switch to the simple view.
- `prefers-reduced-motion: reduce`, no WebGL, a lost GPU context or no JavaScript: the same markup becomes a page of stills. Nothing is hidden.
- Scrolling stays native (Lenis only smooths it). "Skip the film" and the header links jump straight to any part.
- `?debug` exposes `window.__film` (labels, `go(label, offset)`) for stepping the film in a browser.
