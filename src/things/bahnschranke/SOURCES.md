# Bahnschranke: facts and simplifications

## Checked (read as search results, not the whole papers)

| Fact | Source |
| --- | --- |
| Current runs from a battery through one rail, a relay and the other rail. The axles of a train short-circuit it, the relay drops and reports "occupied". Insulated joints divide the track into pieces. A broken rail or wire looks like a train, so a fault is safe | [Wikipedia: Track circuit](https://en.wikipedia.org/wiki/Track_circuit) |
| German railways use track circuits as well as axle counters: count in before the crossing, count out behind it | [Goethe-Institut, Kinderuni](https://lernen.goethe.de/kinderuni/pdf/kinderuni_skript_bahnschranke.pdf), [Uni Bonn / ULB](https://epflicht.ulb.uni-bonn.de/download/pdf/786699) |
| Barriers are red and white, a bell can announce that they come down, yellow is followed by red, and rail has priority | [EBO § 11](https://www.gesetze-im-internet.de/ebo/__11.html), [BayEBOA § 11](https://www.gesetze-bayern.de/Content/Document/BayEBOA-11), [StVO § 19](https://www.gesetze-im-internet.de/stvo_2013/__19.html) |

The currents in `motion.ts` follow the law of Ohm. `tests/bahnschranke.test.ts` checks that the barrier is down before the
train reaches the road, from both sides, and that it closes when the plug is pulled.

## Simplified

- One piece of track for both directions, and very short. In reality it begins hundreds of metres before the road, and there are extra
  switches so that the barrier opens as soon as the last car has passed.
- Battery, relay and wires are drawn far too big and lie in a hollow under the grass. In reality they are in a cabinet or hut.
- Today electronics often do the work of the relay.
- The second barrier has no wires. Both have the same drive.
- The gears have one step of 4 to 1. A real drive has a much larger ratio.
- The beads show where the current runs. They run faster with more current, but only by the square root, or they would be a blur.
- Real barriers wait longer after the yellow light and come down more slowly.
- Barriers and cross wear a softer red, because strong red means "cut open" in this app.

## Not checked

- Volt, ohm and ampere: plausible values. Pitch and pace of the bell. Weight of the counterweight.
- "Several hundred metres" to brake and to switch on: common knowledge, no source read.
- That railways have batteries for power cuts at crossings.
