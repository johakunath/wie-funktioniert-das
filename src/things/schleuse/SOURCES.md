# Schleuse: facts and their sources

Read as search results and page extracts on 24 Dec 2026, not as complete pages.

| Fact | Source |
| --- | --- |
| A chamber with gates at both ends. Water is let in from above and let out below, by gravity alone, no pump | [Canal & River Trust](https://canalrivertrust.org.uk/canals-and-rivers/how-does-a-canal-lock-work), [Parks Canada](https://parks.canada.ca/lhn-nhs/qc/canallachine/culture/ingenierie-engineering/ecluse-fonction-lock), [yacht.de](https://www.yacht.de/segelwissen/manoever/schleusen-prinzip-berg-tal/) |
| Sluices ("Schütze") in the gates or in culverts beside the chamber ("Umläufe") | [dewiki, Schleuse](https://dewiki.de/Lexikon/Schleuse), [yacht.de, types](https://www.yacht.de/segelwissen/manoever/schleusen-schleusentypen-und-wie-sie-sich-entwickelten/) |
| Mitre gates meet at a blunt angle that points to the high water, so the water presses them together | [Lock (water navigation)](https://en.wikipedia.org/wiki/Lock_(water_navigation)), [NPS](https://www.nps.gov/choh/learn/kidsyouth/how-a-lock-works.htm) |
| Gates can only be opened when the water stands equally high on both sides. Long beams help to push | [NPS](https://www.nps.gov/choh/learn/kidsyouth/how-a-lock-works.htm), [Canal & River Trust](https://canalrivertrust.org.uk/canals-and-rivers/how-does-a-canal-lock-work) |

## Calculated

- **Flow** through the sluice: Torricelli, `0.62 * area * sqrt(2 g h)` with the difference of the two levels. So it starts fast and gets slower.
- **Volume** of one filling: 4 m x 10.6 m x 2.7 m = 114 m³.
- **Push** on the full lower gate: `½ ρ g (h1² - h2²) * width` = 323 kN, the weight of 33 tonnes.
- **Without gates**: water over a step reaches its critical depth at the edge, two thirds of the depth above it. That gives 3.3 m/s (12 km/h) and
  15 m³ a second. Behind the edge the jet falls like a thrown stone.
- **Boat**: floats at a fixed depth. Its weight is not needed for that, which is also what the text says.

## Simplified

- **Time lapse**: the water in the chamber rises six times as fast as in reality (about 9 seconds instead of about 50). The text for adults says so.
  The dots in the tunnel move by the real volume.
- The culvert lies under the chamber. In small old locks it often runs inside the side walls, or the sluices sit in the gates.
- Sizes are those of a small canal lock, but the exact numbers are my own. The chamber is short for its boat, and the canal is only a few boat lengths long.
- The step in the canal floor stands about 40 cm in front of the upper gate.
- The upper canal never gets lower: in reality one filling is a tiny part of it. Without gates it would run dry in time. The model shows only the beginning.
- In the experiment the boat below keeps its distance by itself, and a boat in the upper canal stays there as if it were tied up.
- Rocking of the boat is drawn, not calculated.

## Unchecked

- "800 bathtubs" uses 140 litres for a bathtub, an everyday value.
- How much of the flow is lost at edges and bends (0.62) is a textbook value for sharp openings, not one for this tunnel.
