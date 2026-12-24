# Windrad: facts and their sources

Read as search results and page extracts on 24 Dec 2026, not as complete pages.

| Fact | Source |
| --- | --- |
| Rotor with hub, pitch system and three blades. Head with shaft, gearbox, generator and yaw system | [Description of the N133](https://uvp-verbund.de/documents-ige-ng/igc_sh/9604088d-0e23-4df0-a995-0eb4855d0505/3.1a_Technische-Beschreibung_N133-4.8.pdf), [EnBW](https://www.enbw.com/unternehmen/themen/windkraft/windkraftanlagen.html) |
| Some turbines work without a gearbox | [Renolit](https://www.renolit.com/fileadmin/Dilay/251029_Poster_PX_2.pdf), [E-126 EP4](https://www.ai.ch/themen/planen-und-bauen/raumplanung/richtplanung/richtplanaenderung-windenergie-honegg-oberfeld/ftw-simplelayout-filelistingblock/1-technische-beschreibung-wea-e-126-ep-4.pdf) |
| The first gear stage is nearly always planetary, because it stands the huge torque. Overall about 1:78 to 1:116 in two examples | [Renewable Energy Handbook 2016](https://issuu.com/wtwhmedia/docs/reh_2016_digital_issue_solar/36), [Wolfram SystemModeler](https://reference.wolfram.com/system-modeler/libraries/RotatingMachinery/RotatingMachinery.Examples.Gears.PlanetaryGears.WindTurbineGearBox.html) |
| Turns from 3 to 4.5 m/s on | [EnBW](https://www.enbw.com/unternehmen/themen/windkraft/warum-windraeder-stillstehen.html) |
| In a storm the blades are turned so that they offer little surface. Turning them also keeps the speed steady | [EnBW](https://www.enbw.com/unternehmen/eco-journal/windkraftanlagen.html) |
| Motors in the head turn it into the wind | [SWM](https://www.swm.de/unternehmen/magazin/energie/windkraftanlage-einfach-erklaert) |
| Blades are pulled round by lift, like the wing of a plane, and are twisted 10 to 20 degrees from root to tip | [Cornell](https://confluence.cornell.edu/download/attachments/262012983/Wind%20Turbine%20Blade%20Design.pdf?api=v2) |
| Tip 5 to 7 times as fast as the wind. At most 16/27 of the wind's energy can be taken | [arXiv 2504.18420](https://arxiv.org/pdf/2504.18420), [Rochester](https://www.sas.rochester.edu/chm/courses/chm286_486/ILSN_2025/L17-Wind_Power-2025b.pdf) |

## Calculated

- **Power** of the wind: `½ ρ A v³`, of which the rotor takes 40 percent. With 40 m blades and 12 m/s that is 2.1 megawatts, capped at 2.
  Twice the wind, eight times the power: 6 m/s light one house, 12 m/s all eight.
- **Head turned away**: only the part of the wind that comes from the front counts (cosine).
- **Speed**: the tip runs seven times as fast as the wind, up to 17 turns a minute (256 km/h).
- **Gears**: ring 48, planets 18, sun 12 give 1 + 48/12 = 5. Wheel 40 and pinion 10 give 4. Together 20. The angles of all wheels follow from
  the tooth counts, a test checks that the teeth fit into the gaps. The same goes for the yaw drives (60 and 12 teeth).

## Simplified

- **Tower and blades are far too short** (tower about 8 times, blades about 5 times). At true scale the inside would be a few millimetres wide.
  The text for adults says so. The power is calculated with the real 40 m.
- **Gearbox 1:20** instead of the usual 1:100: at 1700 turns a minute one would only see a blur. Slower generators with magnets are built too.
- Starting, stopping, yawing and turning the blades take seconds here, in reality up to minutes.
- The child turns the head by hand. In reality motors do it, which the text says.
- The rotor follows the wind with a delay, without the forces on every piece of the blade.
- The dots in the cable show how much current flows. In reality it runs back and forth.
- The transformer only stands there. Cables lie on the grass so that one can see them, and all lamps hang on one turbine without a grid.
- One dash of wind stands for a lot of air. Behind the rotor it goes on at 60 percent of its speed, a rough value.

## Unchecked

- Stop at 25 m/s and start again below 21 m/s: common values that I know, but found in none of the pages above.
- How far the blades turn between 12 and 25 m/s (up to 23.5 degrees), the weight of the rotor ("several ten tonnes"), "minutes for half a turn" of the head.
- "Well over a thousand households": 2 MW with about 2000 full-load hours are 4 million kWh a year, at 3000 to 4000 kWh per household.
