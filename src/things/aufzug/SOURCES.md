# Aufzug: sources and simplifications

## Checked (as search results, pages not read in full)

| Claim | Source |
| --- | --- |
| Counterweight is the weight of the car plus mostly half of the load; at half load the drive only overcomes friction | [EP1880970](https://data.epo.org/publication-server/rest/v1.2/patents/EP1880970NWA2/document.pdf), [DE3629032A1](https://patents.google.com/patent/DE3629032A1/de) |
| The ropes hold on the wheel by friction; the pulls on both sides must stay within the limit of Euler and Eytelwein, or they slip | [US7178637](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7178637), [DE762995C](https://patents.google.com/patent/DE762995C/de) |
| 630 kg or 8 people, car 1.10 x 1.40 m, door 0.90 m, 1 m/s, pit 1 m | [TK Elevator, Schachtmaße](https://digital.brochure.tkelevator.com/de-at/brochure/eox-renew/schachtmasse/) |
| Governor: weights fly outwards, the wheel stops, its rope pulls the clamps, wedges grip the rails | [HowStuffWorks, How elevators work](https://science.howstuffworks.com/transport/engines-equipment/elevator5.htm) |
| Elisha Otis had the rope cut in New York in 1854 | [Wikipedia, Elisha Otis](https://en.wikipedia.org/wiki/Elisha_Otis), [ASME](https://www.asme.org/topics-resources/content/elisha-graves-otis) |

Calculated, not looked up: 315 kg to balance with a full car, 1330 kg without a counterweight, fall of less than 40 cm.

## Not checked against a source yet

- Empty car of 700 kg, friction 0.2 between rope and groove, acceleration 0.5 m/s².
- The governor grips at 1.15 m/s (15 % above normal speed, known as the usual lower limit).
- The clamps brake with 0.6 g and close after 5 cm.
- One rope alone could carry the car: from memory a steel rope of 8 mm breaks at about 3 tonnes.
- Springs close the brake and electricity opens it. The counterweight is secured as well as the car.

## How the motion works

`motion.ts` compares the pull at both ends of the ropes. The difference is what the motor has to do (gauge). The ratio
decides whether the ropes grip on the wheel or slip. Speed and doors follow from there: the car never drives with open doors
and starts braking so early that it stops exactly at the floor. In the experiment the car really falls: it gets faster,
the governor grips at 1.15 m/s, the car sinks on until the clamps are closed, then they brake.
`tests/aufzug.test.ts` checks all of this, with an empty and a full car.

## Simplified

- Two floors only, 2.40 m apart, and a low shaft, so that everything is big enough to see. The motor stands in a machine room
  above, as in older houses.
- The fall is shown five times slower than it is.
- In the experiment the motor can still be switched on, to show the slipping ropes. In real life the power goes off.
- Everybody weighs 75 kg, children too. The weight of the ropes is left out as long as the counterweight is there.
- The big gauge is an addition for understanding.
- The clamps move about twice as far as calculated, so that it can be seen. The wedges are bigger than real ones.
- Marks on the ropes, cable to the car, door drive and switches are added or left out for clarity.
