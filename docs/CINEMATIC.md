# The cinematic journey: how it is built

One scroll-driven walk that ends where it began: Amman at night → the studio → a long corridor with
three project windows → the developer, who turns to glass → one last room where everything else is
written on the wall → a door, a garden lane, and the first frame again.

The night view of Amman that opens the site is the fixed point of the design. Leave it as it is.

## 1. Principles

- **One world, one camera, one timeline.** A single R3F canvas sits in a CSS-sticky stage. One GSAP
  timeline, scrubbed by one ScrollTrigger, writes a few numbers into `lib/world.ts`; the render loop reads
  them. The camera is a pure function of `world.time`, so scrolling back plays everything in reverse
  and a jump to any position is always valid.
- **One scroll driver.** Lenis smooths native scrolling. Nothing else moves the page.
- **All text is HTML**, rendered on the server and typed in both languages. In the last room it is
  projected onto the 3D wall with a CSS matrix; while the camera rests, that matrix is the identity
  and the text is as sharp as on any page.
- **Two versions from one markup.** `cine` on `<html>` is the film. Without it (reduced motion, no
  WebGL 2, a lost graphics context, the "simple view" button, no JavaScript) the same markup is an
  ordinary page of stills. Nothing is only available in 3D.

## 2. The world, in metres

Y is up, the studio floor is y = 0, the city lies toward −z. Numbers live in `lib/cinematic/layout.ts`.

| Place | Extent |
| --- | --- |
| Studio | x −4.5…4.5, z −4…3.5, window onto the city in the −z wall, back door in the +z wall |
| Corridor | x 4.5…96, 6 m wide, 4.5 m high |
| Project windows | in the left wall at x = 26, 50 and 74, 6 m wide |
| Streets | one outside each window, 26 m to each side; only the one in view is drawn |
| Developer | x = 91.5, 1.8 m tall, facing the visitor |
| Glass wall | x = 96, the end of the corridor |
| Last room | x 96.4…118, z −8…8, 9 m high; the text is on its far wall, the exit in its right wall |
| Garden lane | behind the corridor, from the exit back to the studio door |

## 3. The camera

`lib/cinematic/shots.ts` lists the keyframes. Position follows a Catmull-Rom curve; direction and lens
follow monotone cubics, so nothing overshoots. Text gets its space from a lens shift, not by turning the
camera away.

| Labels | What happens |
| --- | --- |
| `CITY` `WINDOW_REVEAL` `ROOM_REVEAL` | Amman, then the studio around the visitor |
| `CORRIDOR_TURN` `CORRIDOR_ENTER` | the corridor, its lamps coming on one after the other |
| `CHARACTER_GLIMPSE` | a long lens finds a figure at the far end; only a shadow |
| `MARJ_*` `AGENCY_*` `YOURS_*` | five shots per window: turn, focus, detail, return, resume |
| `CHARACTER_REVEAL` `_PORTRAIT` `_SHATTER` | the light reaches him; he turns to glass and drifts apart |
| `GLASS_BREAK` `ROOM_ENTER` | the glass wall fractures and opens |
| `ROOM_READ` | the camera rests while the wall text travels up |
| `DOOR_TURN` `DOOR_PASS` | the door on the right |
| `LANE_*` `STUDIO_*` `HOME` | the walk back; `HOME` is the same frame as `CITY` |

The length of `ROOM_READ` is not a number in that file. It follows the measured height of the wall text
(`lib/cinematic/wall.ts`), so longer copy or a narrower screen makes the hold longer, never faster.

## 4. The code

| File | Job |
| --- | --- |
| `lib/cinematic/film.ts` | the master timeline, and where every `#link` lands |
| `lib/cinematic/quality.ts` | the three device tiers |
| `lib/cinematic/fail.ts` | the way out to the still version |
| `components/cinematic/CinematicFilm.tsx`, `WallText.tsx` | the HTML of the journey and of the last room |
| `components/cinematic/canvas/World.tsx` | builds the world in four stages |
| `components/cinematic/canvas/warm.ts` | draws every new mesh once, unseen, before it is needed |
| `components/cinematic/canvas/lights.ts`, `materials/arch.ts` | the lights and the shading |
| `components/cinematic/canvas/scenes/` | studio, corridor, developer, glass wall, room, lane, and the three streets |
| `components/experience/SceneManager.tsx` | scrolling, links, keyboard focus, closing the loop |
| `components/experience/ViewControls.tsx` | pause motion, simple view |

**Lighting.** Interiors use three's standard materials with an extra light list (40 slots, each tied to a
zone so light cannot leak through walls) and analytic corner shading. Do not branch on the loop index
inside that light loop: Direct3D unrolls it and compile time explodes.

**Loading.** Each stage is built hidden, compiled in the background, drawn once into a hidden pixel, then
shown. Without that last step the first look down the corridor and at the first street each froze the
picture for about 0.6 s on an Intel HD 620.

## 5. The figure

Albaraa is an original model, sculpted in code from a reference photo: `scripts/figure/head.mjs` and
`body.mjs` describe the shapes as distance fields, `sdf.mjs` turns them into a mesh, `fracture.mjs` cuts
that mesh into pieces of glass, and `scripts/bake-figure.mjs` writes the result with a five-bone skeleton
and an eight-second idle clip.

```bash
npm run bake:figure   # about half a minute; writes both files
```

| File | Triangles | Pieces | Size |
| --- | --- | --- | --- |
| `public/models/albaraa.glb` | 143,721 | 171 | 893 KB |
| `public/models/albaraa-lite.glb` (low tier) | 54,933 | 92 | 373 KB |

**It was not made in Blender.** Blender was not available when this was built. It is a stylised likeness
and not a scan, and a sculpt by a character artist would capture more of the face. The site is ready for one.

To replace it, export a GLB under the same two names:

- one skinned mesh, in metres, feet on the floor, facing +z, about 1.8 m tall;
- a bone called `head` (it turns toward the visitor);
- one looping animation clip;
- meshopt compression is supported, Draco is not.

Textures from the file are used as they are. A model without pre-cut pieces is split when it loads, so the
glass effect still works. `public/figure/albaraa.webp`, the portrait in the still version, is a frame of
the film: take a new one after changing the model.

## 6. What is procedural

The city, buildings, streets, furniture and materials are all generated in code or on the graphics card.
There are no downloaded models. The project artwork on the shop poster and the agency screens is the real
artwork in `public/projects`. Each scene is one module and can be exchanged for a GLB on its own.

## 7. Checking changes

`?debug` exposes `window.__film` (`labels`, `go(label, offset)`, `read(…)`, `world`), and
`?quality=high|balanced|low` pins a tier.

Last full pass, on the production build in Microsoft Edge, headless, on a laptop with Intel HD 620 graphics:

- type check, ESLint and `next build` pass;
- forward, backward and fast scrolling, every menu link, the exit door and the return to the first frame,
  in English and Arabic: no stalls, no wrong positions, no console errors;
- 1440×900, 1366×768, 1280×720, 820×1180, 390×844 and 375×812;
- keyboard: everything that takes focus is brought on screen;
- reduced motion, simple view, and WebGL switched off;
- the contact form refuses an empty message; no real message was sent;
- frame rate on the low tier: about 40 fps at 1366×768 and 60 fps at 390×844.

Not checked: a real phone, Safari, Firefox, a screen reader, and the high tier's speed on a strong
graphics card (here it was only checked for how it looks). On the test laptop with an empty shader cache
the opening title stays up for 9 to 16 seconds before the city appears.
