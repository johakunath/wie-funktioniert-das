# Klospülung: sources and simplifications

## Checked

| Claim | Source |
| --- | --- |
| Fill valve, float, flush valve and overflow, and how they work together | [Hausjournal, Aufbau eines Spülkastens](https://www.hausjournal.net/spuelkasten-aufbau) |
| Cisterns hold 6 to 12 litres; about 6 litres for a full and 3 for a short flush | [HaustechnikDialog, Spülkasten](https://www.haustechnikdialog.de/SHKwissen/2578/Spuelkasten) |
| Older models use 9 litres and more | [Hornbach, Toilettenspülung reparieren](https://www.hornbach.de/projekte/toilettenspuelung-reparieren-oder-austauschen/) |
| Standing water keeps sewer gas out, at least 50 mm deep | [HaustechnikDialog, Sperrwasser](https://www.haustechnikdialog.de/SHKwissen/1408/Sperrwasser) |

## How the motion works

`motion.ts` is a small water account: outflow by Torricelli, overflow and trap as weirs, and a float
arm whose angle opens the valve. `tests/klospuelung.test.ts` checks litres, seconds and the water seal.

## Simplified

- Filling runs three times as fast as in real life. The parent text says so. The flush itself is real time.
- Fill rate (9 litres a minute) and flow coefficients are plausible values, not measured ones.
- The cistern is deeper than usual, so that float and flush valve sit side by side.
- Ball float on an arm: an older design, chosen because the principle is easy to see.
- No siphon effect in the trap, no flush rim. The water enters at the back only.
- The lid is left out.
