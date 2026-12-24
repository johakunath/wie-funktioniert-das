import { describe, expect, it } from 'vitest';
import * as M from '../src/things/staubsauger/motion';

const HAND: M.Hand = { drive: 0, nozzle: -0.53, sock: false, way: 1.3, crest: 0.9 };
const run = (s: M.Cleaner, seconds: number, hand: Partial<M.Hand>, watch: (s: M.Cleaner) => void = () => {}): M.Cleaner => {
  for (let i = 0; i < seconds * 60; i++) {
    s = M.step(s, 1 / 60, { ...HAND, ...hand });
    watch(s);
  }
  return s;
};
/** Push the nozzle over the whole rug and back. */
const sweep = (s: M.Cleaner, drive: number, sock = false): M.Cleaner => {
  for (let i = 0; i <= 20; i++) s = run(s, 0.4, { drive, sock, nozzle: M.REACH[0] + ((M.REACH[1] - M.REACH[0]) * i) / 20 });
  // Fluff in a weak wind needs a while up the tube and down the whirl.
  return run(s, 14, { drive, sock, nozzle: M.REACH[1] });
};
const left = (s: M.Cleaner, kind: number): number => s.grains.filter((g) => g.kind === kind && g.place !== 'bin').length;

describe('air', () => {
  it('flows as much as fan and hose agree on', () => {
    expect(M.flow(1)).toBeCloseTo(M.WORK, 6);
    for (const speed of [0.2, 0.6, 1]) {
      const q = M.flow(speed);
      expect(M.suction(speed, q)).toBeCloseTo(M.RESIST * q * q, 6);
      expect(M.flow(speed) / speed).toBeCloseTo(M.WORK, 6);
    }
    expect(M.flow(0)).toBe(0);
  });
  it('hardly flows with a sock in the way, but the suction is at its greatest', () => {
    expect(M.flow(1, 1)).toBeLessThan(2);
    expect(M.suction(1, M.flow(1, 1))).toBeGreaterThan(19);
    expect(M.suction(1, M.flow(1))).toBeLessThan(9);
  });
  it('is a storm in the tube', () => {
    expect(M.wind(M.WORK, M.AREA.tube)).toBeCloseTo(36.4, 1);
    expect(M.wind(M.WORK, M.AREA.nozzle)).toBeCloseTo(17.5, 1);
  });
});

describe('dirt', () => {
  it('needs more wind the heavier it is, and full power is enough for all', () => {
    const [fluff, crumb, bead] = M.KINDS.map(M.carries);
    expect(fluff).toBeLessThan(crumb);
    expect(crumb).toBeLessThan(bead);
    expect(bead).toBeLessThan(M.wind(M.WORK, M.AREA.nozzle));
  });
  it('goes piece by piece: fluff first, then crumbs, then beads', () => {
    const weak = sweep(M.parked(), 0.2);
    expect([left(weak, 0), left(weak, 1), left(weak, 2)]).toEqual([0, M.MANY[1], M.MANY[2]]);
    const middle = sweep(M.parked(), 0.5);
    expect([left(middle, 0), left(middle, 1), left(middle, 2)]).toEqual([0, 0, M.MANY[2]]);
    const strong = sweep(M.parked(), 1);
    expect([left(strong, 0), left(strong, 1), left(strong, 2)]).toEqual([0, 0, 0]);
  });
  it('is never lost, and every piece in the bin has its own place', () => {
    const total = M.MANY[0] + M.MANY[1] + M.MANY[2];
    const s = sweep(M.parked(), 1);
    expect(s.grains).toHaveLength(total);
    expect(new Set(s.grains.map((g) => g.n)).size).toBe(total);
    const top = Math.max(...s.grains.map((g) => M.heap(g.n)[1]));
    expect(M.BIN.low + top).toBeLessThan(0.16);
  });
  it('comes back on the rug when the bin is tipped out', () => {
    const s = run(M.tip(sweep(M.parked(), 1)), 3, {});
    expect(s.grains.every((g) => g.place === 'rug')).toBe(true);
  });
  it('does not get past the sock, and slides back out of the tube', () => {
    let s = run(M.parked(), 1.2, { drive: 1 });
    expect(s.grains.some((g) => g.place === 'way')).toBe(true);
    s = run(s, 6, { drive: 1, sock: true });
    expect(s.grains.some((g) => g.place === 'way')).toBe(false);
    const inside = s.grains.filter((g) => g.place === 'bin').length;
    s = sweep(s, 1, true);
    expect(s.grains.filter((g) => g.place === 'bin').length).toBe(inside);
  });
});

describe('motor', () => {
  it('turns faster when no air comes through', () => {
    const free = run(M.parked(), 4, { drive: 1 });
    const stuck = run(M.parked(), 4, { drive: 1, sock: true });
    expect(free.speed).toBeCloseTo(1, 2);
    expect(stuck.speed).toBeGreaterThan(1.12);
  });
  it('comes to rest', () => {
    const s = run(run(M.parked(), 2, { drive: 1 }), 5, {});
    expect(s.speed).toBe(0);
    expect(s.flow).toBe(0);
  });
  it('takes the same dirt with few or many pictures a second', () => {
    // The same dirt in the same places.
    const start = M.parked();
    const take = (rate: number): number => {
      let s = start;
      const before = s.grains;
      for (let i = 0; i < rate * 6; i++) s = M.step(s, 1 / rate, { ...HAND, drive: 1 });
      return before.length - s.grains.filter((g) => g.place === 'rug').length;
    };
    expect(Math.abs(take(20) - take(60))).toBeLessThanOrEqual(4);
  });
});
