# Albaraa Ammar — portfolio

**A night walk through Amman.** The first screen asks how to see the site: in 3D or as a simple page.

The 3D version is one continuous, scroll-driven journey: the city at night → a long corridor lit by torches,
with three windows, one per project → Albaraa himself, who runs away like sand → the wall with his name, which
falls → one room where the services, process, about, tools and contact details travel up the wall → a door
that leads back to the first room and the city. The simple page has the same words with pictures from that
walk. All the text is plain server-rendered HTML. How it is built: `docs/CINEMATIC.md`.

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · GSAP 3 (ScrollTrigger, SplitText, ScrambleText) ·
Lenis · three.js with React Three Fiber and Drei.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
npm run stills        # new pictures for the simple page, with the site running
npm run bake:figure   # rebuilds the 3D figure; needs Blender, see the script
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
- `components/experience/EntryChoice.tsx`, `lib/view.ts`: the first screen (3D or 2D) and how the answer is remembered.
- `components/experience/Preloader.tsx`, `Hud.tsx`, `ViewControls.tsx`, `Cursor.tsx`: opening title, progress readout, pause and switching versions, cursor.
- `lib/sound/`, `components/experience/Sound.tsx`, `assets/sounds/`: the sound of the film, its switch and its files (with their sources).
- `lib/world.ts`: the small shared state the timeline writes and the render loop reads.
- `components/ui/`: header, mobile menu, contact form, project viewer, icons.
- `scripts/figure/`, `scripts/bake-figure.mjs`: the 3D figure. `scripts/film/`: the falling wall and the pictures of the simple page.

## Motion, devices and fallbacks
- The site asks 3D or 2D once per visit. Links to a part of the page skip the question, and `?view=film|simple` answers it.
- The film needs WebGL 2 and motion allowed (the `cine` class on `<html>`).
- Quality is picked per device (`lib/cinematic/quality.ts`) and the resolution steps down if frames drop. `?quality=high|balanced|low` pins a tier for testing.
- Three buttons next to WhatsApp (in the menu on phones) mute the sound, pause ambient motion and switch to the simple view.
- The film has sound, which starts with the click on the 3D version (browsers allow none before a click). Mute is remembered on the device. The simple page is silent and loads no sound.
- `prefers-reduced-motion: reduce`, no WebGL, a lost GPU context or no JavaScript: the visitor gets the simple page without being asked. Nothing is hidden.
- Scrolling stays native (Lenis only smooths it). "Skip the film" and the header links jump straight to any part.
- `?debug` exposes `window.__film` (labels, `go(label, offset)`) for stepping the film in a browser.
