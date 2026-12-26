# Luftpumpe: facts and simplifications

## Checked (read as search results, not the whole papers)

| Fact | Source |
| --- | --- |
| Cylinder on a foot, piston on a rod with a handle | [EP0366859](https://data.epo.org/publication-server/rest/v1.2/patents/EP0366859NWA2/document.pdf) |
| A check valve where the hose begins keeps the air from running back into the cylinder | same patent |
| The piston seals with a cuff that lies against the wall and wears | [DE880557C](https://patents.google.com/patent/DE880557C/de) |
| A thin piston pumps easily up to high pressure but needs more strokes | [radfahren.de](https://www.radfahren.de/?p=106712) |
| The valve of a tyre is a pin with a spring, the pump head presses it open | [Wikipedia: Schrader valve](https://en.wikipedia.org/wiki/Schrader_valve) |

`motion.ts` counts the air (pressure times volume stays the same, Boyle) in cylinder, hose and tyre. The hand has a limited force, so the piston stops
where the air pushes as hard as the hand. The tests check that no air gets lost, that none comes back through the foot, that the tyre gets
harder with every stroke, and that the handle springs back when the hose is shut.

## Simplified

- The cylinder is drawn much wider and shorter than the one that is calculated (3.4 cm wide, 42 cm of stroke).
- The air keeps its temperature. Real air gets warm when it is squeezed quickly.
- One dot stands for the same amount of air everywhere. The real particles are far too small and too many, and never stand still.
- In the hose and the foot the dots show the way, they are not counted.
- The tyre is drawn thick, without the thin tube inside, and keeps its volume.
- The clothes peg would be too weak for a real hose.

## Not checked

- Why the cuff lets air pass on the way up: this follows from its shape, the sources found did not say it.
- 1.2 litres for a 12 inch tyre (worked out from its size), 300 newton for the hand, 120 newton on the wheel, the green part of the dial.
