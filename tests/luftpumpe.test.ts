import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/luftpumpe/model';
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

describe('Luftpumpe: the ride', () => {
  it('moves the air from the cylinder into the tyre and loses none, forwards and backwards', () => {
    const all = M.volume(1) + 1.8;
    let last = 1.8;
    for (let i = 0; i <= 200; i++) {
      const now = M.stroke(1 - i / 200, true, 1.8);
      expect(now.air + now.tyre).toBeCloseTo(all, 9);
      expect(now.tyre).toBeGreaterThanOrEqual(last - 1e-9);
      last = now.tyre;
    }
    expect(last).toBeGreaterThan(2.1);
  });
  it('ends where the real strokes end', () => {
    const p = new M.Pump();
    p.tyre = 1.8;
    p.auto = 'up';
    run(p, 9);
    expect(p.tyre).toBeCloseTo(M.stroke(p.s, true, 1.8).tyre, 1);
  });
  it('has no jump on the way, also where the hose meets the valve of a tyre that has sunk in', () => {
    const model = create(new Kit());
    const at = (s: number): Vector3 => {
      model.ride!(s);
      return model.pathAt(s, new Vector3());
    };
    for (const s of [0.56, 0.66, 0.86]) expect(at(s - 1e-4).distanceTo(at(s + 1e-4)), String(s)).toBeLessThan(0.12);
  });
});
