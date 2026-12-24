# Automotor: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| Four cylinders in a row, bore 72 mm, stroke 84 mm, 1368 cm³, firing order 1-3-4-2 | [Kia owner's manual, 1.4 MPI](https://ownersmanual.kia.com/docview/webhelp/doc/89ae1b99-f7a9-4660-8439-5494536ce295/topics/chapter9_1.html) |
| Compression of 10.5 in an engine of this size | [kfz-tech.de, VW Bora 1.4](https://kfz-tech.de/Engl/Herstellerdaten/VW/VW_2001_Bora_1.4.htm) |
| Four strokes in two turns of the crank; both valves closed while squeezing; outlet opens before the lowest point; the opening times of both valves overlap | [Wikibooks, Viertaktmotor](https://de.wikibooks.org/wiki/Motoren_aus_technischer_Sicht/_Viertaktmotor), [Uni Rostock, Nockenwelle](https://www.itmz.uni-rostock.de/storages/uni-rostock/Alle_MSF/LKV/Lehre_17_18/VM1/Aufgaben/Praktikum-8-Aufgabe-Nockenwelle-2017.pdf) |
| The ignition coil makes 15,000 to 20,000 volts | [Lernhelfer, Zündanlage](https://www.lernhelfer.de/schuelerlexikon/physik/artikel/zuendanlage) |

Calculated, not looked up: pressure of up to about 55 bar, 40 litres of air per second, valves opening almost 30 times a second.

## Not checked against a source yet

- Length of the connecting rod (133 mm), lift of the valves (8 mm) and their exact angles, 22 and 44 teeth on the belt wheels.
- Idle speed of 800 turns a minute, inertia, friction, torque of the starter.
- 3 to 4 litres of oil, 15 kg of air for 1 kg of petrol, gap of the spark of about 1 mm.
- Hand cranks on cars until about the middle of the last century.

## How the motion works

`motion.ts` calculates the pressure in every cylinder from the room above its piston, and from that the force on the crank.
The sum of all four, less friction and load, speeds the flywheel up or slows it down. So the engine starts, idles, takes gas
and stalls by itself. The spark comes 15 degrees before the top. The camshaft turns at half speed, and the outline of the
cams is the envelope of the flat tappets: they lift the valves exactly as calculated.
`tests/automotor.test.ts` checks this, and that no valve ever touches a piston.

## Simplified

- The running engine is shown 15 times slower than it is. Turned by hand it is shown at its real speed.
- Turned slowly by hand the mixture burns, but the engine does not run away: the hand holds it.
- One inlet and one outlet valve per cylinder in one row, as in many older engines. Newer ones mostly have four valves.
- The roof of the burning room is flat. The volumes are right. The plugs sit in front, between the valves.
- Load grows with the square of the speed, like the wind against a car. There is no gearbox.
- Pressure while breathing in and out is constant. Throttle and idle control are one simple rule.
- Not shown: oil pump, water pump, radiator, alternator, injection nozzles, catalytic converter, silencer, cover of the belt.
- Colours of the gas are invented. Outlet valves are golden only to tell them apart. The hand crank and the big rev counter
  are additions; the crank sits on the shaft of a modern engine that would not have one.
