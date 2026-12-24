import { describe, expect, it } from 'vitest';
import * as M from '../src/things/kuehlschrank/motion';

const HAND: M.Hand = { power: true, door: 0, pot: false };
const run = (s: M.Fridge, seconds: number, hand: Partial<M.Hand> = {}, watch: (s: M.Fridge) => void = () => {}, rate = 60): M.Fridge => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, { ...HAND, ...hand });
    watch(s);
  }
  return s;
};

describe('cooling', () => {
  it('starts when it is plugged in and stops when it is cold enough', () => {
    let coldest = 99;
    const s = run(M.parked(), 30, {}, (f) => (coldest = Math.min(coldest, f.inside)));
    expect(s.inside).toBeLessThan(M.SWITCH.on + 0.5);
    expect(coldest).toBeGreaterThan(M.SWITCH.off - 0.6);
  });
  it('rests most of the time once it is cold', () => {
    let [on, all] = [0, 0];
    run(run(M.parked(), 30), 60, {}, (f) => {
      all++;
      if (f.on) on++;
    });
    expect(on / all).toBeGreaterThan(0.05);
    expect(on / all).toBeLessThan(0.45);
  });
  it('makes one pipe colder than the food and the other warmer than the kitchen', () => {
    const s = run(M.parked(), 6);
    expect(s.cold).toBeLessThan(s.inside - 15);
    expect(s.warm).toBeGreaterThan(s.kitchen + 15);
  });
  it('gives off exactly what it took in plus the electricity', () => {
    const s = run(run(M.parked(), 20), 20, { door: 1 });
    expect(s.taken).toBeGreaterThan(100_000);
    expect(s.given).toBeCloseTo(s.taken + s.used, 3);
    expect(s.taken / s.used).toBeCloseTo(M.GAIN, 6);
  });
  it('drifts back to the warmth of the room without power', () => {
    const s = run(run(M.parked(), 20), 60, { power: false });
    expect(s.speed).toBe(0);
    expect(Math.abs(s.inside - M.KITCHEN)).toBeLessThan(0.5);
  });
});

describe('door', () => {
  it('left open: the compressor never stops and the kitchen gets warmer than with the door shut', () => {
    const start = run(M.parked(), 20);
    let stops = 0;
    const open = run(run(start, 5, { door: 1 }), 40, { door: 1 }, (f) => {
      if (!f.on) stops++;
    });
    const shut = run(start, 45);
    expect(stops).toBe(0);
    expect(open.inside).toBeGreaterThan(12);
    expect(open.kitchen).toBeGreaterThan(shut.kitchen + 2);
  });
  it('switches the lamp', () => {
    expect(M.lamp({ ...M.parked(), door: 0 }, true)).toBe(false);
    expect(M.lamp({ ...M.parked(), door: 0.5 }, true)).toBe(true);
    expect(M.lamp({ ...M.parked(), door: 0.5 }, false)).toBe(false);
  });
});

describe('soup', () => {
  it('goes in only through the open door, which closes again', () => {
    const s = run(run(M.parked(), 20), 4, { pot: true }, (f) => {
      if (f.pot > 0 && f.pot < 1) expect(f.door).toBeGreaterThanOrEqual(M.CLEAR);
    });
    expect(s.pot).toBe(1);
    expect(s.door).toBe(0);
  });
  it('warms the food next to it, until the heat has been carried out', () => {
    const start = run(M.parked(), 20);
    const soon = run(start, 8, { pot: true });
    expect(soon.inside).toBeGreaterThan(9);
    const late = run(soon, 80, { pot: true });
    expect(late.soup).toBeLessThan(20);
    expect(late.inside).toBeLessThan(8);
  });
  it('comes back hot, also when it is called back halfway', () => {
    const half = run(M.parked(), 1.3, { pot: true });
    expect(half.pot).toBeGreaterThan(0);
    expect(half.pot).toBeLessThan(1);
    const s = run(half, 5);
    expect(s.pot).toBe(0);
    expect(s.door).toBe(0);
    expect(s.soup).toBeCloseTo(M.HOT, 6);
  });
});

describe('refrigerant', () => {
  it('is gas from the end of the cold pipe to the start of the warm one, and liquid at its end', () => {
    expect(M.gas(M.WAY.cold)).toBeCloseTo(1, 6);
    expect(M.gas(0.51)).toBe(1);
    expect(M.gas(M.WAY.warm - 1e-9)).toBeCloseTo(0, 6);
    expect(M.gas(0.9999)).toBeCloseTo(M.gas(0), 2);
  });
  it('runs through every place once a round, faster where it is gas', () => {
    for (const s of [0.01, 0.2, 0.45, 0.7, 0.95]) expect(M.placeAt(M.shareAt(s))).toBeCloseTo(s, 5);
    const pace = (x: number): number => (M.placeAt(x + 0.005) - M.placeAt(x)) / 0.005;
    expect(pace(M.shareAt(0.45)) / pace(M.shareAt(0.92))).toBeCloseTo(M.FASTER, 0);
  });
});

it('ends up the same with few or many pictures a second', () => {
  const at = (rate: number): M.Fridge => run(run(M.parked(), 10, {}, undefined, rate), 6, { pot: true }, undefined, rate);
  const [few, many] = [at(12), at(60)];
  expect(Math.abs(few.inside - many.inside)).toBeLessThan(0.6);
  expect(Math.abs(few.kitchen - many.kitchen)).toBeLessThan(0.3);
});
