# Albaraa Ammar — portfolio

**A night walk through Amman.** The page opens as one continuous, scroll-driven 3D film: the city at
night with the three highlighted buildings → the camera pulls back through a studio window → down a
concrete corridor → the developer standing in front of his name, lit by a torch that follows the
pointer → into the two project worlds behind the display windows → past the construction site of the
next project → out into a bright hall. Then the services, process, about and contact sections.
All the content is plain server-rendered HTML; the 3D world sits behind it. Architecture, camera labels,
placeholders and known limits: `docs/CINEMATIC.md`.

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · GSAP 3 (ScrollTrigger, SplitText, ScrambleText) ·
Lenis · three.js with React Three Fiber and Drei.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
npm run bake:figure   # re-bakes public/models/figure.bin (the developer) after editing scripts/bake-figure.mjs
```

## Things to fill in
- `config/site.ts` — email, WhatsApp number, Instagram and Snapchat live here. Contact-form messages are delivered to that email through FormSubmit. **The first message ever sent makes FormSubmit email an activation link to that inbox: send a test message after deploying and click it (check spam), or later messages are not delivered.** Confirm the Arabic spelling of the name too.
- `content/projects.ts` — project copy. Add only confirmed facts. Add the AM Agency stack once known. `embeddable: false` marks a site that refuses to be shown inside other pages (Marj Al-Hamam sends `X-Frame-Options: DENY`); it gets its artwork and a link instead of a live preview. If that header is ever removed, set it to `true`.

## Languages
English is the primary site (`/`); Arabic lives at `/ar` (right-to-left) with a language link in the header. All text is in `content/copy.ts` (site) and `content/projects.ts` (projects). Edit both languages there; TypeScript fails the build if one language is missing a key.

## Project images
`public/projects/*.jpg` are the promotional artwork for the two projects (not screenshots), and are captioned that way. `npm run capture` (Node 22.18+, needs `npx playwright install chromium` once) can save real screenshots instead, but it overwrites these files.

## Structure
- `components/experience/Site.tsx` — the page: header, the film, the four sections, footer, and the `Experience` layer.
- `components/cinematic/CinematicFilm.tsx` — the film's markup: every beat (city, studio, developer, the two projects, the next project) as real HTML, over the 3D stage.
- `components/cinematic/canvas/` — the 3D world: `World.tsx` (staged loading), `CameraRig.tsx`, `Post.tsx` (bloom, high tier only), `lights.ts`, `materials/` (architectural shading, GPU-baked textures, signs), `city/` (Amman), `scenes/` (studio, corridor, developer, hall, project worlds).
- `lib/cinematic/` — `shots.ts` (camera keyframes and labels), `camera.ts` (the camera path), `film.ts` (the master scroll timeline and anchors), `layout.ts` (real-world dimensions), `quality.ts` (device tiers).
- `components/experience/scenes/Scene04Services.tsx … Scene07Contact.tsx` — the sections after the film.
- `components/experience/SceneManager.tsx` — Lenis smooth scroll, the film timeline and every section's timeline (built in page order), anchor links into the film, keyboard focus.
- `components/experience/Preloader.tsx`, `Hud.tsx`, `Cursor.tsx` — opening title, film HUD (scene, timecode, Amman time), custom cursor with magnetic buttons (fine pointers only).
- `lib/animations/timelines.ts` — the sections' scroll timelines and the opening title.
- `lib/world.ts` — the small shared state the timeline writes and the render loop reads.
- `components/ui/` — header, mobile menu, contact form, project viewer, still city drawing, footer, icons.

## Motion, devices and fallbacks
- The film runs when the browser has WebGL 2 and motion is allowed (the `cine` class on `<html>`, set before first paint).
- Quality is picked per device (`lib/cinematic/quality.ts`: resolution cap, bloom, shadows, city density, texture size) and steps down at runtime if frames drop. `?quality=high|balanced|low` pins a tier for testing.
- Phones and portrait screens get a shorter film, a wider lens and the captions as sheets at the bottom; touch moves the developer's light with a tap.
- `prefers-reduced-motion: reduce`, no WebGL, a lost GPU context or no JavaScript: the same markup becomes a designed page of stills (city drawing, the developer in front of his name, project artwork with the same details). Nothing is hidden.
- No scroll-jacking: scrolling stays native (Lenis only smooths it). "Skip the film" and the header links jump straight to any part.
- `?debug` exposes `window.__film` (labels, `go(label, offset)`) for stepping the film in a browser.
