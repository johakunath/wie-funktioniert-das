# Reißverschluss: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| Every tooth is hook and hollow; inclined edges of the slider close, a wedge opens; the strips must enter at an angle | [HowStuffWorks, How zippers work](https://science.howstuffworks.com/innovation/everyday-innovations/zipper.htm/printable) |
| Y-shaped channel in the slider; teeth single or as a coil | [Wikipedia, Zipper](https://en.wikipedia.org/wiki/Zipper) |
| The slider changes the angle of the two tapes like a wedge | [FHNW, Reissverschluss](https://fhnw.ch/plattformen/verbindungstechnik-primarschule/wp-content/uploads/sites/112/2020/02/Reissverschluss.pdf) |
| Size 10 of moulded teeth is about 10 mm wide when closed | [Zipper Shipper, #10 molded plastic chain](https://zippershipper.com/products/10-molded-plastic-zipper-chain-by-the-yard) |
| A zip that opens again behind the slider usually has a worn slider | [Bergzeit, Reißverschluss reparieren](https://www.bergzeit.de/magazin/reissverschluss-reparieren-so-behebst-du-die-gangigsten-defekte/) |

## Not checked against a source yet

- Distance from tooth to tooth (4 mm on each side), exact outline of the teeth, bend and angle inside the slider.
- That the wedge joins the two plates of the slider (known from looking at sliders).
- That the pin of a jacket zip has to sit right at the bottom of the box.

## How the motion works

`motion.ts` treats each tape as a line that keeps its length: straight below the slider, a bend of 15 mm radius inside it,
then past the wedge at 30 degrees. The teeth sit on it at fixed places. Nothing pushes them apart by hand:
in the bend they stand like a fan, and `tests/reissverschluss.test.ts` checks that no tooth touches another there,
while in the straight part the heads catch as soon as the tapes are pulled apart.
Walls and wedge of the slider are drawn from the same line, so the channel fits the teeth.

## Simplified

- Yellow and white teeth, so that both rows can be told apart. Real rows have the same colour.
- Teeth are flat plates. Real ones also have a groove or a bump that stops them from slipping forwards.
- Teeth, tape and slider are rigid and have a little more play than in real life.
- Box and pin at the bottom stay joined.
- Without the wedge the slider keeps its two plates, in real life it would fall apart.
- The jerk at the jacket is an animation of half a second. The way it gives, 0.4 mm between the rows, is the play that the teeth have.
