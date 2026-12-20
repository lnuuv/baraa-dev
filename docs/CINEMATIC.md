# The cinematic journey — audit, architecture and scene documentation

One continuous, scroll-controlled film through a night-time world inspired by Amman:
city → window reveal → studio → concrete corridor → the developer → three project windows →
"Build your business" → the corridor opens into a brighter hall → the practical sections.

---

## 1. Audit of the project as found (Phase A)

| Area | Found |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript 6 (strict), Tailwind CSS 4 (only `@theme` tokens; styling is hand-written CSS in `app/globals.css`) |
| 3D / motion | three 0.187, @react-three/fiber 9, drei 10, GSAP 3.15 (ScrollTrigger, SplitText, CustomEase, ScrambleText), @gsap/react, Lenis 1.3 |
| Routes | `/` (English, `app/(en)`), `/ar` (Arabic, RTL, `app/ar`), `opengraph-image`, `robots`, `sitemap` |
| Content | All copy in `content/copy.ts` (EN + AR, typed so a missing key fails the build); projects in `content/projects.ts`; contact details in `config/site.ts` |
| Projects | Al-Ban Marj Al-Hamam — `https://marj-alhamam.vercel.app/` (sends `X-Frame-Options: DENY`); AM Agency — `https://agency-web-ljsh.onrender.com` (embeddable). Artwork in `public/projects/*.jpg` (promotional art, not screenshots) |
| Previous concept | "Lights On": a 15k-particle light world (`components/three/ParticleWorld.tsx`, `lib/three/formations.ts`) re-forming per section, a hillside hero with projected landmark signs, HUD, preloader, custom cursor ring |
| Working features kept | EN/AR + RTL, header + mobile menu, contact form (FormSubmit) with validation, success / failure / copy fallback, WhatsApp float + links, socials, Amman clock, project "Expand" live viewer dialog, services floors, process track, about marquee, footer, SEO/OG/sitemap/robots, security headers, reduced-motion handling, no-WebGL fallback, `?quality=high` |
| Deployment | Vercel (`site.url = https://dev-baraa.vercel.app`, `.vercel` ignored). No env files in the repo |
| Checks | `npm run build`, `npm run lint` (ESLint 9 + next core-web-vitals). No unit or browser test suite exists |
| Limitations | No Blender / GLB assets, no photographs of a person, no audio. WebGL2 is required by three r163+ |

## 2. Decisions

1. **Keep the app, replace the particle world.** Routes, copy system, languages, sections, form and
   viewer stay. The particle world, the hillside hero and its signs are retired: the brief's world
   (city, room, corridor, figure, project worlds) replaces their job. `HillsideFlat` (the SVG hillside)
   is reused as the designed no-WebGL / reduced-motion illustration.
2. **One world, one camera, one timeline.** A single R3F `<Canvas>` inside a CSS-`sticky` stage
   (the viewport stays fixed; the virtual camera moves). A master GSAP timeline, scrubbed by
   ScrollTrigger across a tall container, drives camera, lights and DOM overlays together, so
   scrolling up reverses everything.
3. **Sticky, not a ScrollTrigger pin**, for the film: no pin-spacer, so the document length is fixed
   and in-film anchors (`#work`, `#am-agency`, …) resolve to exact scroll positions computed from the
   timeline labels.
4. **Camera = keyframes + splines.** Position on a centripetal Catmull-Rom curve; yaw, pitch and lens on
   monotone cubic curves (no overshoot, no roll — the camera up vector is always +Y). Composition is
   shifted with a lens shift (`setViewOffset`), not by rotating the camera, exactly like an
   architectural shift lens.
5. **Real-time arch-viz lighting without a light per fragment budget explosion.** Interior materials are
   `MeshStandardMaterial`/`MeshPhysicalMaterial` patched with a world-space "architectural light"
   array (32 spot/point lights, range-culled per fragment, zone-masked so light never leaks through
   walls) evaluated with three's own physical BRDF, plus analytic corner ambient occlusion from the
   room volumes. One native spot light casts the only real-time shadow (the figure).
6. **Procedural, replaceable assets.** No Blender assets exist, so materials are generated on the GPU
   at load (tileable concrete, polished screed, limestone, plywood, paving, steel), and geometry is
   procedural. Every scene module is one file and can be swapped for a GLB later (see §6).
7. **Text stays in the DOM** (readable, translatable, accessible). Only the name is rendered in the
   world, as halo-lit channel letters on the end wall, because the figure must stand in front of it.
8. **Three experiences, one markup**: `cine` (WebGL2 + motion) — the film; `flow` (no WebGL2, reduced
   motion, or failure) — the same content as an editorial page with a designed illustration and the
   project artwork. A boot script picks the mode before first paint.

## 3. Coordinate system

Metres, Y up, right-handed. The studio floor is `y = 0`; the city valley lies ~75 m below, toward −Z.
Yaw is measured from −Z, positive to the left (yaw 0 looks at the city, −90° looks down the corridor).

| Element | Extent |
| --- | --- |
| Studio (viewing room) | x −4.5…4.5, y 0…3.6, z −4…3.5. City window in wall z = −4: x −3.3…3.3, y 0.4…3.15, glass z = −4.2 |
| Corridor | x 4.5…60, y 0…4.5, z −3…3. Left wall (z = −3): glass bays to the city between piers every 6 m. Right wall (z = 3): display openings |
| Display openings (right wall) | centres x = 18, 32, 46; 5.4 m wide, 3.7 m high |
| Project courtyards | behind z = 3.4 … 27, x = centre ± 6.8, open to the sky |
| End wall | x = 60, two sliding panels carrying ALBARAA / AMMAR |
| The developer | standing at x = 56.5, z = 0, facing −X |
| Bright hall (atrium) | x 60.3…86, z −10…10, y 0…12 |
| City | terrain z < −30, buildings to z ≈ −1800, far lights to −4000; landmarks: A (Marj Al-Hamam) ≈ (−150, −330), B (AM Agency) ≈ (175, −420), C (New business) ≈ (30, −230), Sixth Circle towers ≈ (420, −1350) |

## 4. Camera and scroll timeline

Labels in order (each is a camera keyframe; "hold" = the camera rests while text is read):

| Label | Camera | Purpose |
| --- | --- | --- |
| CITY | at the glass, looking over Amman (hold) | first discovery; three buildings marked |
| WINDOW_REVEAL | dollies back 2.3 m | frame, mullions, glass reflections appear |
| ROOM_REVEAL | back to the studio's rear | the room around the visitor; manifesto line |
| CORRIDOR_TURN | turns 90° right toward the opening | the corridor; its lights switch on one by one |
| CORRIDOR_ENTER | steps into the corridor | long perspective, vanishing point, the figure |
| CHARACTER_REVEAL | long lens (≈7°) on the figure | the name sign lights up behind him |
| CHARACTER_SPOTLIGHT | hold | pointer / touch torch reveal |
| AL_BAN_APPROACH | lens opens, turns to window 1 (hold) | project text |
| AL_BAN_EXPLORATION | enters the courtyard, short lateral arc | the dairy pavilion |
| AL_BAN_RETURN | back to the corridor axis | |
| AGENCY_APPROACH / _EXPLORATION / _RETURN | same pattern, window 2 | the agency studio |
| NEW_BUSINESS_REVEAL | turns to window 3, stays in the corridor (hold) | construction site, "Build your business" |
| CORRIDOR_EXIT | passes the figure, doors slide open | light floods in |
| CINEMATIC_END | inside the bright hall, exposure up, fade | hand-off to Services |

Durations live next to the keyframes in `lib/cinematic/shots.ts` and are in timeline units; the
container height is `units × vh-per-unit` (shorter on phones). They were tuned by stepping through
every label in the browser (see §8).

## 5. Phases

A audit → B this document → C world shell (materials, lights, sky, city, room, corridor) → D camera
rig + master timeline + overlays + anchors → E figure + name wall + torch → F project worlds +
construction + hall → G sections restyle → H responsive, flow mode, accessibility → I build, lint,
browser pass at every label and breakpoint, performance tiers.

## 6. Assets

| Asset | Status | Replace with |
| --- | --- | --- |
| Amman city (terrain, ~8k instanced buildings, roof tanks, roads, street lights, traffic, far lights) | procedural | optional GLB skyline for the near field |
| Landmarks A / B / C, Sixth Circle twin towers, tower crane | procedural, simplified | Blender models |
| Studio, window, corridor, doors, display openings, hall | procedural, real dimensions | baked-lightmap GLB |
| Materials (concrete, screed, limestone, plywood, paving, steel, fabric) | generated on the GPU at load | photo-scanned KTX2 textures |
| The developer (hooded figure) | procedural sculpt (signed-distance body polygonised with marching cubes) | a Blender / scanned faceless figure GLB |
| Dairy pavilion, agency studio, construction site | procedural, distinct identities | Blender scenes |
| Project artwork inside the worlds | real files from `public/projects` | real screenshots via `npm run capture` |
| Audio | not implemented (optional in the brief, never autoplays) | — |

## 7. Risks and constraints

- GPU cost: one pass for the world, plus bloom on the high tier only. Lights are range-culled; city
  windows are procedural in the fragment shader (no textures) and filtered at distance.
- Phones: a light tier (fewer buildings, no bloom, no shadows, DPR 1, shorter scroll) and a runtime
  performance monitor that steps quality down.
- Shader compile hitches: programs are shared (`customProgramCacheKey`) and compiled behind the
  opening title.
- Procedural assets cannot equal offline Blender renders; §6 lists what to replace first.
- Sticky + smooth scroll on iOS: native scrolling is kept (Lenis smooths, never hijacks),
  `ignoreMobileResize` avoids address-bar refreshes.

## 8. Verification

Done in this pass:

- `npx tsc --noEmit`, `npm run lint` and `npm run build` pass.
- Browser (Chromium, in-app pane): stepped to every label with `?debug` at 1440×900, tablet 768×1024
  and phone 375×812, English and Arabic (`/ar`). Checked: pins follow the buildings, window → room
  reveal, corridor, developer in front of the name, pointer torch (mouse), both project worlds with
  their panels, construction site (camera stays outside), doors opening into the hall, hand-off to
  Services.
- Header "Work" lands on the first project's hold; "Skip the film" lands on Services with focus moved;
  focusing a link inside a hidden project panel brings the film to that project; jumping back to the
  start re-plays the film in reverse. No console errors.
- The failure path (WebGL lost → `film:fail`) turns the film into the stills page with no canvas and
  no horizontal overflow.

Not yet checked: 1920×1080 and 360×740, a real phone (iOS Safari address bar, real touch), the OS
reduced-motion switch itself (the stills layout it produces was checked through the failure path),
frame rate on low-end hardware, and a screen reader pass.
