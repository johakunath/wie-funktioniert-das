import { describe, expect, it } from 'vitest';
import * as M from '../src/things/bahnschranke/motion';

const run = (c: M.Crossing, seconds: number, each?: (t: number) => void, dt = 1 / 60): void => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    c.step(dt);
    each?.((i + 1) * dt);
  }
};

describe('Bahnschranke: the current in the rails', () => {
  it('follows the law of Ohm', () => {
    const free = M.currents(false, true);
    expect(free.coil).toBeCloseTo(0.4, 6);
    const train = M.currents(true, true);
    // Everything that leaves the battery comes back, by one way or the other.
    expect(train.coil + train.axle).toBeCloseTo(train.all, 9);
    expect(train.coil * M.POWER.coil).toBeCloseTo(train.axle * M.POWER.axle, 9);
  });
  it('takes the short way over the axle, so the magnet gets next to nothing', () => {
    const free = M.currents(false, true);
    const train = M.currents(true, true);
    expect(free.coil).toBeGreaterThan(M.MAGNET.lifts);
    expect(train.coil).toBeLessThan(M.MAGNET.drops / 3);
    expect(train.axle / train.coil).toBeGreaterThan(50);
  });
  it('runs in one closed way, shorter with a train', () => {
    const [all, short] = [M.lengthOf(M.circle(null)), M.lengthOf(M.circle(10))];
    expect(short).toBeLessThan(all / 2);
    expect(M.circle(null)[0]).toEqual(M.circle(10)[0]);
    expect(M.along(M.circle(null), 1e6)).toEqual(M.WAYS.back[M.WAYS.back.length - 1]);
  });
});

describe('Bahnschranke: the train works it', () => {
  it('is open and at rest without a train', () => {
    const c = new M.Crossing();
    run(c, 5);
    expect(c.calm).toBe(true);
    expect(c.gate).toBe(M.GATE.open);
    expect(c.short).toBeNull();
  });
  for (const from of [0, 1])
    it(`shuts before the train reaches the road, and opens behind it (from ${from ? 'the right' : 'the left'})`, () => {
      const c = new M.Crossing();
      c.goal = from;
      c.x = M.TRAIN.start * (1 - 2 * from);
      run(c, 3);
      expect(c.gate).toBe(M.GATE.open);
      c.goal = 1 - from;
      let seen = 0;
      run(c, 22, () => {
        if (Math.abs(c.x) < M.ROAD + M.TRAIN.half) {
          seen++;
          expect(c.shut).toBe(true);
        }
      });
      expect(seen).toBeGreaterThan(60);
      expect(c.gate).toBe(M.GATE.open);
      expect(c.calm).toBe(true);
    });
  it('stays shut as long as the train stands on the crossing', () => {
    const c = new M.Crossing();
    c.goal = 0.5;
    run(c, 30);
    expect(c.shut).toBe(true);
    expect(c.calm).toBe(true);
  });
  it('warns with light and bell before the barrier moves', () => {
    const c = new M.Crossing();
    c.goal = 0.5;
    let [light, moved, rang] = [0, 0, 0];
    run(c, 8, (t) => {
      if (!light && c.light === 1) light = t;
      if (!rang && c.hits) rang = t;
      if (!moved && c.gate < M.GATE.open) moved = t;
    });
    expect(light).toBeGreaterThan(0);
    expect(moved - light).toBeGreaterThan(0.6);
    expect(moved - rang).toBeGreaterThan(0.6);
    const { hits } = c;
    run(c, 5);
    expect(c.hits).toBe(hits);
  });
  it('believes the tin foil', () => {
    const c = new M.Crossing();
    c.foil = true;
    run(c, 6);
    expect(c.shut).toBe(true);
    expect(c.short).toBe(M.FOIL);
    c.foil = false;
    run(c, 6);
    expect(c.gate).toBe(M.GATE.open);
  });
  it('shuts when the plug is pulled: a fault is safe', () => {
    const c = new M.Crossing();
    c.plug = false;
    run(c, 6);
    expect(c.amps.all).toBe(0);
    expect(c.shut).toBe(true);
    c.plug = true;
    run(c, 6);
    expect(c.gate).toBe(M.GATE.open);
  });
  it('runs the same at 20 pictures a second', () => {
    const at = (dt: number): number => {
      const c = new M.Crossing();
      c.goal = 1;
      let shut = 0;
      run(c, 10, (t) => (shut ||= c.shut ? t : 0), dt);
      return shut;
    };
    expect(Math.abs(at(1 / 20) - at(1 / 60))).toBeLessThan(0.06);
  });
});
