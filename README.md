# Albaraa Ammar — portfolio

Next.js 16 · React 19 · React Three Fiber · GSAP · Tailwind CSS 4.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
```

## Things to fill in
- `config/site.js` — **replace the placeholder email** (and optionally add `whatsapp`). Until then, "Send by email" stays disabled and a notice shows. Confirm the Arabic spelling of the name there too.
- `public/projects/marj-al-hamam.jpg` and `am-agency.jpg` — run `npm run capture` on a machine with internet (needs `npx playwright install chromium` once). Until those files exist, honest text title cards are shown instead.
- `content/projects.js` — project copy. Add only confirmed facts. Add the AM Agency stack once known.

## Structure
- `components/HillsideFlat.jsx` — server-rendered SVG hillside (no-JS / no-WebGL fallback and first paint).
- `components/HillsideScene.jsx` — the 3D hillside (instanced houses, lit landmarks). Loaded lazily, paused off-screen, still under reduced motion.
- `components/Hillside.jsx` — chooses 3D or flat, handles failure, "Switch to flat view" toggle.
- `components/Motion.jsx` — all GSAP; disabled under `prefers-reduced-motion`.
