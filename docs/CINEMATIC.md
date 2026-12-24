# The cinematic journey: how it is built

One scroll-driven walk that ends where it began: Amman at night → the studio → a long, dark corridor with
a few torches and three project windows → the developer, who runs away like sand → the wall with his name,
which cracks and bursts open in the middle → its stones, held in the air, with one service on each → one
last room where everything else is written on the wall → a door that opens straight into the studio → the
same window and the first frame again.

The night view of Amman that opens the site is the fixed point of the design. Leave it as it is.

## 1. Principles

- **One world, one camera, one timeline.** A single R3F canvas sits in a CSS-sticky stage. One GSAP
  timeline, scrubbed by one ScrollTrigger, writes a few numbers into `lib/world.ts`; the render loop reads
  them. The camera is a pure function of `world.time`, so scrolling back plays everything in reverse
  and a jump to any position is always valid.
- **One scroll driver.** Lenis smooths native scrolling. Nothing else moves the page.
- **All text is HTML**, rendered on the server and typed in both languages. On the stones and in the last
  room it is projected onto the 3D surface with a CSS matrix. In the room, while the camera rests, that
  matrix is the identity and the text is as sharp as on any page.
- **During a zoom the camera stands still.** It walks, stops, turns on the spot, and then only the lens
  moves in and out. Shots that share a position are such a stop, and `lib/cinematic/camera.ts` keeps the
  position constant between them.
- **Two versions from one markup.** `cine` on `<html>` is the film. Without it (the visitor chose 2D,
  reduced motion, no WebGL 2, a lost graphics context, no JavaScript) the same markup is an ordinary
  page with pictures of the same places. Nothing is only available in 3D.

## 2. The world, in metres

Y is up, the studio floor is y = 0, the city lies toward −z. Numbers live in `lib/cinematic/layout.ts`.

| Place | Extent |
| --- | --- |
| Studio | x −4.5…4.5, z −4…3.5, window onto the city in the −z wall, back door in the +z wall |
| Corridor | x 4.5…96, 6 m wide, 4.5 m high; stone arches (`ARCHES`), oak beams, torches on both walls, and niches opposite each window |
| Project windows | in the left wall at x = 26, 50 and 74, 6 m wide |
| Streets | one outside each window, 30 m to each side; the building stands 18.5 m from the street's origin (`STREET.front`). Only the street in view is drawn |
| Developer | x = 91.5, 1.8 m tall, facing the visitor |
| Name wall | x = 96, the end of the corridor, 24 cm thick |
| Last room | x 96.4…118, z −8…8, 9 m high; the text is on its far wall, the exit in its right wall |
| Exit door | leads into the studio. The two rooms are 90 m apart; `lib/cinematic/doorway.ts` makes the doorway one place |
| Garden lane | behind the corridor. Kept, but not built: set `LANE_OPEN` in `layout.ts` to bring it back |

## 3. The camera

`lib/cinematic/shots.ts` lists the keyframes. Position follows a Catmull-Rom curve; direction and lens
follow monotone cubics, so nothing overshoots. Text gets its space from a lens shift, not by turning the
camera away.

| Labels | What happens |
| --- | --- |
| `CITY` `WINDOW_REVEAL` `ROOM_REVEAL` | Amman, then the studio around the visitor |
| `CORRIDOR_TURN` `CORRIDOR_ENTER` | the corridor, its torches lighting one after the other |
| `CHARACTER_GLIMPSE` | from where the camera stands, a long lens finds a figure at the far end |
| `MARJ_*` `AGENCY_*` `YOURS_*` | six shots per window from one position: arrive, turn, focus, detail, return, resume |
| `CHARACTER_REVEAL` `_PORTRAIT` | the light reaches him; the lens goes in on his face and out again |
| `CHARACTER_SAND` | he runs away like sand, from the feet up |
| `WALL_BREAK` | the wall cracks, step by step, then its middle bursts open toward the visitor and the pieces hang in the air |
| `STONE_*` | one per stone: the lens goes from stone to stone and rests on each. `BEFORE_STONE_*` is the way between two of them |
| `STONES_FALL` `ROOM_ENTER` | the stones drop, and the camera walks through the hole |
| `ROOM_READ` | the camera rests while the wall text travels up |
| `DOOR_TURN` `DOOR_FACE` | the door on the right opens |
| `STUDIO_CROSS` `STUDIO_WINDOW` `HOME` | through the studio to the window; `HOME` is the same frame as `CITY` |

Before each window coloured light calls inside the corridor: green, violet, red. It runs along the three
arches in front of the window and the window's frame answers with two flashes (`call()` in `lights.ts`). It is
off by the time the camera zooms in, stays under three flashes a second, and follows the scroll instead of
the clock when motion is paused.

The length of `ROOM_READ` is not a number in that file. It follows the measured height of the wall text
(`lib/cinematic/wall.ts`), so longer copy or a narrower screen makes the hold longer, never faster.

## 4. The code

| File | Job |
| --- | --- |
| `lib/cinematic/film.ts` | the master timeline, and where every `#link` lands |
| `lib/cinematic/quality.ts` | the three device tiers |
| `lib/view.ts`, `components/experience/EntryChoice.tsx` | the first screen, which asks 3D or 2D, and the memory of the answer |
| `lib/cinematic/fail.ts` | the way out to the simple page |
| `components/cinematic/CinematicFilm.tsx`, `StoneText.tsx`, `WallText.tsx` | the HTML of the journey, of the stones and of the last room |
| `lib/cinematic/stones.ts`, `canvas/StoneLayer.tsx` | which stone carries what and where it hangs; lays its text on it |
| `components/cinematic/canvas/scenes/wallMotion.ts` | the flight of every piece of the wall |
| `components/cinematic/canvas/World.tsx` | builds the world in four stages |
| `components/cinematic/canvas/warm.ts` | draws every new mesh once, unseen, before it is needed |
| `components/cinematic/canvas/lights.ts`, `materials/arch.ts` | the lights and the shading |
| `components/cinematic/canvas/torches.ts`, `materials/mirror.ts` | the torches, and the lights the polished floor mirrors |
| `components/cinematic/canvas/scenes/` | studio, corridor, developer (`SandFall.ts`: his sand), name wall, room, lane, and the three streets |
| `components/experience/SceneManager.tsx` | scrolling, links, keyboard focus, closing the loop |
| `components/experience/ViewControls.tsx` | pause motion, simple view |

**Lighting.** Interiors use three's standard materials with an extra light list and analytic corner shading.
Each surface belongs to a zone and `packLights()` gives it only the lights of that zone, eight at most, so
light cannot leak through walls. The six torches are separate: a point is lit by the three pairs next to it. Do not branch on the loop index
inside that light loop: Direct3D unrolls it and compile time explodes. On his skin the torches count for 0.4
only, because in bare firelight it turns red; the lamp in `FigureLight.tsx` does the rest.

**Cost.** Two things keep weak graphics chips going: surface noise is read from one small 3D texture instead
of being computed per pixel, and the sky is drawn after the solid things, so only where it can be seen.

**Loading.** Each stage is built hidden, compiled in the background, drawn once into a hidden pixel, then
shown. Without that last step the first look down the corridor and at the first street each froze the
picture for about 0.6 s on an Intel HD 620.

**The fire.** `scripts/film/fire.py` burns a torch in Blender's gas solver and writes down how much fire there
is in every picture; `scripts/film/fire-strip.mjs` makes them loop and puts them on one sheet
(`public/textures/fire.webp`, 47 KB). The shader turns the amount into colour. Every torch starts at another picture.

**The dark.** The corridor has six torches, the streets are dim so that only the shop stands out, and the
third street (`blackout` in `street.ts`) has no lit window at all: a banner and a red glow are what one sees.

**The wall.** `scripts/film/wall.py` (plain Python, no Blender) draws it: concrete blocks with plaster on them,
the cracks, an irregular hole in the middle, and seven large stones cut out of what was there. The result is
`public/models/wall.json` (150 KB). `wallMotion.ts` works out the flight of every piece once, when the wall is
built, and stores it in a texture; the scroll plays it forwards and backwards. The rest of the wall stays
standing around the hole, and the rubble stays on the floor.

**The stones.** To add or reorder services, change `STONES` in `lib/cinematic/stones.ts` and the text in
`StoneText.tsx`. The wall file has seven stones; more than that needs a new entry in `PLACES` in `wall.py`.

**The simple page.** Its pictures are frames of the film, so both versions show the same places. After
changing a scene, take them again with the site running: `npm run stills`. The site imports them
(`lib/stills.ts`), so a new picture gets a new address and no browser keeps showing the old one. The script can also take single
pictures, and has separate Arabic ones where the words stand beside the subject.

## 5. The figure

The figure is a block character that Albaraa designed himself, with an AI image tool. One Blender script
builds it in 3D from that picture, with the same shapes and colours.

| File (`scripts/figure/`) | What it does |
| --- | --- |
| `blocks.py` | builds the head, hair, polo, arms, watch, jeans and shoes, the skeleton and the shade in the corners |
| `pack.mjs` | writes the GLB with an idle clip and meshopt compression |

Every square has one plain colour, so the picture on the model is tiny and stays sharp at any distance.
`public/models/albaraa.glb` has 23,462 vertices and 21,366 triangles in 237 KB, and every device gets the
same file. The design ends at the thigh, so the shoes are a guess.

`npm run bake:figure` runs both steps; the top of `scripts/bake-figure.mjs` says what it needs. The other
Python files in `scripts/figure/` made the earlier figure, a likeness from photos. The site no longer uses it.

To use a different model, export a GLB under the same name:

- one skinned mesh, in metres, feet on the floor, facing +z, about 1.8 m tall;
- a bone called `head` (it turns toward the visitor);
- one looping animation clip;
- meshopt compression is supported, Draco is not.

The sand works with any model. Take new stills after changing it.

## 6. What is procedural

The city, buildings, streets, furniture and materials are all generated in code or on the graphics card.
The figure is built by a script in this repository too (section 5). The
project artwork on the shop poster and the agency screens is the real
artwork in `public/projects`. Each scene is one module and can be exchanged for a GLB on its own.

## 7. The sound

`lib/sound/score.ts` says what is heard where, on the timeline of section 3:

- the **air** is the quiet base under everything, slightly different in every scene;
- a **loop** belongs to a place and is as loud as the camera is near it, forwards and backwards;
- a **shot** is one sound at one moment (a crack in the wall, a written stone, the last door). It plays on
  the way forward only, and not when a link jumps past it.

`lib/sound/player.ts` reads the score against `world.time`. It fetches a file about five units before it is
needed and drops it seven units after, because decoded sound is large: at most about 70 MB is held at once.
`lib/sound/switch.ts` holds the audio context and the mute setting; the click on the 3D version unlocks it.

Albaraa chose every sound and level by ear, so change them only with him. The files and their sources are in
`assets/sounds/README.md`. A loop file carries 0.2 s of itself before and after its round (`PAD`).

`?debug` also exposes `window.__sound`: `state()` lists what is playing and held, `heard` what has played.

## 8. Checking changes

`?debug` exposes `window.__film` (`labels`, `go(label, offset)`, `read(…)`, `world`), and
`?quality=high|balanced|low` pins a tier.

Last full pass, 24 December 2026, on the production build in Microsoft Edge, headless, on a laptop with
Intel HD 620 graphics and 4 GB of memory:

- type check, ESLint and `next build` pass;
- forward, backward and fast scrolling, every menu link, the exit door and the return to the first frame,
  in English and Arabic: no stalls, no wrong positions, no console errors;
- low tier at 1440×900, 1366×768, 1280×720, 820×1180, 390×844 and 375×812;
- the first screen: both choices, and switching to the simple page later;
- keyboard: everything that takes focus is brought on screen;
- reduced motion and WebGL switched off: straight to the simple page, without the question;
- the contact form refuses an empty message; no real message was sent;
- frame rate on the low tier while scrolling through the whole film: 53 fps on average at 1366×768 (the
  slowest scene 41) and 56 fps at 390×844 in the same browser. The first time through there are a few
  single frames of 0.1 to 0.35 s.

The dark version and the block figure came after that pass. With both in place, checked again the same day:

- type check, ESLint and `next build` pass;
- the whole film forward and backward in Arabic, and every menu link, the exit door, the pause button and an
  empty contact form in English: no wrong positions, no console errors;
- both languages at 390×844 with touch, and the simple page at 1440×900 and 375×812;
- keyboard, the first screen, and WebGL switched off;
- frame rate on the low tier: 59 fps on average at 390×844. At 1366×768 three runs gave 42 to 46 fps, with
  single pauses of 0.2 to 1 s in a different place each time. The city, which had not changed, was slower than
  before too, and the laptop had only about 500 MB of memory free, so measure again after a restart.

Not checked: a real phone, Safari, Firefox, a screen reader, and the high tier's speed on a strong
graphics card (here only some of its scenes were looked at, for the stills). On the test laptop the opening
title stays up for 7 to 13 seconds before the city appears, and the whole world is there after 20 to 27.
