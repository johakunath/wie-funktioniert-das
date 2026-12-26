# Bagger: sources and simplifications

## Checked

| Claim | Source |
| --- | --- |
| Pump puts oil under pressure, valve directs it, double-acting cylinder lifts the load, oil returns to the tank | [Handwerk macht Schule, Hydraulik](https://hubbs.schule/sodix/proxy-file/16396/1) |
| Hydraulic systems usually work between 50 and 400 bar | [RS, Hydraulikdruck messen](https://de.rs-online.com/web/content/discovery-portal/produktratgeber/hydraulikdruck-messen) |
| Hose-burst valves on diggers that lift loads, required by EN 474 and ISO 8643 | [Bucher Hydraulics, Baggerrohrbruchsicherung](https://www.bucherhydraulics.com/datacat/files/Katalog/Ventile/Rohrbruchsicherungen/CFS-EF/CFS-16-EF_300-P-9050114-de.pdf) |

Calculated, not looked up: 300 bar on 1 cm² is 3,000 N, about 300 kg.

## Not checked against a source yet

- Lever layout (right: boom and bucket, left: arm and slewing). Common ISO pattern, from general knowledge.
- Two piston pumps in most diggers.

## How the motion works

`motion.ts` takes the length of the three cylinders and works out every joint from triangles and
one four-bar linkage. Oil volume divided by piston area gives the speed, so the piston comes back
faster than it goes out. `tests/bagger.test.ts` proves both.

## Simplified

- Proportions are a generic mid-size digger, no real model. Cylinders are a little thicker than usual.
- Pump, valve block and tank sit where they can be seen. In a real digger they are packed differently.
- One pump instead of two, no filter, cooler or pressure relief valve.
- The bucket cannot dig, and the machine cannot be lifted by its own arm: the arm just stops at the ground.
- On the ride the light changes over from the oil under the piston to the oil above it. No oil passes a piston. The sentence says so.
- Slewing and driving are missing.
- In the experiment the arm sinks at a steady, slow speed. A real burst hose is faster.
