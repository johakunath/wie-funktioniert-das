# Waschmaschine: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| Water left in cotton: about 70 % of the dry weight after 800 turns a minute, 50 % after 1400 | [netzwelt](https://www.netzwelt.de/news/261073-waesche-trocknet-wohnung-winter-waschmaschine-schleuderzahl-hochdrehen-solltet.html), [Jugend und Bildung](https://jugend-und-bildung.de/fileadmin/user_upload_jubi/02_PDFs/Energieeffizenz/AB_Energieeffizienz_WaschenTrocknen.pdf) |
| 53 % after 1200, 44 % after 1600 turns a minute | [Coolblue](https://www.coolblue.de/beratung/schleuderdrehzahl-waschmaschine.html) |
| A drum of 452 mm at 1450 turns a minute presses with 530 times the weight. The formula used here gives 531 | [Electrolux Professional, WH6-6](https://www.electroluxprofessional.com/at/waeschereitechnik/industriewaschmaschinen/wh6-6-WH6-6/) |
| A concrete block keeps the machine from wandering | [Utopia](https://utopia.de/ratgeber/richtig-schleudern-auf-die-drehzahl-kommt-es-an/) |

Calculated, not looked up: laundry stops falling at about 60 turns a minute, 526 times the weight at full speed.

## Not checked against a source yet

- Diameter of the drum of 48 cm, about 50 turns a minute while washing, housing 60 x 85 cm.
- Dripping wet laundry holds twice its own weight of water. 18 litres for one filling.
- Heating needs most of the electricity. Gear ratio of the belt (11.6 to 1).

## How the motion works

`motion.ts` treats every piece of laundry as a small body. At the wall it goes round with the drum until its weight pulls it
inwards more strongly than it is pressed outwards; then it flies in a bow until it meets the wall again. So the tumbling and
the sticking follow from the speed alone. The water that stays in the laundry follows a curve through the values above.
No water gets lost: tap, tub, laundry, drum and drain always add up, and `tests/waschmaschine.test.ts` checks it.
The ride looks up moments of one calculated wash.

## Simplified

- Up to 72 turns a minute the drum turns as fast as it says. Above that it is shown slower, at most 172 a minute.
- Filling, pumping and spinning take seconds instead of minutes.
- The pieces do not push each other and pass through each other. They do not slip along the wall.
- The holes are bigger and fewer than real ones, or the way of the water could not be seen.
- Drops are drawn bigger and slower than they are. Their number follows the water that leaves the laundry.
- The slide replaces the programme. Heating, rinsing, foam and dirt are not shown.
- Without holes the laundry keeps at most half of all the water in the drum. That share is a guess.
- In the experiment the water is put straight into the drum, because without holes it could not get in.
- The swinging of the tub is limited to 6 mm.
