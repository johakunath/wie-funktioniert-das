import { describe, expect, it } from 'vitest';
import { MARKS, phasesAt } from '../src/engine/opening';
import { Ride } from '../src/engine/ride';
import type { Station } from '../src/engine/types';

describe('the "Aufmachen" slider', () => {
  it('starts closed and ends pulled apart, in solid paint both times', () => {
    expect(phasesAt(0)).toEqual({ cut: 0, glass: 0, apart: 0 });
    expect(phasesAt(1)).toEqual({ cut: 1, glass: 0, apart: 1 });
  });
  it('is all glass and still in one piece at the middle mark', () => {
    expect(phasesAt(MARKS.glass)).toEqual({ cut: 1, glass: 1, apart: 0 });
  });
});

describe('the ride', () => {
  const stations = [0, 0.5, 1].map((at, i): Station => ({ at, title: `${i}`, text: 'Kurz.', view: [0, 0, -1] }));
  it('stops at every station, in order, and then ends', () => {
    const heard: number[] = [];
    const ride = new Ride(stations, (index) => heard.push(index));
    for (let t = 0; t < 60 && ride.playing; t += 0.05) ride.step(0.05);
    expect(heard).toEqual([0, 1, 2]);
    expect(ride.s).toBe(1);
  });
  it('can be dragged back by hand', () => {
    const ride = new Ride(stations, () => {});
    ride.scrub(0.7);
    expect(ride.index).toBe(1);
    ride.scrub(0.2);
    expect(ride.index).toBe(0);
    expect(ride.playing).toBe(false);
  });
});
