# Fahrradgang: sources and simplifications

## Checked

| Claim | Source |
| --- | --- |
| Ratio is teeth in front divided by teeth at the back; development is ratio times wheel circumference; under 2.5 m suits hills | [Fahrrad XXL, Übersetzung](https://www.fahrrad-xxl.de/beratung/fahrrad/uebersetzung/) |
| Bicycle chains have half-inch pitch (12.7 mm) from pin to pin | [Biketrails Pfannenstiel, Welche Fahrradkette habe ich](https://biketrailspfannenstiel.ch/auskunft/welche-fahrradkette-habe-ich/), read as a search result only |
| Rear derailleur: parallelogram, cable pulls inwards, spring pushes outwards, two pulleys, second spring takes up the slack | [Park Tool, How a rear derailleur works](https://www.parktool.com/en-us/blog/repair-help/how-a-rear-derailleur-works), [Wikipedia, Derailleur](https://en.wikipedia.org/wiki/Derailleur) |
| Freewheel with spring-loaded pawls that grip while pedalling and slide with a whirr while rolling | [BIKE, So funktioniert ein Freilauf](https://www.bike-x.de/mtb/werkstatt/lukas-erklaert-so-funktioniert-ein-freilauf/) |
| Seven-speed freewheel with 14 to 28 teeth exists | [Shimano MF-TZ500-7](https://bike.shimano.com/en-EU/product/component/tourney/MF-TZ500-7.html) |
| 20 inch children's bikes with 7 gears, 36 teeth in front, 127 mm cranks | [S'cool XXlite at Fahrrad XXL](https://www.fahrrad-xxl.de/s-cool-xxlite-alloy-20-7-x0052176) |

Calculated, not looked up: 2.0 to 4.0 metres per turn of the pedals, on the hill an average of 86 to 172 newtons on the pedal.

## Not checked against a source yet

- The five sprockets between 14 and 28 teeth.
- 20 inch tyre of 500 mm outer diameter (47-406), distances between axle and crank.
- Child of 22 kg, bike of 9 kg, 1.2 % of the weight for rolling and air.
- The legs: at most the child's own weight on the pedal, averaged over a turn, and less force the faster they turn
  (a straight line up to 200 turns a minute). If the hill asks for more than that average, they creep at 7 turns a
  minute, as long as the whole weight on a pedal in front would be enough.
- Yellow reflectors on pedals and spokes are required in Germany; left-hand thread on the left pedal.

## How the motion works

`motion.ts` lays a chain of exactly 96 links around chainring, sprocket and two pulleys and turns the cage of the
derailleur until nothing is slack. Slope and gear give the torque on the crank; the torque gives how fast a child's
legs can still turn. So the control follows the finger on the big sprocket and only creeps on the small one.
The wheel is only driven if the sprockets are not slower than the wheel, otherwise the pawls slip.
`tests/fahrradgang.test.ts` checks chain length, forces, shifting and freewheel.

## Simplified

- Rear half of a bike on a piece of road that runs under it. Front wheel, handlebars, shifter and brakes are left out.
- The orange of the chain shows how hard it pulls. On the wheels the pull fades from link to link.
- While shifting the chain glides from sprocket to sprocket. In real life it climbs with the help of ramps on the teeth.
- The arms of the derailleur change their length a little, and the shift cable does not move.
- On the hill the bike never rolls backwards, as if a parent held it.
- Pawls without springs, cover with fewer details, hub without bearings.
- A window is cut into the tyre. It turns with the wheel, also over the road.
