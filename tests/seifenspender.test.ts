import { describe, expect, it } from 'vitest';
import * as M from '../src/things/seifenspender/motion';

const run = (p: M.Pump, seconds: number, each?: () => void, dt = 1 / 60): void => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    p.step(dt);
    each?.();
  }
};
const press = (p: M.Pump, each?: () => void): void => {
  p.hand = 1;
  run(p, 0.8, each);
  p.hand = 0;
  run(p, 1.8, each);
};
const bottle = Math.PI * (M.BOTTLE.inner ** 2 - 1.2 ** 2);
const all = (p: M.Pump): number => p.level * bottle + p.pipe.soap + p.rod.soap + p.spout.soap + p.soap + p.out;

describe('Seifenspender: two balls', () => {
  it('gives one chamber full of soap for one push', () => {
    const p = new M.Pump();
    press(p);
    expect(p.out).toBeCloseTo(M.STROKE, 3);
    expect(p.level).toBeCloseTo(M.BOTTLE.full * 0.8 - M.STROKE / bottle, 3);
  });
  it('loses no soap on the way', () => {
    const p = new M.Pump();
    const before = all(p);
    for (let i = 0; i < 5; i++) press(p, () => expect(all(p)).toBeCloseTo(before, 6));
    p.missing = true;
    for (let i = 0; i < 3; i++) press(p, () => expect(all(p)).toBeCloseTo(before, 6));
  });
  it('never has both balls lifted for long: one is shut while the other is open', () => {
    const p = new M.Pump();
    press(p, () => expect(Math.min(p.first, p.second)).toBe(0));
    p.hand = 1;
    run(p, 0.2);
    expect([p.first, p.second]).toEqual([0, 1]);
    run(p, 0.6);
    p.hand = 0;
    run(p, 0.4);
    expect([p.first, p.second]).toEqual([1, 0]);
  });
  it('gives soap on the way down only', () => {
    const p = new M.Pump();
    p.hand = 1;
    run(p, 0.8);
    const { out } = p;
    p.hand = 0;
    run(p, 2, () => expect(p.pours).toBe(0));
    expect(p.out).toBe(out);
  });
  it('gives nothing without the first ball: the soap goes back', () => {
    const p = new M.Pump();
    p.missing = true;
    const { level } = p;
    press(p);
    press(p);
    expect(p.out).toBe(0);
    expect(p.level).toBeCloseTo(level, 6);
  });
  it('sucks air from an empty bottle and spits, and needs some pushes after a refill', () => {
    const p = new M.Pump();
    p.level = 0.5;
    for (let i = 0; i < 5; i++) press(p);
    // The piston does not reach the bottom, so a rest of soap stays in the chamber.
    expect(p.air).toBeCloseTo(M.STROKE, 3);
    expect(p.soap).toBeCloseTo(M.room(1), 3);
    expect(p.level).toBeCloseTo(0.5, 6);
    const { out } = p;
    press(p);
    expect(p.out).toBeCloseTo(out, 6);
    p.level = 10;
    let pushes = 0;
    while (p.out < out + 1e-6 && pushes < 9) press(p), pushes++;
    expect(pushes).toBeGreaterThan(1);
    expect(pushes).toBeLessThan(6);
  });
  it('holds as much in a chamber as the drawing says', () => {
    expect(M.room(0) - M.room(1)).toBeCloseTo(M.STROKE, 9);
    expect(M.room(1)).toBeGreaterThan(0);
  });
  it('comes to rest, and runs the same at 20 pictures a second', () => {
    const p = new M.Pump();
    press(p);
    run(p, 20);
    expect(p.calm).toBe(true);
    const q = new M.Pump();
    q.hand = 1;
    run(q, 0.3, undefined, 1 / 20);
    const r = new M.Pump();
    r.hand = 1;
    run(r, 0.3);
    expect(q.out).toBeCloseTo(r.out, 3);
  });
});
