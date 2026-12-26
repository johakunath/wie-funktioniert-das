# Zapfsäule: facts and simplifications

## Checked (read as search results, not the whole papers)

| Fact | Source |
| --- | --- |
| A narrow place in the nozzle makes suction, a thin tube leads to a little hole near the tip. While the hole is free it draws air, when petrol covers it the valve shuts. No electricity | [auto motor und sport](https://www.auto-motor-und-sport.de/verkehr/unscheinbar-und-superwichtig-in-der-zapfpistole-das-geheimnis-des-kleinen-lochs/), [motorradonline.de](https://www.motorradonline.de/ratgeber/das-muessen-sie-beim-tanken-wissen-das-kann-das-kleine-loch-in-der-zapfpistole/) |
| Jet pump behind the valve, room with a membrane, tube to the sensing hole. The membrane moves towards the room with the suction and lets go of a catch | [AT274602B](https://patents.google.com/patent/AT274602B/de), [DE2362422A1](https://patents.google.com/patent/DE2362422A1/en) |
| Pump draws from the tank below ground, a piston meter drives a pulse generator, a computer counts litres and price | [EP0795515](https://data.epo.org/publication-server/rest/v1.2/patents/EP0795515NWA1/document.pdf) |
| Vapours of the car's tank are drawn back while filling | [EP0870728](https://data.epo.org/publication-server/rest/v1.2/patents/EP0870728NWA1/document.pdf) |

One newspaper summary says the suction "breaks down" when the hole is covered. The patents and the physics say the opposite: without air
coming in the suction above the membrane grows, and that lifts it. The model follows the patents.

`motion.ts` works out the suction from the flow (Bernoulli) and the level in the filler pipe, and the lift of the valve from the lever and its two
ends. The tests check that it shuts at every position of the lever, never while the hole is free, and works again after letting go.

## Simplified

- Pump and car are drawn much smaller than the nozzle.
- The narrow place sits behind the valve. In many nozzles it is a second small valve with a spring, so that the suction is also strong enough at small flows.
- Two balls hold the pin, often there are three. The membrane is oval so that it fits into the slim body.
- The meter has one double piston and no sliding valves, and the petrol flows evenly. Real ones have more pistons.
- The pump stops a few seconds after the petrol. A real one runs until the nozzle hangs in its place again.
- The bright dots move far slower than real petrol.
- The filler pipe holds half a litre up to the hole. A real tank has a vent, and foam often covers the hole earlier.
- Petrol is almost colourless.

## Not checked

- 40 litres in a minute, 50 litres in the tank, 0.5 litres for one turn of the meter, 50 slits, the width of the narrow place, the strength of the spring.
- That vane pumps are the usual kind, and that three balls are usual.
