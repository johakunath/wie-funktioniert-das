# Türschloss: sources and simplifications

## Checked

| Claim | Source |
| --- | --- |
| The core turns only when the contact faces of all pin pairs line up with its surface | [EP 1 760 229 A2](https://data.epo.org/publication-server/rest/v1.2/patents/EP1760229NWA2/document.pdf) |
| Core pin, housing pin and spring form one tumbler | [Baunetz Wissen, Stiftzuhaltung](https://www.baunetzwissen.de/glossar/S/stiftzuhaltung-50311) |
| Profile cylinders are standardised in DIN 18252 | [Baunetz Wissen, Schließzylinder](https://www.baunetzwissen.de/beschlaege/fachwissen/zubehoer/schliesszylinder-1500805) |

## Not checked against a source yet

- Teeth pointing down as the usual way round in Germany. Easy to check on your own front door.
- Dimensions (17 mm round, 10 mm wide, 33 mm high) are from general knowledge.

## How the motion works

`motion.ts` slides the tooth profile over five pins with blunt cone tips and finds where each one
touches. The core is free only if all five splits are within 0.1 mm of its edge. The bolt follows the
sine of the cam while the cam is in its notch. `tests/tuerschloss.test.ts` checks both keys.

## Simplified

- Only the outer half of the cylinder. Most doors can be locked from both sides.
- One turn moves the bolt 20 mm. Many locks need two.
- No lever that holds the bolt in place, no latch, no handle, no strike plate in the frame.
- The key hole is closer to the edge of the door than in real life.
- The core is made of glass as soon as the thing is cut open, otherwise it would hide the pins.
