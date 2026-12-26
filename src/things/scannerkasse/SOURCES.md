# Scannerkasse: facts and simplifications

## Checked

| Fact | Source |
| --- | --- |
| A laser diode shines on a turning wheel of mirrors, which draws the light over the stripes line by line; 200 to 1200 times a second in most scanners | [Wikipedia: Barcode reader](https://en.wikipedia.org/wiki/Barcode_reader) |
| Till scanners make many lines from one mirror wheel and several fixed mirrors; the packets are pushed over a hard window | same |
| "Dark bars in the barcode absorb light and white spaces reflect light"; a light sensor turns that into a changing current | same |
| Returning light often reaches the sensor over the mirror wheel | same |
| EAN-13: 95 fields of equal width, 7 for each digit, the first digit hides in the way the next six are written, last digit is a check digit | [Wikipedia: International Article Number](https://en.wikipedia.org/wiki/International_Article_Number) |
| Red stripes look white to a red laser. Good for stripes: black, dark brown, dark blue, dark green. Orange is fine as a background, so it is as bright as white | [GS1 Germany, print quality](https://orders.gs1.de/fileadmin/gs1/basis_informationen/strichcodequalitaet.pdf) (read as a search result, not the whole paper) |

The model writes and reads real EAN-13 numbers (`motion.ts`). The number on the screen is worked out from the light that comes back
from the stripes, not looked up. The worked example of Wikipedia (400638133393 gives check digit 1) is a test.

## Simplified

- One mirror after the other in 1.1 seconds. In reality several hundred in one second.
- One line instead of a net of many. So here the stripes have to lie across the beam.
- The light comes back through a lens of its own, not over the mirror wheel.
- The sweep on the screen is for us, a till does not show it.
- The room below the glass is much higher than in a real till, to show the way of the light. Seen from the side, a beam is visible only in dust.
- The stripes are printed at twice the usual size.
- A sledge holds the packet, in reality a hand does.
- The light is drawn in a pale orange red. Red as a colour means "cut open" in this app.

## Not checked

- How much light comes back: 90 percent from paper, 6 from black, 84 from orange. Plausible values without a source.
- 0.33 mm for the narrowest stripe and that twice the size is allowed: from memory.
- Pitch and length of the beep (2,700 Hz, 0.13 s), number of mirrors (8).
- Products, numbers and prices are made up. Numbers that begin with 2 are for use inside a shop (from memory).
