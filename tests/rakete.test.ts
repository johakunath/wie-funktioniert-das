import { describe, expect, it } from 'vitest';
import * as M from '../src/things/rakete/motion';

const run = (s: M.Flight, seconds: number, slide: number, watch: (s: M.Flight) => boolean | void = () => {}): M.Flight => {
  for (let i = 0; i < seconds * 60; i++) {
    s = M.step(s, 1 / 60, slide);
    if (watch(s)) break;
  }
  return s;
};

describe('engine', () => {
  it('has the published push on the ground and in space, from one size of nozzle', () => {
    expect(M.thrust(1, 1, 0) / 1000).toBeCloseTo(6770, -1);
    expect(M.thrust(1, 1, 1e6) / 1000).toBeCloseTo(7770, -1);
    expect((M.FIRST.exit / M.FIRST.throat) ** 2).toBeCloseTo(16, 1);
  });
  it('pushes more the more gas goes down, and not at all when it is off', () => {
    expect(M.thrust(1, 0.9, 0)).toBeGreaterThan(M.thrust(1, 0.6, 0));
    expect(M.thrust(1, 0, 0)).toBe(0);
  });
});

describe('tanks', () => {
  it('hold what the engine needs, with a little air on top', () => {
    for (const fuel of [M.FIRST.fuel, M.SECOND.fuel])
      for (const v of Object.values(M.cubic(fuel))) {
        const high = M.tall(v);
        expect(M.volume(high, high)).toBeCloseTo(v * 1.03, 4);
        const level = M.levelOf(v, high);
        expect(M.volume(level, high)).toBeCloseTo(v, 2);
        expect(level).toBeLessThan(high);
      }
  });
  it('are widest in the barrel and closed at the ends', () => {
    expect(M.wide(3, 6)).toBe(M.INSIDE);
    expect(M.wide(0, 6)).toBe(0);
    expect(M.wide(6, 6)).toBeCloseTo(0, 5);
  });
});

describe('flight', () => {
  it('stands while the push is smaller than the weight, and lifts when it is bigger', () => {
    const half = run(M.parked(), 3, 0.6);
    expect(half.h).toBe(0);
    expect(half.fuel[0]).toBeLessThan(M.FIRST.fuel);
    const full = run(M.parked(), 3, 1);
    expect(full.h).toBeGreaterThan(3);
    expect(M.push(full)).toBeGreaterThan(M.mass(full) * M.G);
  });
  it('gets faster and faster while the tank empties, until it is empty far up', () => {
    let v = 0;
    const s = run(M.parked(), 60, 1, (x) => {
      if (x.fuel[0] > 0) {
        expect(x.v).toBeGreaterThanOrEqual(v);
        v = x.v;
      }
      return x.fuel[0] === 0;
    });
    expect(s.h).toBeGreaterThan(60_000);
    expect(s.h).toBeLessThan(200_000);
    expect(s.v).toBeGreaterThan(1500);
  });
  it('drops the empty stage, opens the nose and lets the satellite go', () => {
    let s = run(M.parked(), 60, 1, (x) => x.fuel[0] === 0);
    const before = M.mass(s);
    s = M.step(s, 1 / 60, 1, true);
    expect(s.stage).toBe(2);
    expect(before - M.mass(s)).toBeCloseTo(M.FIRST.dry, -1);
    let gap = 0;
    s = run(s, 80, 1, (x) => {
      expect(x.gap).toBeGreaterThanOrEqual(gap);
      gap = x.gap;
      return x.free >= 4;
    });
    expect(s.open).toBeGreaterThan(2);
    expect(s.free).toBe(4);
    expect(s.h).toBeGreaterThan(M.SPACE);
    // Then it rests.
    expect(M.step(s, 1 / 60, 1)).toEqual(s);
    expect(M.step(s, 1 / 60, 0)).toEqual(M.parked());
  });
  it('does not split on the ground', () => {
    expect(M.step(M.parked(), 1 / 60, 1, true).stage).toBe(1);
  });
  it('comes back softly when the gas is taken away, and is filled up again', () => {
    let s = run(M.parked(), 8, 1);
    expect(s.h).toBeGreaterThan(50);
    let landing = 0;
    s = run(s, 60, 0, (x) => {
      if (x.h > 0) landing = x.v;
      return x.h === 0;
    });
    expect(s.h).toBe(0);
    expect(landing).toBeGreaterThan(-3);
    s = run(s, 4, 0);
    expect(s).toEqual(M.parked());
  });
  it('comes back even with an empty tank and nobody at the controls', () => {
    const s = run(M.parked(), 200, 1, (x) => x.fuel[0] === 0 && x.h === 0);
    expect(s.h).toBe(0);
    expect(M.step(s, 1 / 60, 1).h).toBe(0);
  });
  it('with a block of lead: burns first, and lifts only when it has become light enough', () => {
    const heavy = M.parked(true);
    expect(M.mass(heavy) * M.G).toBeGreaterThan(M.thrust(1, 1, 0));
    let waited = 0;
    const s = run(heavy, 20, 1, (x) => {
      waited += 1 / 60;
      return x.h > 0;
    });
    expect(s.h).toBeGreaterThan(0);
    expect(waited).toBeGreaterThan(2);
    expect(waited).toBeLessThan(7);
    // The block fits under the nose.
    expect(Math.cbrt(M.LOAD.lead / M.DENSE.lead)).toBeLessThan(3);
  });
  it('with the lead: burns the same fuel and lifts at the same moment on a slow tablet', () => {
    const lift = (rate: number): number => {
      let s = M.parked(true);
      let i = 0;
      for (; i < 20 * rate && s.h <= 0; i++) s = M.step(s, 1 / rate, 1);
      return i / rate;
    };
    const quick = lift(60);
    expect(quick).toBeGreaterThan(2);
    for (const rate of [30, 20]) expect(Math.abs(lift(rate) - quick), `${rate} pictures`).toBeLessThan(0.15);
  });
  it('is the same with few or many pictures a second', () => {
    const a = run(M.parked(), 10, 1);
    let b = M.parked();
    for (let i = 0; i < 200; i++) b = M.step(b, 0.05, 1);
    expect(Math.abs(b.h / a.h - 1)).toBeLessThan(0.06);
  });
  it('shows ten times the height one step further up the scale', () => {
    expect(M.scale(0)).toBe(0);
    expect(M.scale(1e6)).toBeCloseTo(1, 3);
    expect(M.scale(1e5) - M.scale(1e4)).toBeCloseTo(0.2, 3);
  });
});
