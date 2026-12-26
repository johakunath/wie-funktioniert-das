# Rauchmelder: facts and simplifications

## Checked (read as search results, not the whole papers)

| Fact | Source |
| --- | --- |
| Lamp and light sensor are placed so that no light goes straight from one to the other; smoke throws light to the sensor | [DE2355784C2](https://patents.google.com/patent/DE2355784C2/en), [bauprofessor.de](https://www.bauprofessor.de/rauchmelder/), [Wikipedia: Smoke detector](https://en.wikipedia.org/wiki/Smoke_detector) |
| The chamber has many baffles that keep daylight out, and is called a labyrinth. The lamp is a pulsed infrared diode, some have a blue one as well. A little light always comes back from the walls | [EP2908298A1](https://patents.google.com/patent/EP2908298A1) |
| About 85 dB(A) at 3 m, a pulsing tone | [Gira manual](https://www.manualslib.com/manual/820076/Gira-1144-02.html?page=3) |
| On the ceiling, near the middle, at least 50 cm from walls and lamps, because the air hardly moves near walls. Not in kitchens. Test once a year, also with a battery for ten years | [ERGO](https://www.ergo.de/de/Ratgeber/zuhause/brandschutz/rauchmelder-installieren), [toom](https://toom.de/selbermachen/wohnen-haushalt/sicherheit/rauchmelder-anbringen/), [haustechnikdialog.de](https://www.haustechnikdialog.de/News/31677/Rauchmelder-richtig-auswaehlen-und-installieren?print=1) |

What the eye sees is counted from the grains that really are in the chamber at that moment. The alarm follows from that.
`tests/rauchmelder.test.ts` checks that no straight line leads from the lamp to the eye, or from outside into the chamber.

## Simplified

- Lamp, eye and beam stand upright in the cut. In many real ones they lie flat, side by side.
- The light is yellow. In reality it is infrared and unseen.
- It flashes every 0.9 seconds, and twice too much light is enough. Real ones wait several seconds to save the battery.
- The beam is drawn faintly even without smoke.
- The housing is drawn about one and a half times as big, higher than a real one, and the ceiling hangs low over the pan.
- The net against insects is missing.
- Smoke is a few hundred soft clouds, not billions of grains, and it drifts away by itself.
- Smoke and steam throw back the same amount of light. In reality this depends on the size of the grains.

## Not checked

- Pitch of the horn (3,100 Hz), length of the test tone, the angle of 38 degrees by which the light turns.
- That steam from a shower sets off an alarm, that a weak battery chirps, and that burnt food is one of the most common false alarms: common knowledge, no source read.
