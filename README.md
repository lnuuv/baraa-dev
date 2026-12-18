# Albaraa Ammar — portfolio

Next.js 16 · React 19 · React Three Fiber · GSAP · Tailwind CSS 4.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
```

## Things to fill in
- `config/site.js` — email, WhatsApp number, Instagram and Snapchat live here. Contact-form messages are delivered to that email through FormSubmit. **The first message ever sent makes FormSubmit email an activation link to that inbox: send a test message after deploying and click it (check spam), or later messages are not delivered.** Confirm the Arabic spelling of the name too.
- `public/projects/marj-al-hamam.jpg` and `am-agency.jpg` — run `npm run capture` on a machine with internet (needs `npx playwright install chromium` once). Until those files exist, honest text title cards are shown instead.
- `content/projects.js` — project copy. Add only confirmed facts. Add the AM Agency stack once known.

## Languages
English is the primary site (`/`); Arabic lives at `/ar` (right-to-left) with a language link in the header. All text is in `content/copy.js` (site) and `content/projects.js` (projects). Edit both languages there.

## Project images
`public/projects/*.jpg` are the promotional artwork for the two projects (not screenshots), and are captioned that way. `npm run capture` can still save real screenshots, but it overwrites these files.

## Structure
- `components/HillsideFlat.jsx` — server-rendered SVG hillside (no-JS / no-WebGL fallback and first paint).
- `components/HillsideScene.jsx` — the 3D hillside (instanced houses, lit landmarks). Loaded lazily, paused off-screen, still under reduced motion.
- `components/Hillside.jsx` — chooses 3D or flat, handles failure, "Switch to flat view" toggle.
- `components/Motion.jsx` — all GSAP; disabled under `prefers-reduced-motion`.
