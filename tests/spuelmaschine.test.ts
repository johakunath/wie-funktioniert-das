import { describe, expect, it } from 'vitest';
import * as M from '../src/things/spuelmaschine/motion';

const run = (w: M.Washer, seconds: number, each?: () => void): void => {
  for (let i = 0; i < seconds * 60; i++) {
    w.step(1 / 60);
    each?.();
  }
};
const rpm = (w: number): number => (w * 60) / 2 / Math.PI;

describe('spuelmaschine', () => {
  it('turns its arms only by the water that is thrown back', () => {
    for (const arm of M.ARMS) {
      expect(M.torque(arm, M.PUMP, 0)).toBeGreaterThan(0);
      // Straight nozzles would not turn it.
      expect(M.torque({ ...arm, nozzles: arm.nozzles.map((n) => ({ ...n, lean: 0 })) }, M.PUMP, 0)).toBe(0);
      // And the faster it goes, the less is left.
      expect(M.torque(arm, M.PUMP, 3)).toBeLessThan(M.torque(arm, M.PUMP, 0));
    }
  });

  it('settles at a speed that is right for a spray arm, and stops when the pump stops', () => {
    const w = new M.Washer();
    w.on = true;
    w.power = 1;
    run(w, 8);
    for (const arm of w.arms) {
      expect(rpm(arm.w)).toBeGreaterThan(20);
      expect(rpm(arm.w)).toBeLessThan(60);
    }
    const fast = w.arms[0].w;
    w.power = 0.6;
    run(w, 8);
    expect(w.arms[0].w).toBeLessThan(fast);
    w.on = false;
    run(w, 20);
    expect([w.calm, w.left]).toEqual([true, M.WATER]);
  });

  it('shoots as high as the speed of the water allows', () => {
    expect(M.reaches(M.ARMS[0], M.PUMP)).toBeGreaterThan(M.PLATE.y + M.PLATE.r);
    expect(M.reaches(M.ARMS[0], 0.35 * M.PUMP)).toBeLessThan(M.PLATE.y);
    const n = M.ARMS[0].nozzles[1];
    const t = M.rise(M.ARMS[0], n, M.PUMP, 40);
    expect(M.jetAt(M.ARMS[0], n, M.PUMP, 0, 0, t)[1]).toBeCloseTo(40, 3);
  });

  it('cleans only where a jet really arrives', () => {
    const arm = M.ARMS[0];
    const slanted = { ...arm, nozzles: arm.nozzles.filter((n) => n.lean > 0.2) };
    for (const flow of [0.4, 0.5, 0.6].map((p) => p * M.PUMP))
      for (const n of slanted.nozzles) {
        const top = M.reaches(arm, flow, n.lean);
        const [x, y, z] = M.jetAt(arm, n, flow, 0, 0, M.rise(arm, n, flow));
        expect(y).toBeCloseTo(top, 3);
        expect(M.hits(slanted, flow, 0, 0, x, top - 0.1, z)).toBeGreaterThan(0.9);
        // A straight jet would still get here, a slanted one does not.
        expect(M.reaches(arm, flow)).toBeGreaterThan(top + 0.5);
        expect(M.hits(slanted, flow, 0, 0, x, top + 0.5, z)).toBe(0);
      }
  });

  it('washes everything clean with a turning arm', () => {
    const w = new M.Washer();
    w.on = true;
    run(w, 6);
    expect(w.clean).toBeGreaterThan(0.1);
    expect(w.clean).toBeLessThan(0.95);
    run(w, 34);
    expect(w.clean).toBe(1);
  });

  it('leaves most plates dirty when the arm is stuck', () => {
    const w = new M.Washer();
    w.trouble(true);
    w.on = true;
    run(w, 40);
    expect(w.blocked).toBe(true);
    const dirty = w.dirt.filter((d) => d > 0.5).length;
    expect(dirty).toBeGreaterThan(0.5 * w.dirt.length);
    expect(dirty).toBeLessThan(0.95 * w.dirt.length);
    // The upper arm is free and does its work.
    expect(Math.max(...w.milk)).toBe(0);
    w.trouble(false);
    run(w, 40);
    expect(w.clean).toBe(1);
  });

  it('keeps the same water: what flies is missing in the pit', () => {
    const w = new M.Washer();
    const rest = M.levelOf(w.left).y;
    w.on = true;
    run(w, 5);
    expect(w.left).toBeLessThan(M.WATER);
    expect(w.left).toBeGreaterThan(600);
    expect(M.levelOf(w.left).y).toBeLessThan(rest);
    // Every drop passes the pump again and again.
    expect(w.gone / M.WATER).toBeGreaterThan(0.6);
  });

  it('stops at once when the door is opened', () => {
    const w = new M.Washer();
    w.on = true;
    run(w, 4);
    w.open = true;
    run(w, 1);
    expect(w.flow).toBe(0);
    w.open = false;
    run(w, 4);
    expect(w.flow).toBeGreaterThan(300);
  });
});
