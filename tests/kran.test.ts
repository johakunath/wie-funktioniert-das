import { describe, expect, it } from 'vitest';
import * as M from '../src/things/kran/motion';

const run = (c: M.Crane, seconds: number, each: () => void = () => {}): M.Crane => {
  for (let i = 0; i < seconds * 60; i++) {
    c.step(1 / 60);
    each();
  }
  return c;
};
const working = (packs = 1): M.Crane => {
  const c = Object.assign(new M.Crane(), { on: true });
  while (c.wanted !== packs) {
    c.next();
    run(c, 15);
  }
  return run(c, 15);
};

describe('Kran', () => {
  it('is balanced at half of its load and pulled to the other side without one', () => {
    expect(M.moment(0, 0)).toBeCloseTo(-M.LIMIT / 2);
    expect(M.moment(15, M.LIMIT / 2 / 15 - M.TROLLEY)).toBeCloseTo(0);
    // There the ride looks at it.
    expect(M.moment(M.even(1), M.loadOf(1))).toBeCloseTo(0);
    expect(M.even(1)).toBeGreaterThan(M.NEAR);
    expect(M.WEIGHT).toBeGreaterThan(3);
    expect(M.WEIGHT).toBeLessThan(5);
  });

  it('never tips with its counterweight, whatever the limiter allows', () => {
    for (let packs = 0; packs <= M.PACKS; packs++)
      for (let r = M.NEAR; r <= M.reach(packs); r += 0.2) expect(M.tipping(r, M.loadOf(packs)) / ((M.MIDDLE + M.FOOT.mass) * M.FOOT.edge)).toBeLessThan(-0.5);
  });

  it('carries less the further out the trolley is', () => {
    expect(M.reach(0)).toBe(M.FAR);
    expect(M.reach(1)).toBeLessThan(M.FAR);
    expect(M.reach(2)).toBeLessThan(M.reach(1));
    const c = working(2);
    c.out = 1;
    run(c, 20);
    expect(c.trolley.at).toBeCloseTo(M.reach(2), 1);
    expect(c.limited).toBe(true);
    c.out = 0;
    run(c, 20);
    expect(c.trolley.at).toBeCloseTo(M.NEAR, 2);
    expect(c.limited).toBe(false);
  });

  it('never lifts more than its limit, and never drags a load over the ground', () => {
    for (const plan of [[1, 1, 2, 2], [1, 0, 2, 1], [0, 1, 1, 2]]) {
      const c = Object.assign(new M.Crane(), { on: true });
      let old = c.trolley.at;
      const watch = (): void => {
        if (c.lifted > 0) expect(M.loadOf(c.packs) * c.trolley.at).toBeLessThan(M.LIMIT + 0.1);
        if (c.hook.at < 0.2) expect(Math.abs(c.trolley.at - old)).toBeLessThan(0.02);
        old = c.trolley.at;
      };
      run(c, 10, watch);
      for (const packs of plan) {
        c.out = 1;
        c.up = packs / 2;
        run(c, 25, watch);
        c.next();
        run(c, 25, watch);
      }
      expect(c.packs).toBe(c.wanted);
    }
  });

  it('brings the trolley in for a second pack, also when it is switched off', () => {
    const c = new M.Crane();
    c.next();
    run(c, 30);
    expect(c.packs).toBe(2);
    expect(c.trolley.at).toBeCloseTo(M.reach(2), 1);
    expect(c.hook.at).toBe(0);
    expect(c.calm).toBe(true);
  });

  it('keeps the hook at the same height while the trolley moves', () => {
    const c = working();
    const h = c.hook.at;
    c.out = 0;
    run(c, 10, () => expect(c.hook.at).toBeCloseTo(h, 2));
  });

  it('winds two metres of rope for one metre of height', () => {
    expect(M.ropeOut(3) - M.ropeOut(4)).toBeCloseTo(2);
    expect((M.drumTurn(3) - M.drumTurn(4)) * M.DRUM).toBeCloseTo(2);
  });

  it('nods forward when the load leaves the ground', () => {
    const c = new M.Crane();
    expect(c.lean).toBeLessThan(0);
    const back = c.lean;
    c.on = true;
    run(c, 12);
    expect(c.lean).toBeGreaterThan(back + 0.01);
    expect(c.tilt).toBe(0);
  });

  it('swings when it is moved and hangs still soon after', () => {
    const c = working();
    c.turn = 1;
    let most = 0;
    run(c, 4, () => (most = Math.max(most, Math.hypot(...c.swing))));
    expect(most).toBeGreaterThan(0.15);
    expect(most).toBeLessThan(3);
    c.turn = 0;
    run(c, 25);
    expect(c.swing).toEqual([0, 0]);
    expect(c.calm).toBe(true);
    expect(c.slew.at).toBeGreaterThan(0.5);
  });

  it('sets the load down before a new pack comes', () => {
    const c = working();
    c.next();
    run(c, 15, () => {
      if (c.rolling > 0) expect(c.hook.at).toBe(0);
    });
    expect(c.packs).toBe(2);
    expect(c.hook.at).toBeCloseTo(0.35 * M.TOP, 1);
  });

  it('tips without the counterweight until the load stands on the ground, and comes back when the trolley comes in', () => {
    const c = working(2);
    c.without = true;
    c.out = 1;
    run(c, 40);
    expect(c.weight).toBe(0);
    expect(c.tilt).toBeGreaterThan(0.05);
    expect(c.tilt).toBeLessThanOrEqual(M.TILT_MAX + 0.001);
    expect(M.sunk(c.hook.at, c.trolley.at, c.tilt)).toBeCloseTo(0, 1);
    expect(c.calm).toBe(true);
    // With the load on the ground it stands again: that is why it stops there.
    expect(M.tipping(c.trolley.at, 0, 0)).toBeLessThan(0);
    c.out = 0;
    run(c, 40);
    expect(c.tilt).toBe(0);
    c.without = false;
    run(c, 20);
    expect(c.weight).toBe(1);
  });

  it('sets the load down first when the counterweight comes back, and never leans further', () => {
    const c = working(2);
    c.without = true;
    c.out = 1;
    c.up = 1;
    run(c, 30, () => expect(c.tilt).toBeLessThanOrEqual(M.TILT_MAX + 0.001));
    c.without = false;
    run(c, 60, () => {
      expect(c.tilt).toBeLessThanOrEqual(M.TILT_MAX + 0.001);
      if (c.weight < 1) expect(c.hook.at).toBeLessThan(3);
    });
    expect([c.tilt, c.weight]).toEqual([0, 1]);
    expect(c.hook.at).toBeCloseTo(M.TOP, 1);
  });

  it('stays upright without counterweight as long as nothing heavy hangs on the hook', () => {
    expect(M.tipping(M.FAR, M.loadOf(0), 0)).toBeLessThan(0);
    expect(M.tipping(M.reach(1), M.loadOf(1), 0)).toBeGreaterThan(0);
    expect(M.tipping(M.NEAR, M.loadOf(2), 0)).toBeLessThan(0);
  });

  it('comes to rest', () => {
    const c = new M.Crane();
    run(c, 5);
    expect(c.calm).toBe(true);
  });
});
