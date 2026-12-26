# Waage: facts and simplifications

## Checked (read as search results, not the whole pages)

| Fact | Source |
| --- | --- |
| Four levers under the platform bring the weight together on a plate that sits on the main spring | [HowStuffWorks](https://home.howstuffworks.com/inside-scale.htm) |
| Levers of 1 to 12, so the spring only gets a twelfth of the force | same page |
| The platform rests on four arms, the plate sinks against a spring | [TH Nürnberg, lab report of students](https://git.efi.th-nuernberg.de/gitea/jacobsch98755/Praktika_Semester_4/raw/commit/cd161502a714fe6ec78bf04d45a943459b6d049a/Mechatronische%20Komponenten%20MK/VersuchTest/mainTest.pdf) |
| An angle turns "down" into "sideways" for a rack, the rack turns a small wheel under the dial | same report, rack and wheel also in [DE2327697](https://patents.google.com/patent/DE2327697A1/en) |
| A wheel that shifts the plate or the spring sets the dial to zero | same report |
| A dial that stands still with a pointer on the small wheel exists as well | [US5731548](https://patents.google.com/patent/US5731548) |

`motion.ts` calculates the levers from their real places: where the posts stand, where the platform presses, where one lever presses on the other.
The tests check that every corner is divided by twelve, that the dial shows the same wherever the weight stands, and ten kilograms more for each disc.

## Simplified

- The box is drawn about three times as high as a real one, so that one can look inside.
- The spring is pressed. In many scales it hangs and is pulled.
- The short lever makes a sixth and presses on the middle of the long one. Real scales use other lengths, the product is what counts.
- An iron disc of ten kilograms would be bigger.
- The discs do not make a noise, and the platform does not tilt.
- During the ride the light goes through one lever only. The force takes all four ways at once.

## Not checked

- That the place does not matter: no source found said it. It follows from the levers and is calculated.
- Way of the spring (19 mm at 100 kg), length of the angle lever, size of the small wheel.
- What children of four weigh (14 to 20 kg) is general knowledge, not looked up.
