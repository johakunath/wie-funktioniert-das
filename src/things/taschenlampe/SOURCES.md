# Taschenlampe: sources and simplifications

## Checked

| Claim | Source |
| --- | --- |
| D cell (LR20): 34.2 mm wide, 61.5 mm long, 1.5 V, zinc and manganese dioxide | [Panasonic LR20XW](https://energy.panasonic.com/ap/business/products/dry/models/LR20XW), [Energizer LR20](https://data.energizer.com/pdfs/lr20ult_ceu.pdf) |
| Internal resistance of a fresh D cell 0.15 to 0.3 ohms | [Energizer LR20](https://data.energizer.com/pdfs/lr20ult_ceu.pdf) |
| Filament of tungsten because of its high melting point; bulbs for torches run on 1.5 to 6 V | [Lernhelfer, Glühlampen](https://www.lernhelfer.de/index.php/schuelerlexikon/physik/artikel/gluehlampen) |
| A cold filament has about 15 times less resistance than a hot one | [Lighting for Electricians, Tungsten Filament Lamps](https://pressbooks.bccampus.ca/lightingforelectricians/chapter/incandescent/) |
| Electrons in a copper wire drift by a fraction of a millimetre up to millimetres per second | [Lernhelfer, Leitung in Metallen](https://www.lernhelfer.de/schuelerlexikon/physik-abitur/artikel/leitung-metallen), [DESY, Ströme](https://www.desy.de/~schleper/lehre/physik2/WS2006_07/V_Stroeme.pdf) |

Calculated, not looked up: 2.5 V and 0.3 A make 8.3 ohms and 0.75 W. A tungsten wire with that resistance is about
8 mm long and 0.03 mm thick, weighs 0.1 mg and is hot within a tenth of a second.

## Not checked against a source yet

- Resistance of tungsten grows with temperature to the power of 1.2. It fits the factor 15 above.
- Temperature of the wire (2500 K, about 2200 °C). Household bulbs run hotter, small torch bulbs differ.
- The inside of the battery (can, ring, fleece, paste, nail) is from general knowledge of alkaline cells.

## How the motion works

`motion.ts` asks four places whether they touch: switch, lid, paper, apart. Only if all of them do, power flows.
Battery voltage and the resistance of the wire give the current, current and radiation give the temperature of the
wire, and the temperature gives the light. So the bulb takes a moment to come on and to go dark, best seen in slow
motion. `tests/taschenlampe.test.ts` checks the circle and the bulb.

## Simplified

- A bulb instead of an LED, because its two connections and the path between them can be seen. The parent text says so.
- The yellow beads are electrons, far too few and far too fast. They run from minus to plus outside the battery,
  the way electrons really move. Inside the battery ions do the work; the beads just go through.
- The filament is drawn about ten times too thick, and as a single coil. The paper is thicker than paper.
- No detent in the switch, so that the moment of contact can be found slowly. It switches on towards the lid,
  because the control on the screen then moves the same way.
- The strip is as wide as a finger nail and has no rivets. The thread of lid and head is not drawn.
- Batteries never run down.
