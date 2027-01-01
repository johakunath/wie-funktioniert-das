# Handover

For the owner and for the next AI session. Plain language, newest state only.

## Where we are (30 December 2026)

Fifty-two things are finished with all five actions: **Bagger, Klospülung, Türschloss, Taschenlampe, Fahrradgang,
Reißverschluss, Aufzug, Automotor, Waschmaschine, Rakete,
Martinshorn, Staubsauger, Kühlschrank, Pendeluhr, Klavier, Dampflok, Betonmischer, Müllauto, Feuerwehrauto, U-Boot, Rolltreppe, Spieluhr, Schleuse, Windrad, Toaster, Nähmaschine,
Kaugummiautomat, Geldautomat, Heizung, Wärmepumpe, Straßenbahn, Kaffeemaschine, Triebwerk, Kugelschreiber, Kran, Fotoapparat, Hubschrauber, Regenschirm, Wasserhahn, Spülmaschine, Ampel, Feuerlöscher, Rasenmäher, Achterbahn, Fahrradklingel, Scannerkasse, Rauchmelder, Bahnschranke, Seifenspender, Zapfsäule, Luftpumpe, Waage**.
The app runs in the browser, can be installed on the tablet and then works without internet.

The look was chosen from three proposals: a museum model (A), which turns to glass in the middle of the slider (B).

## Try it on the tablet

What to do with each thing and what to look at: [docs/TOUR.md](docs/TOUR.md).

To install it: in Chrome open the menu, then "Zum Startbildschirm hinzufügen".

A playtest with the child comes later. The questions for it wait in section 5 of [BACKLOG.md](BACKLOG.md).

## What is certain and what is not

Checked: 1076 tests for the mechanics and the rules, 69 tests in a real browser, and pictures of every state.

**Second review (26 December 2026).** The engine, the screens and the ten most complex things were read a second time, and all things
were shaken by random hands (`tests/robust.test.ts`). Repaired: after an update an old page could not open anything, two fingers
(one on the picture, one on a control) threw the camera round, the shelf jumped to the top, a ride changed what the child had set,
the drop hopped where two pieces of its path did not meet, the blades of the Triebwerk were curved the wrong way, and smaller ones.

**Third review (30 December 2026).** Engine and screens only. Repaired: the graphics memory of a closed thing was never given back (after
many things 16 of them were still in memory), and an address that ends in `#%` showed an empty page.

**Phones (26 December 2026).** Small controls without words under the round buttons, and the thing glides into the room that is left,
also beside the text of the experiment. The button with two arrows leaves only the picture and the controls of a running thing, and
takes the bars of the browser away (an iPhone cannot do that). The tablet looks as before.

Known and left as it is: on a small phone held sideways the text of the experiment covers one or two of four controls until it is
closed (Kran). Never tried: a real phone, the real tablet, and all sounds by ear.

Not checked: **speed, touch, the voice and the horn's sound on the Tab S9**. They are open points for the later playtest.
The machines are light enough on paper (Bagger: 212,000 triangles, about 300 draw calls).

What is simplified, and which facts still need a source, is written down per thing in `src/things/<thing>/SOURCES.md`.

## Start of the next session

The current phase is **content first**: many good things now, playtest later.

Say: *"Read CLAUDE.md and HANDOVER.md, then build the next thing from the backlog."* Or name one: *"Add the lift."*

For several things in one go: *"Build the next three things from the backlog, one after another."* Each one is
finished, looked at in pictures and committed on its own before the next one starts.
