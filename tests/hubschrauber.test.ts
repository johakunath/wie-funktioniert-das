import { describe, expect, it } from 'vitest';
import * as M from '../src/things/hubschrauber/motion';

const run = (h: M.Heli, seconds: number, each: () => void = () => {}): M.Heli => {
  for (let i = 0; i < seconds * 60; i++) {
    h.step(1 / 60);
    each();
  }
  return h;
};
const flying = (): M.Heli => {
  const h = new M.Heli();
  h.on = true;
  h.want = M.WAIT;
  return run(h, 14);
};
const WEIGHT = M.MASS * M.G;

describe('Hubschrauber', () => {
  it('gets the lift from the air it pushes down', () => {
    const v = M.wind(WEIGHT);
    // Mass of air per second, and it ends twice as fast as in the rotor.
    expect(1.225 * Math.PI * M.RADIUS ** 2 * v * 2 * v).toBeCloseTo(WEIGHT, 3);
    expect(v).toBeGreaterThan(5);
    expect(v).toBeLessThan(10);
    expect(M.liftOf(M.HOVER)).toBeCloseTo(WEIGHT, 0);
    expect((M.HOVER * 180) / Math.PI).toBeGreaterThan(4);
    expect((M.HOVER * 180) / Math.PI).toBeLessThan(10);
    // An engine for such a helicopter gives 150 to 180 kW.
    expect(M.power(WEIGHT) / 1000).toBeGreaterThan(110);
    expect(M.power(WEIGHT) / 1000).toBeLessThan(180);
  });

  it('turns engine and tail rotor by its teeth', () => {
    const tail = (400 * M.TAIL_RATIO);
    expect(tail).toBeGreaterThan(2300);
    expect(tail).toBeLessThan(2450);
  });

  it('the plate sets every blade: all alike when it is level, one after the other when it leans', () => {
    const level = M.plateFor(M.HOVER, [0, 0]);
    for (const a of [0, 1, 2.5, 4]) expect(M.bladePitch(level, a)).toBeCloseTo(M.SHOWN * M.HOVER);
    // Lean forward: steepest a quarter turn before the blade is highest, and that is at the tail.
    const lean: [number, number] = [0.08, 0];
    const p = M.plateFor(M.HOVER, lean);
    const all = Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180);
    const steepest = all.reduce((a, b) => (M.bladePitch(p, b) > M.bladePitch(p, a) ? b : a));
    const highest = all.reduce((a, b) => (M.flap(b, lean, WEIGHT) > M.flap(a, lean, WEIGHT) ? b : a));
    expect(highest).toBeCloseTo(Math.PI, 1);
    expect(highest - steepest).toBeCloseTo(Math.PI / 2, 1);
  });

  it('takes off, waits in the air, and hangs a little askew there', () => {
    const h = flying();
    expect(h.y).toBeCloseTo(M.WAIT, 1);
    expect(h.lift * Math.cos(h.disc[1])).toBeCloseTo(WEIGHT, -2);
    expect(Math.abs(h.rate)).toBeLessThan(0.01);
    // The tail rotor pushes to one side, the lean pulls to the other.
    expect(h.tail * M.TAIL.arm).toBeCloseTo(M.twist(WEIGHT), -2);
    expect(h.cabin[1]).toBeLessThan(-0.02);
    expect(Math.hypot(h.vx, h.vz)).toBeLessThan(0.05);
  });

  it('leans forward to fly forward, and back to stop', () => {
    const h = flying();
    const from = h.x;
    h.hand.go = 1;
    let [most, least] = [0, 0];
    run(h, 1.5, () => (most = Math.max(most, h.disc[0])));
    h.hand.go = 0;
    run(h, 6, () => (least = Math.min(least, h.disc[0])));
    expect(most).toBeGreaterThan(0.08);
    expect(least).toBeLessThan(-0.04);
    expect(h.x).toBeGreaterThan(from + 1);
    expect(Math.hypot(h.vx, h.vz)).toBeLessThan(0.08);
  });

  it('stays over its field, whatever the hands do', () => {
    const h = flying();
    let seed = 5;
    for (let i = 0; i < 40; i++) {
      const next = (): number => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
      h.hand = { up: next(), go: next() * 2, turn: next() };
      run(h, 2, () => {
        expect(h.y).toBeLessThan(M.TOP + 0.6);
        expect(Math.abs(h.x)).toBeLessThan(M.RANGE[0] + 1.5);
        expect(Math.abs(h.z)).toBeLessThan(M.RANGE[1] + 1.5);
        expect(Math.hypot(...h.cabin)).toBeLessThan(0.45);
        // The tail skid stays off the ground, the blades stay off the tail boom.
        expect(h.y + M.PIVOT + (0.9 - M.PIVOT) * Math.cos(h.cabin[0]) + 5.9 * Math.sin(h.cabin[0])).toBeGreaterThan(0);
        expect(M.HUB + M.RADIUS * Math.sin(M.flap(Math.PI, h.lean, h.lift))).toBeGreaterThan(1.9);
      });
    }
  });

  it('spins against the rotor without its tail rotor, and stops on the ground', () => {
    const h = flying();
    const old = h.yaw;
    h.without = true;
    run(h, 8);
    // The rotor turns to plus, the cabin to minus.
    expect(h.rate).toBeLessThan(-1.2);
    expect(h.rate).toBeGreaterThan(-4);
    expect(h.yaw).toBeLessThan(old - 5);
    h.hand.up = -1;
    run(h, 8);
    expect(h.flies).toBe(false);
    expect(h.rate).toBe(0);
    h.without = false;
    h.hand.up = 0;
    h.want = M.WAIT;
    run(h, 10);
    expect(Math.abs(h.rate)).toBeLessThan(0.02);
  });

  it('lands by itself when it is switched off, and comes to rest', () => {
    const h = flying();
    h.hand.up = 1;
    run(h, 3);
    h.hand.up = 0;
    h.on = false;
    let fastest = 0;
    run(h, 30, () => (fastest = Math.min(fastest, h.vy)));
    expect(fastest).toBeGreaterThan(-1.7);
    expect(h.calm).toBe(true);
  });

  it('lets the air fall, get narrower and faster, and run away over the ground', () => {
    expect(M.rush(-1000)).toBeCloseTo(0, 2);
    expect(M.rush(0)).toBe(1);
    expect(M.rush(1000)).toBeCloseTo(2, 2);
    expect(M.narrow(1000)).toBeCloseTo(Math.SQRT1_2, 2);
    const air = new M.Air(60);
    const hub = M.HUB + M.WAIT;
    const before = air.puffs.map((p) => ({ ...M.Air.place(p, hub), out: p.out }));
    for (let i = 0; i < 600; i++) {
      air.step(1 / 60, hub, 7.4);
      air.puffs.forEach((p, k) => {
        const now = M.Air.place(p, hub);
        // No jump except back to the top, and there it is still invisible.
        if (p.fade > 0.1) expect(Math.hypot(now.r - before[k].r, now.y - before[k].y)).toBeLessThan(0.12);
        expect(now.y).toBeGreaterThan(0);
        before[k] = { ...now, out: p.out };
      });
    }
  });
});
