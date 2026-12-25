# Kran: facts and their sources

Looked up on 25 Dec 2026. Wikipedia and the Liebherr page were read, the rest as search results.

| Fact | Source |
| --- | --- |
| The weight on the counter-jib is chosen so that nothing turns the mast over at half of the load moment. Jib and counter-jib turn on a ring at the top of the mast, the cab turns with them | [Wikipedia, Turmdrehkran](https://de.wikipedia.org/wiki/Turmdrehkran) |
| A crane lifts much more close to the mast than far out. The counter-jib also carries the hoist | [Wikipedia, Crane](https://en.wikipedia.org/wiki/Crane_(machine)) |
| A usual crane: 50 m jib, 5 t near the mast, 1.3 t at the tip, hoist 24 kW, trolley 3 kW, slewing 5 kW | [Liebherr 85 EC-B 5](https://www.liebherr.com/en/usa/products/construction-machines/tower-cranes/top-slewing-cranes/flat-top-ec-b/details/83185.html) |
| The limiter watches load times radius | [TÜV SÜD](https://www.tuvsud.com/de-de/indust-re/krane-hebezeuge-tore-info/krananlagen/baukrane) |
| Out of service the slewing brake is open, so that the jib turns with the wind | [DGUV](https://presse.dguv.de/medien/fb-bauwesen/sachgebiete/gleisbauarbeiten/krane/tdk_situation_2_v1.pdf), [Suva](https://www.suva.ch/66061.d) |

## Calculated

- **Balance**: every part pulls with its mass times its distance from the mast. The counterweight (3.8 t) follows from the rule of half the load.
  The mast leans as far as these moments ask for: back without a load, forward with one.
- **Limiter**: 20 tonnes times metres. One pack goes out to 16.7 m, two to 9.1 m, the empty hook to the end.
- **Tipping**: the crane turns over the edge of its foot as soon as the moments about that edge ask for it. Then the load comes to the ground and pulls no more,
  so it stops there. With the counterweight it never comes near, whatever the limiter allows. A test checks it.
- **Rope**: from the drum over the trolley to the hook, up again and out to the tip. Its length depends on the hook alone, so the hook stays level when
  the trolley moves. Two metres of rope for one metre of height. Pulleys, drum and gears turn as this rope runs.
- **Load**: a pendulum below the trolley, pushed by the real accelerations.
- **Hoist**: 2.2 t at 0.5 m/s need 11 kW.

## Simplified

- A small crane: 17 m of mast, 20 m of jib. Building sites usually have two or three times as much.
- Everything runs three times as fast. The swinging is damped, as if a good driver steered against it.
- The mast bends about eight times too much, so that one can see it.
- Without the counterweight the crane tips slowly, and the load hangs no higher than 2 m or so, or the crane would fall right over. The blocks sail down by themselves.
- One pair of gears instead of a closed gearbox with several. The rope lies on the drum in one layer. Lattice bars, ring and trolley are thicker than real ones.
- The balls carry only from below. Real rings also hold the crane down.
- The bricks slide onto the platform by themselves.

## Unchecked

- The masses of jib, counter-jib, mast and foot are my own, chosen for a crane of this size. So is the counterweight that follows from them.
- Speeds: hoist 0.5 m/s, trolley 0.7 m/s, one turn in 74 s. They fit the usual motors but were not found in a data sheet.
- That many cranes still have only a ladder, and that some are driven by remote control from the ground.
