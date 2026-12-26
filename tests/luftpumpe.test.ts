import { describe, expect, it } from 'vitest';
import * as M from '../src/things/luftpumpe/motion';

const run = (p: M.Pump, seconds: number, each?: () => void, dt = 1 / 60): void => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    p.step(dt);
    each?.();
  }
};
const stroke = (p: M.Pump, each?: () => void): void => {
  p.auto = 'up';
  run(p, 9, each);
};

describe('Luftpumpe: air can be squeezed', () => {
  it('puts one cylinder full of air into the tyre', () => {
    const p = new M.Pump();
    stroke(p);
    expect(p.calm).toBe(true);
    // The rest of squeezed air lifts the handle a little.
    expect(p.s).toBeLessThan(0.05);
    expect(p.tyre - M.TYRE).toBeGreaterThan(M.STROKE * 0.93);
    expect(p.tyre - M.TYRE).toBeLessThanOrEqual(M.STROKE);
  });
  it('makes no air and loses none', () => {
    const p = new M.Pump();
    const all = (): number => p.air + p.tyre - p.drawn;
    const before = all();
    for (let i = 0; i < 4; i++) stroke(p, () => expect(all()).toBeCloseTo(before, 9));
  });
  it('makes the tyre hard after some strokes, and gets harder to push', () => {
    const p = new M.Pump();
    let last = 0;
    for (let i = 0; i < 8; i++) {
      stroke(p);
      expect(p.inTyre).toBeGreaterThan(last);
      last = p.inTyre;
    }
    expect(p.inTyre).toBeGreaterThan(3);
    for (let i = 0; i < 12; i++) stroke(p);
    // No more than the weight of the grown-up can hold.
    expect(p.inTyre).toBeLessThan(1 + M.PUSH / (M.AREA * 10) + 0.01);
    expect(p.calm).toBe(true);
  });
  it('never lets the air back through the foot', () => {
    const p = new M.Pump();
    for (let i = 0; i < 3; i++) stroke(p);
    const { tyre } = p;
    p.hand = -1;
    run(p, 3, () => expect(p.tyre).toBe(tyre));
    expect(p.pressure).toBeCloseTo(1, 6);
  });
  it('springs back when the hose is shut', () => {
    const p = new M.Pump();
    p.hand = -1;
    run(p, 2);
    p.clamp(true);
    p.hand = 1;
    run(p, 3);
    expect(p.s).toBeGreaterThan(0.1);
    expect(p.s).toBeLessThan(0.3);
    expect(p.v).toBe(0);
    p.hand = 0;
    run(p, 9);
    expect(p.s).toBeGreaterThan(0.65);
    expect(p.calm).toBe(true);
  });
  it('lets the wheel sink in while it is soft', () => {
    expect(M.sinkAt(0)).toBe(M.WHEEL.sink);
    expect(M.sinkAt(0.3)).toBeLessThan(M.sinkAt(0.1));
    expect(M.sinkAt(2.5)).toBeLessThan(0.15);
  });
  it('lets the air out again, and runs the same at 20 pictures a second', () => {
    const ends = [1 / 60, 1 / 20].map((dt) => {
      const p = new M.Pump();
      p.auto = 'up';
      run(p, 5, undefined, dt);
      const end = p.inTyre;
      p.vent = true;
      run(p, 8, undefined, dt);
      expect(p.inTyre).toBeCloseTo(1, 1);
      expect(p.calm).toBe(true);
      return end;
    });
    expect(ends[0]).toBeCloseTo(ends[1], 2);
  });
});
