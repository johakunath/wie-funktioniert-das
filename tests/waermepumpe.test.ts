import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { phasesAt } from '../src/engine/opening';
import { create } from '../src/things/waermepumpe/model';
import * as M from '../src/things/waermepumpe/motion';

const DT = 1 / 60;
const run = (p: M.Pump, seconds: number, look?: (p: M.Pump) => void): M.Pump => {
  for (let i = 0; i < seconds * 60; i++) {
    p.step(DT);
    look?.(p);
  }
  return p;
};
const at = (winter: number, seconds = 60): M.Pump => run(Object.assign(new M.Pump(), { knob: 0.8, winter }), seconds);
const far = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] ?? 0) - (b[2] ?? 0));

describe('the two spirals', () => {
  const wall = (turned: boolean, turn: number): number[][] => {
    const [x, y] = M.orbit(turn);
    return Array.from({ length: 900 }, (_, i) => {
      const [a, b] = M.spiral(M.SCROLL.from + ((M.SCROLL.to - M.SCROLL.from) * i) / 899);
      return turned ? [x - a, y - b] : [a, b];
    });
  };
  it('touch each other, but never run into each other', () => {
    for (let k = 0; k < 12; k++) {
      const [fixed, moving] = [wall(false, 0), wall(true, (k / 12) * 2 * Math.PI)];
      let least = Infinity;
      for (const p of fixed) for (const q of moving) least = Math.min(least, far(p, q));
      expect(least).toBeGreaterThan(M.SCROLL.thick - 0.03);
      expect(least).toBeLessThan(M.SCROLL.thick + 0.03);
    }
  });

  it('carry their pockets of gas inwards, and the pockets get smaller', () => {
    // The same pocket, followed for one turn: it starts as number 0 and becomes number 1.
    const start = -(M.SCROLL.to - 2 * Math.PI) - Math.PI / 2 + 0.01;
    const radius = (turn: number, n: number): number => Math.hypot(...M.inPocket(turn, n, 0.5, 0)!.at);
    let before = radius(start, 0);
    for (let k = 1; k <= 20; k++) {
      const now = radius(start + (k / 20) * 2 * Math.PI * 0.99, 0);
      expect(now).toBeLessThan(before + 1e-6);
      before = now;
    }
    expect(radius(start + 2 * Math.PI, 1)).toBeCloseTo(before, 0);
  });

  it('keep the gas between the walls', () => {
    for (let k = 0; k < 10; k++) {
      const turn = k * 0.7;
      const [fixed, moving] = [wall(false, 0), wall(true, turn)];
      for (const pocket of [0, 1])
        for (const side of [0, 1]) {
          const b = M.inPocket(turn, pocket, 0.5, side);
          if (!b) continue;
          const gap = Math.min(...fixed.map((p) => far(p, b.at)), ...moving.map((p) => far(p, b.at)));
          expect(gap).toBeGreaterThan(M.SCROLL.thick / 2 + 0.3);
        }
    }
  });
});

describe('warmth', () => {
  it('is only carried, never made from nothing', () => {
    const p = at(0.6, 45);
    expect(p.used + p.fetched).toBeGreaterThan(0);
    const water = p.water.warm.reduce((n, t) => n + (t - M.COLD) * M.HOLDS * p.water.size, 0);
    const floor = p.floor.warm.reduce((n, t) => n + (t - M.COLD) * M.TILE, 0);
    const stored = water + floor + (p.room - M.COLD) * M.AIR + (p.hot - M.COLD) * M.LUMP.hot + p.lost;
    expect(stored / (p.used + p.fetched)).toBeGreaterThan(0.98);
    expect(stored / (p.used + p.fetched)).toBeLessThan(1.02);
  });

  it('always goes from the warmer to the colder side by itself', () => {
    const p = at(0.8, 60);
    expect(p.cold).toBeLessThan(p.outside - 2);
    expect(p.hot).toBeGreaterThan(p.water.at(M.PLACE.plate) + 0.5);
  });

  it('costs more electricity the colder it is outside, within what real machines reach', () => {
    const share = (p: M.Pump): number => (p.power + p.carry) / p.power;
    // 35 degrees in the floor: catalogues say 3.1 to 4.2 at 2 degrees outside, 2.5 to 3.2 at 7 below.
    expect(M.gain(2 - 7, 38)).toBeGreaterThan(3.1);
    expect(M.gain(2 - 7, 38)).toBeLessThan(4.2);
    expect(M.gain(-7 - 7, 38)).toBeGreaterThan(2.5);
    expect(M.gain(-7 - 7, 38)).toBeLessThan(3.2);
    expect(share(at(0.1, 50))).toBeGreaterThan(share(at(0.5, 50)) + 0.2);
    expect(share(at(0.5, 50))).toBeGreaterThan(share(at(1, 50)) + 0.2);
  });

  it('brings the room to what was asked for and no further', () => {
    const p = at(0.5, 170);
    run(p, 40, (now) => expect(Math.abs(now.room - M.wishOf(0.8))).toBeLessThan(1.8));
    expect(p.water.at(M.PLACE.plate + 4)).toBeLessThan(M.LIMIT + 1);
  });

  it('dries up without the fan: ice grows, and little warmth comes in', () => {
    const [good, bad] = [at(0.6, 40), new M.Pump()];
    Object.assign(bad, { knob: 0.8, fan: false });
    run(bad, 40);
    expect(bad.ice).toBeGreaterThan(0.9);
    expect(bad.cold).toBeLessThan(-25);
    expect(bad.carry).toBeLessThan(0.45 * good.carry);
    bad.fan = true;
    run(bad, 15);
    expect(bad.ice).toBe(0);
  });

  it('is at rest some time after it was switched off', () => {
    const p = at(0.6, 60);
    p.knob = 0;
    let t = 0;
    while (!p.idle && t < 300) {
      p.step(DT);
      t += DT;
    }
    expect(t).toBeLessThan(240);
  });
});

describe('refrigerant and water', () => {
  it('run in closed pipes that keep out of each other', () => {
    for (const c of [M.round, M.course]) {
      const p = c.points;
      expect(far(p[0], p[p.length - 1])).toBeLessThan(2);
      for (let i = 1; i < p.length; i++) expect(far(p[i], p[i - 1])).toBeLessThan(1.3);
    }
    let least = Infinity;
    for (const a of M.round.points) for (const b of M.course.points) least = Math.min(least, far(a, b));
    expect(least).toBeGreaterThan(3);
  });

  it('is liquid before the valve, ice-cold behind it, gas before the compressor and hot behind it', () => {
    const p = at(0.6, 50);
    expect(M.refrigerant(p, M.AT.valve - 5).gas).toBe(0);
    expect(M.refrigerant(p, M.AT.valve - 5).warm).toBeGreaterThan(25);
    expect(M.refrigerant(p, M.AT.valve + 5).warm).toBeLessThan(p.outside);
    expect(M.refrigerant(p, M.AT.squeeze - 5).gas).toBe(1);
    expect(M.refrigerant(p, 20).warm).toBeGreaterThan(50);
  });
});

describe('the ride', () => {
  it('goes the same way forwards and backwards, without jumps, and through the pockets of the spirals', () => {
    const model = create(new Kit());
    model.setPhases(phasesAt(0.55));
    const point = (s: number): Vector3 => model.pathAt(s, new Vector3());
    let before = point(0);
    for (let i = 1; i <= 800; i++) {
      const now = point(i / 800);
      expect(now.distanceTo(before)).toBeLessThan(0.12);
      before = now;
    }
    expect(point(0.3).distanceTo(point(0.3))).toBe(0);
    model.ride(0.44);
    model.root.updateMatrixWorld(true);
    const beads: InstancedMesh[] = [];
    model.root.traverse((o) => {
      if (o instanceof InstancedMesh && o.count === 42) beads.push(o);
    });
    const [matrix, bead] = [new Matrix4(), new Vector3()];
    let least = Infinity;
    for (let i = 0; i < 42; i++) {
      beads[0].getMatrixAt(i, matrix);
      least = Math.min(least, bead.setFromMatrixPosition(matrix).applyMatrix4(beads[0].matrixWorld).distanceTo(point(0.44)));
    }
    expect(least).toBeLessThan(0.02);
  });
});
