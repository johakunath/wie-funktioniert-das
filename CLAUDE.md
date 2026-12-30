# Guide for AI coding tools

Read this first; it replaces exploring the repo. Status and what was tried: [HANDOVER.md](HANDOVER.md).
What comes next: [BACKLOG.md](BACKLOG.md). Building a new thing: [ADD-A-THING.md](ADD-A-THING.md).
Why things are the way they are: [docs/DECISIONS.md](docs/DECISIONS.md).

"Wie funktioniert das?" is a tablet app in which a small child and a parent open up real things and see
how they work. Static web app: Svelte 5, three.js, Vite, installable and offline. No backend, no secrets.
Every model is built in code. There are no downloaded models.

## Who it is for

- The child is about four, cannot read, and is very curious. A parent sits next to them.
- Main device: Galaxy Tab S9 in landscape (1280 x 800 CSS pixels), fingers and pen. Phones must work too.
- The owner is not a programmer. Never ask for a terminal. Do all code and git work yourself, explain
  results in plain language, and give steps only for websites (GitHub, not the command line).

## The five actions (never add a sixth without asking)

Every thing answers to the same five, so they are learned once:
**Drehen** (orbit and zoom), **Aufmachen** (one slider: closed, cut open, glass, apart),
**Anmachen** (work it by hand), **Verfolgen** (ride along with a drop), **Was passiert, wenn ...?** (one experiment).
A tap on any part names it and speaks one sentence. "Mehr wissen" is the text for adults.

## Rules

- **The mechanism is true.** Motion is calculated in `motion.ts` from the real relation (lengths, volumes, levels,
  teeth), never keyframed. If something is simplified, it goes into that thing's `SOURCES.md`, and into the adult
  text if a parent would otherwise learn something wrong. Check facts against a source; mark what is unchecked.
- **Red (`CUT_RED`) means "cut open" and nothing else.** Blue marks the tapped part. Both are taken.
  One exception: the red Feuerwehrauto and the red Feuerlöscher have yellow cut edges (`palette.cut.color.set(...)` in their `model.ts`).
  The red light of the Ampel is red because it has to be; the discs that belong to it wear a softer red.
  The laser of the Scannerkasse is a pale orange red. The barriers of the Bahnschranke wear the softer red of the Ampel.
- Look: a cutaway model from a technology museum. Real materials, soft light, crisp small parts.
  No cartoon look, no emoji, no gradients for decoration (one exception, chosen by the owner: the sunlight on the wall of the home screen), no brand names or logos.
- No quiz, points, stars, timers, streaks, "next" prompts. No sound that nobody tapped for.
- German with real umlauts, short main clauses for the child, no em dashes. Texts live only in `texts.json`.
- Public repository: no names, addresses, photos or other personal details in code, texts, docs or commits.
- **Content first (since 24 Dec 2026).** Build new things one after another and improve existing ones. Do not wait for a
  playtest and do not ask for one: testing with the child comes later, the owner will say when. The quality bar per
  thing stays: every step of [ADD-A-THING.md](ADD-A-THING.md), every picture looked at, before the next thing starts.
- New visual ideas (layout, new kind of control, new look): show the owner a picture first and let them choose.

## Commands

| Command | What it does | Cost |
| --- | --- | --- |
| `npm run check` | Types | light |
| `npm test` | Mechanics and rules for every thing (`tests/*.test.ts`) | light |
| `npm run build` | Build into `dist/` | light |
| `npm run shots -- bagger` | Pictures of all states into `.shots/` (build first). Add state names to take only some: `closed cut glass apart run experiment behind phone ride ride-3` | heavy |
| `npm run shots -- shelf` | The home screen, tablet and phone | medium |
| `npm run shots -- --thumbs` | Shelf pictures `public/things/*.webp` from the real models. Build before and after | medium |
| `npm run test:e2e` | Browser tests against the build | heavy |

Run heavy jobs one at a time. **Look at the pictures after every visual change**: most mistakes here
(inside-out surfaces, parts in the wrong place) pass every test. If Playwright's own browser is missing,
point the environment variable `CHROMIUM` at an installed Chrome.

CI (`.github/workflows/ci.yml`): every push to a pull request runs types, `npm test` and the build. The browser tests run
only when the pull request is not a draft. `main` is checked without them and goes to GitHub Pages. So: open pull requests
as drafts, run `npm run test:e2e` locally, push finished work and not every step, and mark the pull request ready once, at the end.

## Where things are

| To change | Open |
| --- | --- |
| What is on the shelf, and in which order | `src/things/index.ts` |
| One thing: geometry / mechanics / texts / facts | `src/things/<id>/model.ts` / `motion.ts` / `texts.json` / `SOURCES.md` |
| What a thing must provide | `src/engine/types.ts` (`Thing`, `ThingModel`) |
| Camera, light, shadow, tap, highlight, ride camera | `src/engine/stage.ts` |
| Building blocks: pieces, lids, plates, cut round parts (`halves`), rods between two points (`rod`), lofts, hoses, merging | `src/engine/kit.ts` |
| A lorry's cab and wheels, for all lorries | `src/engine/lorry.ts` |
| Things that shine or float: glow, beam of light, flame (`plume`), smoke, clouds and stars (`Specks`) | `src/engine/light.ts` |
| Materials, glass effect, wedge cut, liquids | `src/engine/materials.ts` |
| Wheels with teeth that fit into each other | `src/engine/teeth.ts` |
| The teddy, who sits in more than one thing | `src/engine/teddy.ts` |
| Water that carries warmth round in a pipe, and a heated floor, for all heatings | `src/engine/warmfloor.ts` |
| The room of a heating: floor in layers, thermometer, knob, pump, slippers | `src/engine/warmroom.ts` |
| What the slider positions mean | `src/engine/opening.ts` |
| The ride: pace, stops | `src/engine/ride.ts` |
| Speech | `src/engine/speech.ts` |
| Sound of a thing (tones, hiss), made from real pitches | `src/engine/sound.ts` |
| Screen of one thing: state, layout, which control is shown | `src/ui/Machine.svelte` |
| Home screen | `src/ui/Shelf.svelte` |
| Controls: lever, push button, slide, turning knob | `src/ui/Lever.svelte`, `Push.svelte`, `Slide.svelte`, `Turn.svelte` |
| Icons (own drawings) | `src/ui/Icon.svelte` |
| Colours of the interface, light and night | `src/app.css` |
| Name, icon, offline cache | `vite.config.ts`, `public/icons/icon.svg` (then `npm run icons`) |

The engine must never import from `src/things/`, and things never import from each other.

## How it works, in short

- **Axes.** The viewer looks towards +z. So -z is near, +x is on the LEFT of the screen, +y is up.
- **Pieces.** `kit.piece(part, apart)` is a rigid group. `part` is the key in `texts.json`, `apart` is where it
  floats to. Place it with `kit.put(piece, x, y, z, turn)`, never by setting `position` yourself.
- **Lids.** `kit.lid(piece, offset)`: the near half that moves off and fades when the thing is cut open.
- **Shells and solids.** `palette.shell(...)` turns to glass in the middle of the slider, `palette.solid(...)` stays.
  What does the work is solid, what hides it is a shell. `palette.early(...)` is glass from the first cut on.
- **bake().** Merges meshes per rigid group and material. Call it once, after building. Set `userData.moves = true`
  on every mesh whose own position, scale or geometry changes later, otherwise it is merged and stands still.
- **Drawing on demand.** `step(dt)` returns true only while something moves. If it always returns true, the tablet
  gets warm; a test catches that.
- **Ride.** `ride(s)` puts the machine into the state that belongs to that point of the path. It must work
  forwards and backwards, because the drop can be dragged.
- **Leaving the floor.** A thing that flies returns `around()`: how far it has risen (camera and light come along) and how dark
  the sky is. The Rakete is the only one so far. A thing that drives off returns `along` (Rasenmäher, and the Achterbahn while it is cut open).
- **Phones.** `layout()` in `Machine.svelte` measures controls and card and gives the stage the free room (`setMargins`); the camera follows unless
  the child has turned the thing. Sizes for phones stand in the last block of each control. Upright and sideways are told apart by `orientation`.
- **Big thing, small inside.** `home.cutZoom` and `cutShift` let the camera step closer when the thing is cut open (Windrad).
- **Sound.** A thing that can be heard returns `sound()`: tones with their pitch and strength. It must be silent until somebody
  taps a control, stop by itself, and stay silent on the ride. The mute button on the shelf covers it. So far: Martinshorn, Pendeluhr (`knock`: something hard that is hit),
  Klavier (`strings`: struck strings with dampers), Spieluhr (`tongues`: plucked steel; `musical: true`, so "Anmachen" alone lets it be heard),
  Fahrradklingel (`bells`: thin metal, each blow adds to what still sounds).
- **Rows of equal parts** (keys, hammers) are one `InstancedMesh` each, added after `bake()`. `tap(part, object, index)` says which one was touched.
- **Round parts that turn** and stay cut open: `palette.wedge(material, { angle, turn })`. `turn` is the part's own angle, so the gap keeps facing
  the viewer (Betonmischer).
- **During the ride** the drop waits while its sentence is read. `step(dt)` goes on being called: return false to stand still,
  or keep the thing alive around the drop (Martinshorn).
- `window.machine` exposes `stage`, `model`, `open(slider)`, `setRunning`, `setExperiment`, `startRide`, `select`
  for scripts and tests.

## Traps that already cost time

- A surface wound inside out does not vanish, it turns grey: the clear coat swallows the colour. Flip the winding.
  `tests/surfaces.test.ts` finds it in every thing. `kit.turned()` turns closed outlines the right way by itself.
- `lid()` copies materials. To change one later (let it shine), collect the copies from the lid group.
- A piece that moves and has a lid: call `kit.setPhases()` after `kit.put()`, or the lid loses its offset.
- `bake()` forgets `castShadow = false` and `receiveShadow = false`. Set `userData.moves = true` on such a mesh to keep it out.
- A window (opacity below 1) stays see-through in a lid. Other lid materials are opaque until the thing is cut open.
- Transparent water needs `depthWrite = false` and a `renderOrder`, and its mesh must not be baked.
- Time-lapse belongs only to waiting. Speeding up the refill during the flush put 12 litres through a 9 litre tank.
- `ride(null)` must bring back what the child had set. Keep the state at the first `ride(s)` and put it back; `tests/robust.test.ts` does it as the screen does.
- The camera (OrbitControls) listens on the whole page. Pointer moves over controls are stopped in `Machine.svelte`, or a second finger throws it round.
- After an update the old page asks for files that are gone. `main.ts` loads the page anew once (`vite:preloadError`).
- Every thing has its own canvas. `renderer.dispose()` alone keeps its graphics memory; `Stage.dispose()` therefore ends with `forceContextLoss()`.
- Headless pictures are drawn by the processor. Camera flights need a second or two before the screenshot.
- Browser tests never wait a fixed time for motion. GitHub's machines draw a few frames a second: use `expect.poll`.
