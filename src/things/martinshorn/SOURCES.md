# Martinshorn: sources and simplifications

## Checked

| Claim | Source |
| --- | --- |
| Compressed air is led through a valve system in turn to horns that are tuned in pairs a little apart from each other. One horn for each tone. Other kinds: electric horns that a relay switches, and loudspeakers | [Wikipedia, Folgetonhorn](https://de.wikipedia.org/wiki/Folgetonhorn) (page read) |
| The tones must lie between 360 and 630 Hz and make a pure fourth, for example a' and d'' (440 and 587 Hz) | the same page, on DIN 14610 |
| Air passes through a narrow gap between a nozzle and a round diaphragm. Pressure bends the diaphragm away, the air escapes, the pressure falls, the diaphragm closes again. One such cycle is one vibration of the tone | [Wikipedia, Train horn](https://en.wikipedia.org/wiki/Train_horn) (first half of the page read) |
| The longer the horn, the lower the pitch. The bell passes the vibration on to the air better and so makes it louder | [Wikipedia, Air horn](https://en.wikipedia.org/wiki/Air_horn) (page read) |

The diaphragm is described for the horns of trains and lorries. That the horns of German emergency vehicles work the same way
is likely, but no source was found that says so. The German page counts them as reed instruments in its categories.

## Calculated, not looked up

- Length of the trumpets: a cone sounds with half a wave, so 343 / (2 x 440) m, less 0.6 times the radius of the opening.
  That gives 35 and 26 cm. No data sheet of a real horn was found. In a real one the diaphragm has a say as well.
- Waves in the air: 343 / 440 = 78 cm and 58 cm.

## Not checked against a source yet

- Four tones of three quarters of a second each, in the order low, high, low, high.
- Difference of the two horns of a pair (3 Hz), size of the opening and of the discs, size of the pump.
- That the pump only runs while a tone sounds, and that its air goes straight to the valves without a tank.
- Size of the eardrum ("about as big as a small fingernail"), vocal cords, magnets in door openers.

## How the motion works

`motion.ts` holds the tones that are still to come. The valve of the tone opens, the pressure rises in its two horns, and above
a third of the full pressure the disc begins to beat. The disc touches its seat once in every swing. What the disc does is
remembered (`Echo`), and every dot of air and the skin of the drum look up what left the horn as long ago as the sound
needs to reach them. So the waves, their distance and the hopping of the rice all follow from the disc.
The rice falls as fast as in real life.

The sound itself is made in `src/engine/sound.ts` from the real pitches of the two horns that are blowing. It is not a recording.

## Simplified

- The trembling is shown 100 times slower than it is. The tone you hear has its real pitch.
- The waves in the air lie 6 times closer together than they should, or not even one would fit into the picture.
- The discs and the skin bend much further than real ones. The rice hops higher.
- The dots of air sway along the way of the sound only. The slow stream of used air out of the trumpets is not shown.
- The pump turns about ten times slower than a real one.
- The two pairs stand one above the other. On a car all four lie flat side by side.
- The snail makes everything slower, but not the tone lower.
- On the ride nothing is heard.
