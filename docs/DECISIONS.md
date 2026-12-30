# Decisions

Short, newest first. Add a line when something is decided that a later session might otherwise undo.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-30 | Browser tests in CI only for pull requests that are ready, not for drafts and not again on `main` | They were 78 % of all minutes, and a merge repeated what the pull request had just passed. The price: a push straight to `main` is published without them |
| 2026-12-26 | Home screen: a wooden shelf on a wall in the morning sun, the gear of the icon in the title | The grey shelf looked like an empty office. The owner chose it out of four drafts (shelf, pegboard, evening light, a house cut open). The sunlight is the one gradient that is allowed there. The house stays an idea for later, it needs a place for every new thing |
| 2026-12-25 | App and browser icon: a cut gear on dark blue instead of the cylinder | The cylinder could not be recognised at the size of a browser tab. Shown to the owner next to two others, who chose this one (26 Dec). One drawing, `public/icons/icon.svg`, changes all sizes |
| 2026-12-25 | Two heatings: Heizung with gas and a radiator, Wärmepumpe with a warm floor | The owner's wish. Hot and small against lukewarm and big can be compared, and each floor or radiator belongs to the heater it fits best |
| 2026-12-24 | Music box: "Anmachen" alone lets it be heard (`musical: true`), every other thing waits for a tap on a control | A music box that plays in silence would make no sense, and switching it on is the tap |
| 2026-12-24 | Fire engine: red lorry, yellow cut edges, only in this thing | Red edges cannot be seen on red. A white and yellow lorry would keep the rule, but nobody would call it a fire engine. Chosen without the owner, who left such choices open; one line in its `model.ts` changes it |
| 2026-12-24 | Lift: without the counterweight the ropes slip and the clamps catch the car | The backlog said "the motor struggles". That would be wrong: the ropes only hold by friction. It also answers "Fällt der runter?" |
| 2026-12-24 | Content first: build many things now, playtest later | The owner's choice. Replaces the first rule "no second thing before the first is really good". The quality bar per thing stays |
| 2026-12-24 | GitHub Pages from the start instead of a single-file artifact | The owner wants to test and continue there |
| 2026-12-24 | Launch with Bagger, Klospülung, Türschloss | Three different ideas: pressure, water level, matching shapes |
| 2026-12-24 | Look A (museum model), with look B (glass, dark hall) as the middle of the slider | A looks like the real thing, B shows the flow best. Look C (wall chart) was too close to a drawing |
| 2026-12-24 | Red only for cut faces, blue only for the tapped part | One colour, one meaning, for someone who cannot read |
| 2026-12-24 | Shelf instead of a house as home screen | Three things do not fill a house. Empty places show there is room for the next question |
| 2026-12-24 | Shelf pictures are rendered from the models, not live 3D | Opens at once and never differs from the model |
| 2026-12-24 | Things are built in code, no Blender, no downloaded models | Every part can move, be named and be cut, and there are no licences to track |
| 2026-12-24 | Speech comes from the tablet | Free, offline, no recordings to redo when a text changes |
| 2026-12-24 | Pins of the lock below the key | The usual way round in German doors, so it matches the real key |
| 2026-12-24 | `CLAUDE.md` is the main guide, `AGENTS.md` only points to it | One file to maintain |
| 2026-12-24 | Camera and tap handling taken over from Body Explorer | Own MIT code, proven on the same tablet |
