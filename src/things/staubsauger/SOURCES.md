# Staubsauger: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| Strong household cleaners reach 13 to 22 kilopascal of suction. Good ones move 35 to 45 litres of air a second. Suction and flow are both needed | [Sir Apfelot](https://www.sir-apfelot.de/was-bedeuten-die-saugkraft-werte-pa-kpa-oder-aw-bei-staubsaugern-37134/), [Anker](https://www.anker.com/de/blogs/robovac/watt-vs-pa), [Baur](https://baur.de/magazin/staubsauger-saugkraft) (guides of shops and makers, no standard) |
| With a blocked hose the motor has less to do, draws less current and turns faster. The cooling is missing | [All About Circuits](https://forum.allaboutcircuits.com/threads/vacuum-cleaner-speed.132088/), [Mechanical Music Digest](https://www.mmdigest.com/Archives/Digests/199902/1999.02.13.08.html), [measured by users](https://scrollsawvillage.com/forums/topic/35046-kerfuffle-dust-collection-vacs-and-amps) (forums) |
| In a cyclone the heavier dirt is pressed against the wall and collected below. Fine dust is caught worse | [iFixit](https://it.ifixit.com/Wiki/Dyson_DC52_Technik), [patent EP2078488](https://data.epo.org/publication-server/rest/v1.2/patents/EP2078488NWA2/document.pdf) |

## Calculated, not looked up

- 35 litres a second through a tube of 35 mm is 36 m/s, through the gap of the nozzle (20 cm², assumed) 17 m/s.
- Wind that carries a round body: weight against drag with a drag value of 0.45. Fluff 0.6, crumb 6.2, bead 13.2 m/s.

## Not checked against a source yet

- 32,000 turns a minute, the largest flow without any resistance (60 litres a second), 18 % more turns with a sock in the tube.
- The limit of 900 watts in the EU, that many cleaners switch themselves off when too hot, what house dust is made of.
- Size and density of fluff, crumbs and beads, all sizes of the machine.

## How the motion works

`motion.ts` knows two curves: the fan sucks less the more air flows, and hose, filter and nozzle need more suction the more
air flows. Where they meet is the real flow. From it follow the wind under the nozzle and in the tube. Every piece of dirt
is lifted only if the wind there is stronger than the wind that can just carry it. So the slide takes the fluff first, then
the crumbs, then the beads. With the sock the second curve is so steep that hardly any air flows: whatever is still in the
tube slides back down.

## Simplified

- Everything inside is shown 25 times slower. The fan turns about 2.6 times a second instead of 500 times.
- The dots of air move at the same speed everywhere. In reality the air is slow in the filter and fast in the tube.
- The axis of fan and motor points at the viewer, so that the blades can be seen. In most cleaners the air runs along the axis,
  through the fan and then through the motor. The fan has no cover plate.
- Dirt lies on top of the rug. In a real rug it sits between the fibres and has to be brushed out.
- Dirt is drawn bigger than it is and does not push other dirt aside. In the bin the pieces are laid down in an orderly heap.
- There is only one whirl. Many cleaners have a ring of smaller ones behind it for the fine dust.
- The motor is quiet here.
