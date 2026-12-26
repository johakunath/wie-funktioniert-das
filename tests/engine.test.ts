import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MARKS, phasesAt } from '../src/engine/opening';
import { Ride, Smooth } from '../src/engine/ride';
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

describe('the drop where two pieces of a path do not meet', () => {
  const shown = (places: number[]): number[] => {
    const smooth = new Smooth();
    return places.map((x) => smooth.apply(new Vector3(x, 0, 0), 1 / 60).x);
  };
  const steps = (xs: number[]): number[] => xs.slice(1).map((x, i) => Math.abs(x - xs[i]));

  it('slides over a gap, and is where it belongs soon after', () => {
    const places = Array.from({ length: 120 }, (_, i) => i * 0.005 + (i > 40 ? 0.3 : 0));
    const seen = shown(places);
    expect(Math.max(...steps(places))).toBeGreaterThan(0.3);
    expect(Math.max(...steps(seen))).toBeLessThan(0.06);
    expect(seen[110]).toBeCloseTo(places[110], 9);
  });
  it('leaves a drop alone that is simply fast', () => {
    const places = Array.from({ length: 60 }, (_, i) => i * 0.2);
    shown(places)
      .slice(45)
      .forEach((x, i) => expect(x).toBeCloseTo(places[45 + i], 2));
  });
  it('stays where it is put by hand', () => {
    const smooth = new Smooth();
    smooth.apply(new Vector3(0, 0, 0), 1 / 60);
    smooth.reset();
    expect(smooth.apply(new Vector3(3, 0, 0), 0).x).toBe(3);
    expect(smooth.settled).toBe(true);
  });
});
