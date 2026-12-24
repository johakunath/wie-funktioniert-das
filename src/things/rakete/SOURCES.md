# Rakete: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| Gas thrown down pushes the rocket up; more gas, more push | [DLR next, Rückstoßprinzip](https://www.dlr.de/de/next/schule-und-ausbildung/lernmodule/rueckstossprinzip) |
| Stages have their own tanks and engines; an empty one is only ballast and is dropped | [DLR next, Abtrennung Raketenstufe](https://www.dlr.de/de/next/schule-und-ausbildung/lernmodule/rueckstossprinzip/die-richtige-geschwindigkeit/abtrennung-raketenstufe) |
| Nearly 8 km a second are needed for an orbit | [DLR next, Wie kommt eine Rakete ins Weltall?](https://www.dlr.de/de/next/raumfahrt/raketen/wie-kommt-eine-rakete-ins-weltall) |
| Engine F-1: 6,770 kN at sea level, 7,770 kN in space, specific impulse 263 s, oxygen to kerosene 2.27 to 1, opening of the nozzle 16 times the throat, chamber at about 70 bar, one pump set for both liquids | [Wikipedia, Rocketdyne F-1](https://en.wikipedia.org/wiki/Rocketdyne_F-1), [Purdue](https://engineering.purdue.edu/~propulsi/propulsion/rockets/liquids/f1.html) |
| A first stage burns for about two and a half minutes and is dropped at roughly 90 km | [Spaceflight Now](https://spaceflightnow.com/falcon9/010/launchtimeline.html), [NASA, Jason-3](https://blogs.nasa.gov/jason-3/2016/01/17/liftoff-look-ahead/) |

Calculated, not looked up: the difference between the two values of push is the air pressure on the opening of the nozzle.
That gives an opening of 3.55 m, and with the ratio of 16 a throat of 0.89 m. Gas speed 263 s x 9.81 = 2.6 km/s. 2.6 tonnes a second.

## Not checked against a source yet

- The rocket itself is made up: 500 tonnes, 370 and 90 tonnes of propellant, empty weights, 8 tonnes of satellite.
- Second engine: 1,200 kN, specific impulse 345 s.
- Weight of a cubic metre: oxygen 1,141 kg, kerosene 810 kg, lead 11,340 kg.
- Over 3000 degrees in the chamber, minus 183 degrees for liquid oxygen, a few thousandths of a second for burning.
- "As many as 40 elephants" counts 5 to 6 tonnes for one. Clouds at 2 km, planes at 11 km, space station at 400 km.

## How the motion works

`motion.ts` adds up push, weight and air drag in steps of a tenth of a second at most. The push falls with the throttle and grows with the
height, the weight falls with the fuel. The tanks are as big as their fuel needs them to be, and the levels follow from the volume.
Dropping a stage takes its weight away. How the two parts move away from each other follows from the push of the second engine.

## Simplified

- The rocket flies straight up. A real one soon tilts to the side, because a satellite stays up through speed, not height.
- It can hover and come down softly without a parachute, so that the slide can be tried out. Then the tanks fill up within seconds.
- Time runs up to 24 times faster far up. Take-off and the split run in real time. Waiting with the block of lead runs 4 times faster.
- The F-1 could not be throttled. The real push at a small opening would be different.
- Up to 50 m the rocket really rises in the picture, then it slows down and only the clouds and the gauge show the height.
- The earth is seen much more curved and smaller than from 100 km. Its lands and clouds are invented.
- The second stage has no pump, and the cooling of the nozzles and the gas generator are left out.
- Pump and flame move slower than real ones. The engine does not swivel, although the text says that real ones do.
- The nose opens by itself above 110 km.
