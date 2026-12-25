# Toaster: facts and their sources

Read as search results on 24 Dec 2026, not as complete pages.

| Fact | Source |
| --- | --- |
| Pressing the lever closes the circuit. An electromagnet then holds the sled down | [HowStuffWorks](https://home.howstuffworks.com/toaster3.htm), [How It Works](https://www.howitworksdaily.com/how-do-toasters-work/) |
| A capacitor fills up through a resistor. At a certain voltage the magnet is switched off. The knob changes the resistor | [HowStuffWorks](https://electronics.howstuffworks.com/toaster4.htm), [NZASE](https://nzase.org.nz/wp-content/uploads/2025/10/NZASE-Background-Article-Toaster.pdf) |
| Simpler toasters use a strip of two metals that bends in the heat | [iFixit](https://www.ifixit.com/Guide/2---toasters---how-do-they-work/132261) |
| Heating wire of nickel and chromium, wound on sheets of mica. Iron would rust quickly. The bread is heated by radiation | [HowStuffWorks](https://home.howstuffworks.com/toaster.htm), [Explain that Stuff](https://explainthatstuff.com/electrictoasters.html) |
| The switch cuts both wires (two poles). Heating, board and magnet are switched on together | [iFixit](https://www.ifixit.com/Guide/Schieber+bleibt+nicht+unten+-+Reparatur/127715) |
| Once the magnet lets go, a stretched spring pulls the sled up | [HowStuffWorks](https://home.howstuffworks.com/toaster3.htm), [selbst.de](https://www.selbst.de/toaster-reparieren-72168.html) |

## Calculated

- **Timer**: `1 - e^(-t / RC)` with 470 microfarad and 190 to 390 kiloohm. It switches at 63 percent, after 89 to 183 seconds.
- **Wire**: 900 watts go in, the wire radiates with the fourth power of its temperature (Stefan-Boltzmann). It settles at about 800 degrees.
- **Bread**: 45 percent of the heat reach it. The outer two millimetres first lose their water and stay at 100 degrees until it is gone.
  Then they get hotter and brown faster and faster. White, golden and dark along the knob are a result of this, not a list of pictures.
- **Jump**: spring (6.4 newtons at the bottom, 3.6 at the top) against weight, friction and brake. The sled arrives with about 1.1 metres a second,
  the bread flies on alone and rises about six centimetres. This runs in real time.
- **Spring**: always exactly as long as the way from its hook to the sled, about three times as long at the bottom.

## Simplified

- All that takes minutes runs **twelve times as fast**: heating, browning, timer, cooling.
- The capacitor is made of glass and fills with yellow. In reality it is a closed metal can. The text says so.
- The yellow dots run in one direction. In the wall socket the current changes its direction fifty times a second. The text says so.
- Only one of the two wires is switched, and only one of the two heating sheets is wired. A real switch has two poles. The text says so for the switch.
- The magnet carries the full number of a few windings, a real one has hundreds of a much thinner wire.
- The lever can only be pressed while "Anmachen" is on, which stands for the plug in the wall.
- The ride takes only the first of nine turns of the heating wire.

## Unchecked

- That board and magnet are fed from a tap on the heating wire: I know it from cheap toasters, but none of the results above says it for this kind.
- Force of spring and magnet, weight of the sled, share of the heat that reaches the bread, depth and water of the crust, speed of browning:
  chosen so that times and colours fit a real toaster.
- "Zu dunkler Toast ist nicht gesund": general advice about acrylamide in burnt bread, not looked up again.
