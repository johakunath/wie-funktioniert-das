# Add a thing

The recipe behind "add the lift". Follow it in order; the result should be as good as the Bagger.
Smallest complete example to copy from: `src/things/tuerschloss/`.

## 1. Decide before building

- **The one idea** the child understands afterwards, in one sentence. If you need two, it is two things.
- **What the hand does.** Pull, push, slide, turn. If there is nothing to work by hand, it does not fit.
- **The ride.** What travels: water, oil, power, force? Five or six stops.
- **The experiment.** Take away the part that carries the idea and see what stops working.
- **Real numbers.** Look up sizes, speeds, volumes. Two or three reliable sources. Write them into `SOURCES.md` now.

Show the owner these five lines before building. No longer plan than that.

## 2. `motion.ts`: the truth

Pure functions, no three.js. State in, state out. Name every constant with its unit.
Write tests for what must be true (`tests/<id>.test.ts`): lengths stay constant, volumes add up, it stops at the end,
the experiment ends the way it does in real life.

## 3. `model.ts`: the look

`export function create(kit: Kit): ThingModel`. Order that works:

1. Build in the unit that suits the thing and set `kit.root.scale` so that it is about 4 to 5 units tall.
2. Remember: near is -z, +x is on the left of the screen.
3. Outer parts as `palette.shell`, working parts as `palette.solid`.
4. Near half as its own piece with `kit.lid(...)`, cut faces with `kit.face(shape, palette.cut, ...)` at z = 0.
   Large cut faces: leave a red frame and fill the middle with the real filling, or the red shouts.
5. Small parts make it real: bolts, washers, seals, hinges, slots, edges with a radius.
6. `userData.moves = true` on everything that changes later, then `kit.bake()`.
7. `arrange()` puts every piece in place from the state; `step(dt)` advances the state and calls `arrange()`.
8. `home`: direction, target, size (width and height that must fit), how far apart it floats.

Budget: under 250,000 triangles and 350 draw calls. Repeated parts as `InstancedMesh`.

## 4. `texts.json`

- Every part: `name`, `kid` (one or two short main clauses, at most 15 words each), `adult` (3 to 5 sentences: the real
  reason, a number, where you see it at home, what is simplified).
- `stations`: `at` from 0 to 1, `view` is the camera seen from the drop. Look at every stop in a picture.
- `experiment.question` completes the sentence "Was passiert, wenn ...?" and so ends with the verb.

## 5. Put it on the shelf

`index.ts` like the others, one line in `src/things/index.ts`, then
`npm run build`, `npm run shots -- --thumbs <id>`, `npm run build`.

A new control or icon? Add it to `types.ts` and `src/ui/`. Prefer the four that exist.

## 6. Check

- `npm run check`, `npm test`. `tests/things.test.ts` checks every thing on the shelf by itself: all parts named,
  no broken numbers, comes to rest, sentences short, umlauts real.
- `npm run shots -- <id>` and look at **every** picture: closed (no red lines?), cut, glass, apart (nothing cut off,
  nothing hidden?), running, experiment, from behind, phone, every stop of the ride.
- Add the name to `THINGS` in `tests/e2e/smoke.spec.ts` and run `npm run test:e2e`.
- Add the name and the numbers to `HANDOVER.md`, one point at the end of `docs/TOUR.md`, and tick it off in `BACKLOG.md`.
