# Kühlschrank: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| The refrigerant boils in the evaporator at low pressure and takes heat from the inside. The compressor presses the gas together, it gets hot, and gives its heat to the kitchen in the condenser at the back | [Danfoss](https://www.danfoss.com/de-de/about-danfoss/our-businesses/cooling/the-fridge-how-it-works/), [Vattenfall](https://www.vattenfall.de/infowelt-energie/strom-ratgeber/wie-funktioniert-ein-kuehlschrank), [Lernhelfer](https://www.lernhelfer.de/schuelerlexikon/physik/artikel/kuehlschrank) |
| A thin capillary tube lowers the pressure in front of the evaporator | same |
| A thermostat switches the compressor on and off. With the door shut it runs about a quarter of the time | [report for the Swiss energy office](https://www.newsd.admin.ch/newsd/message/attachments/20716.pdf) |
| An open fridge warms the kitchen: more heat comes out at the back than is taken in at the front | [wissen.de](https://www.wissen.de/was-heissen-tagen-garantiert-nicht-hilft), [infranken.de](https://www.infranken.de/ratgeber/kuehlschrank-klimaanlage-hitze-temperaturen-abkuehlung-experiment-art-5716450) |

## Not checked against a source yet

- 7 degrees as a good temperature, the coldest shelf, which vegetables do not belong in a fridge, how to cool down soup.
- Temperatures of the pipes (cold about -15, warm about 45 degrees), 2.2 units of heat carried for each unit of electricity, switching at 7 and 4 degrees.
- About 50 strokes a second, inside width of the capillary, all sizes, how much heat walls and an open door let through.
- That compressors are welded shut and that the seal holds a magnet (common knowledge, not looked up).

## How the motion works

`motion.ts` keeps an account of the heat in joule: inside, soup, kitchen. Walls, door and soup let heat in according to the
difference in temperature. The compressor carries heat out, less when the pipes are colder, and its electricity turns into heat, too.
What the warm grid gives off is always what the cold pipe took in plus the electricity. So nobody tells the kitchen to get
warmer when the door stays open: it comes out of the account.

The beads in the pipes stand close together where the refrigerant is liquid and far apart where it is gas. Their colour is the temperature.

## Simplified

- One second of watching is two minutes. Without power it warms up six times faster still.
- The kitchen is tiny (it stores as much heat as 11 litres of water), so that its thermometer moves while somebody watches.
- The soup on the stool stays hot by magic, and its heat is not counted.
- Gas runs up to five times faster than liquid here. In reality the difference is far bigger. The compressor makes three turns a second.
- The whole inside has one temperature. In a real fridge it is coldest at the bottom and warmest in the door.
- The capillary is drawn thicker than it is. In many fridges it lies soldered to the suction pipe, and the evaporator is hidden behind the
  back wall. The filter dryer is left out.
- The compressor has no valves and no springs here.
- Heat is drawn as orange clouds. Real heat cannot be seen.
