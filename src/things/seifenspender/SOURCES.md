# Seifenspender: facts and simplifications

## Checked (read as search results, not the whole papers)

| Fact | Source |
| --- | --- |
| Head, hollow rod, piston, spring, ball, dip tube down to the bottom. Pressing squeezes the spring, letting go lifts the piston, that draws soap up, and the ball keeps it from running back | [O.Berk: What's inside a lotion pump](https://www.oberk.com/packaging-crash-course/whats-inside-a-lotion-pump), [US5401148](https://patents.google.com/patent/US5401148) |
| Usual output 0.5 to 4 cc for one push. A new or empty pump needs some pushes before anything comes | O.Berk, same page |
| Spring and ball of stainless steel in the pumps of soap dispensers | [vergleich.org](https://www.vergleich.org/seifenspender/) |

`motion.ts` keeps count of every bit of soap and air in the bottle, pipe, chamber, rod and spout. The tests check that nothing gets lost, that
one push gives exactly one chamber full, and that nothing comes out without the first ball.

## Simplified

- The pump is drawn about twice as big as a real one, and the chamber holds much more than a real one.
- Two steel balls. In many pumps the upper valve is a second ball, in others the piston itself slides open a little, or the ball is made of glass or plastic.
- In many dispensers the spring stands outside the soap, so that it does not rust.
- Soap flows as fast as the piston moves. Real soap is thick and slows the piston down.
- In an empty bottle the pump sucks only air. In reality soap and air come mixed for a while.
- The dish has slots, so that one can pump for ever.

## Not checked

- Where the air hole sits, sizes of the balls, strength of the spring.
