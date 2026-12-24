import { InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/rolltreppe/model';
import * as M from '../src/things/rolltreppe/motion';

const every = (n: number, look: (s: number) => void): void => {
  for (let i = 0; i < n; i++) look((i / n) * M.LOOP);
};
const run = (s: M.Stairs, seconds: number, goal: number, wrong = 0, watch: (s: M.Stairs) => void = () => {}, rate = 60): M.Stairs => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, goal, wrong);
    watch(s);
  }
  return s;
};
const loaded = (goal: number, wrong = 0): M.Stairs => M.add(run({ ...M.parked(), wrong }, 1.5, goal, wrong), goal);

describe('the way round', () => {
  it('is one closed line that is as long as all steps together', () => {
    const n = 5000;
    let length = 0;
    every(n, (s) => {
      const [a, b] = [M.chain(s), M.chain(s + M.LOOP / n)];
      const d = Math.hypot(b.u - a.u, b.y - a.y);
      expect(d).toBeLessThan((M.LOOP / n) * 1.001);
      length += d;
    });
    expect(length).toBeCloseTo(M.COUNT * M.STEP, 2);
    expect(M.COUNT % 2).toBe(0);
  });
  it('fits onto the wheels: links and teeth have the same size', () => {
    expect((2 * Math.PI * M.WHEEL) / M.TEETH).toBeCloseTo(M.LINK, 9);
    expect(M.STEP / M.LINK).toBeCloseTo(3, 9);
  });
  it('climbs with thirty degrees and is flat at both ends', () => {
    expect(M.chain(M.UP / 2).angle).toBeCloseTo(Math.PI / 6, 6);
    for (const s of [0.5, M.UP - 0.5]) expect(M.chain(s).angle).toBe(0);
    expect(M.chain(M.UP - 0.1).y - M.chain(0.1).y).toBeCloseTo(M.RISE, 6);
  });
});

describe('a step', () => {
  it('lies level all the way up, because of the second rail', () => {
    // It has straightened up before it comes out of the comb.
    expect(M.AFTER - Math.PI * M.WHEEL).toBeLessThan(M.COMB - M.EDGE[0]);
    for (let s = M.COMB - M.EDGE[0]; s < M.UP; s += 0.05) expect(Math.abs(M.tilt(s))).toBeLessThan(1e-6);
  });
  it('has rigid arms: both rollers always keep their distance', () => {
    every(900, (s) => {
      const [c, [u, y]] = [M.chain(s), M.rear(s)];
      expect(Math.hypot(u - c.u, y - c.y)).toBeCloseTo(Math.hypot(...M.REAR), 9);
    });
  });
  it('turns smoothly and exactly once in every round', () => {
    const n = 9000;
    let sum = 0;
    every(n, (s) => {
      let d = M.tilt(s + M.LOOP / n) - M.tilt(s);
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      expect(Math.abs(d)).toBeLessThan(0.01);
      sum += d;
    });
    expect(sum).toBeCloseTo(-2 * Math.PI, 6);
  });
  it('rolls its lower rollers round the ends in a tighter bend', () => {
    for (let s = M.UP + 0.02; s < M.UP + M.AFTER; s += 0.02) {
      const [u, y] = M.rear(s);
      const [du, dy] = [u - M.RUN, y - M.LOW - M.RISE];
      if (du > 0) expect(Math.hypot(du, dy)).toBeCloseTo(M.WHEEL + M.REAR[1], 2);
      else expect(Math.abs(dy)).toBeCloseTo(M.WHEEL + M.REAR[1], 2);
    }
  });
  it('stays under the floor plates and inside the casing', () => {
    const points: M2[] = [M.EDGE, [M.EDGE[0] - M.STEP + M.GAP, M.EDGE[1]], M.riser().at(-1)!, M.REAR];
    every(3000, (s) => {
      for (const p of points) {
        const [u, y] = M.place(s, p);
        expect(u).toBeGreaterThan(-0.6);
        expect(u).toBeLessThan(M.RUN + 0.6);
        expect(y).toBeGreaterThan(0.1);
        if (u < M.COMB) expect(y).toBeLessThan(M.FLOOR + 0.014);
        if (u > M.RUN - M.COMB) expect(y).toBeLessThan(M.FLOOR + M.RISE + 0.014);
      }
    });
  });
  it('keeps the same narrow gap to the next one while the stairs grow out of the flat', () => {
    for (let s = 0.4 + M.COMB - M.EDGE[0]; s < M.UP; s += 0.03) {
      // The edge of the lower step, seen from the front of the upper one.
      const [u, y] = M.place(s - M.STEP, M.EDGE);
      const [a, b] = M.place(s, M.EDGE);
      expect(Math.hypot(a - u, b - y)).toBeCloseTo(M.STEP, 2);
      const down = Math.atan2(b - y, a - u);
      expect(down).toBeGreaterThan(-1e-9);
      expect(down).toBeLessThan(M.SLOPE + 1e-6);
    }
  });
  it('tilts with the way when the second rail lies wrong', () => {
    expect(M.tilt(M.UP / 2, 1)).toBeCloseTo(M.SLOPE, 6);
    expect(M.tilt(0.6, 1)).toBeCloseTo(0, 6);
    // Then the lower rollers keep one distance to the first rail.
    const [u, y] = M.rear(M.UP / 2, 1);
    const c = M.chain(M.UP / 2);
    expect(-(u - c.u) * Math.sin(M.SLOPE) + (y - c.y) * Math.cos(M.SLOPE)).toBeCloseTo(M.REAR[1], 6);
  });
});
type M2 = [number, number];

describe('the suitcase', () => {
  it('rides up standing upright, gets off and disappears', () => {
    let top = 0;
    let s = loaded(1);
    expect(s.cases).toHaveLength(1);
    s = run(s, 25, 1, 0, (n) => {
      for (const c of n.cases) {
        const p = M.stand(n, c);
        expect(p.angle).toBe(0);
        top = Math.max(top, p.y);
      }
    });
    expect(top).toBeCloseTo(M.FLOOR + M.RISE + M.PLATE, 3);
    expect(s.cases).toHaveLength(0);
  });
  it('stands still on its step, never in the gap', () => {
    run(loaded(1), 11, 1, 0, (n) => {
      for (const c of n.cases) if (c.on === 'steps') expect(Math.abs(c.s - M.seat(n.way, c.s))).toBeLessThan(0.02);
    });
  });
  it('rides down as well', () => {
    let low = 9;
    let last = 0;
    const s = run(loaded(-1), 25, -1, 0, (n) => { for (const c of n.cases) low = Math.min(low, (last = M.stand(n, c).y)); });
    expect(low).toBeCloseTo(M.FLOOR, 3);
    expect(last).toBeCloseTo(M.FLOOR + M.PLATE, 3);
    expect(s.cases).toHaveLength(0);
  });
  it('moves without jumps', () => {
    for (const wrong of [0, 1]) {
      let last: M.Spot | null = null;
      run(loaded(1, wrong), 14, 1, wrong, (n) => {
        const p = n.cases.length ? M.stand(n, n.cases[0]) : null;
        if (p && last) expect(Math.hypot(p.u - last.u, p.y - last.y)).toBeLessThan(0.03);
        last = p;
      });
    }
  });
  it('slips on the slope and never gets to the top in the experiment', () => {
    let high = 0;
    const s = run(loaded(1, 1), 40, 1, 1, (n) => { for (const c of n.cases) high = Math.max(high, c.s); });
    expect(s.cases).toHaveLength(1);
    expect(high).toBeLessThan(M.UP / 2);
    // It slips where the ground is steeper than friction can hold.
    expect(Math.atan(M.GRIP)).toBeLessThan(M.SLOPE);
    expect(Math.atan(M.GRIP) * (180 / Math.PI)).toBeCloseTo(22, 0);
  });
  it('gets up again when the rail is right again', () => {
    const s = run(run(loaded(1, 1), 15, 1, 1), 25, 1, 0);
    expect(s.cases).toHaveLength(0);
  });
  it('waits for a free step', () => {
    let s = loaded(1);
    expect(M.add(s, 1).cases).toHaveLength(1);
    s = run(s, 3, 1);
    expect(M.add(s, 1).cases).toHaveLength(2);
  });
  it('keeps its identity when many arrive at the same landing', () => {
    let s = run(M.parked(), 1.5, 1);
    let next = 0;
    const seen = new Map<number, number>();
    for (let i = 0; i < 40 * 60; i++) {
      if (i % 60 === 0) {
        const free = [0, 1, 2, 3].find((b) => !s.cases.some((c) => c.bag === b));
        if (free !== undefined) [s, next] = [M.add(s, 1, free), next + 1];
      }
      s = M.step(s, 1 / 60, 1, 0);
      expect(new Set(s.cases.map((c) => c.bag)).size).toBe(s.cases.length);
      for (const c of s.cases) {
        // No suitcase ever changes places with another one.
        const before = seen.get(c.bag);
        if (before !== undefined && c.s > 1) expect(Math.abs(c.s - before)).toBeLessThan(0.05);
        seen.set(c.bag, c.s);
      }
      for (const b of [...seen.keys()]) if (!s.cases.some((c) => c.bag === b)) seen.delete(b);
    }
    expect(next).toBeGreaterThan(8);
  });
  it('gives nearly the same result at ten and at sixty pictures a second', () => {
    const [a, b] = [60, 10].map((rate) => run(loaded(1), 6, 1, 0, () => {}, rate));
    expect(a.cases[0].s).toBeCloseTo(b.cases[0].s, 2);
    expect(a.way).toBeCloseTo(b.way, 6);
  });
});

describe('model', () => {
  const make = () => {
    const kit = new Kit();
    return { kit, model: create(kit) };
  };
  const steps = (kit: Kit): InstancedMesh[] => {
    const found: InstancedMesh[] = [];
    kit.root.traverse((o) => { if (o instanceof InstancedMesh && o.count === M.COUNT) found.push(o); });
    return found;
  };
  it('has as many steps as fit onto the chain, and all of them move', () => {
    const { kit, model } = make();
    const mesh = steps(kit)[0];
    const at = (): Vector3[] => Array.from({ length: M.COUNT }, (_, i) => {
      const m = new Matrix4();
      mesh.getMatrixAt(i, m);
      return new Vector3().setFromMatrixPosition(m);
    });
    const before = at();
    model.setRunning(true);
    for (let i = 0; i < 120; i++) model.step(1 / 60);
    at().forEach((p, i) => expect(p.distanceTo(before[i])).toBeGreaterThan(0.2));
  });
  it('has its rails right beside the rollers, never inside them', () => {
    const { kit } = make();
    let looked = 0;
    for (const [part, axle] of [['schiene', (s: number): [number, number] => [M.chain(s).u, M.chain(s).y]], ['stuetzschiene', (s: number): [number, number] => M.rear(s)]] as const) {
      const way = Array.from({ length: 3000 }, (_, i) => axle((i / 3000) * M.LOOP));
      kit.root.traverse((o) => {
        if (!(o instanceof Mesh) || o.parent?.userData.part !== part) return;
        const at = o.geometry.getAttribute('position');
        for (let i = 0; i < at.count; i += 5) {
          const [u, y] = [2.85 - at.getX(i), at.getY(i)];
          expect(Math.min(...way.map(([a, b]) => Math.hypot(a - u, b - y)))).toBeGreaterThan(M.ROLLER - 0.002);
          looked++;
        }
      });
    }
    expect(looked).toBeGreaterThan(200);
  });
  it('can go up, stop and go down', () => {
    const { model } = make();
    model.setRunning(true);
    expect(model.value!('richtung')).toBe(1);
    model.input!('richtung', 0.5);
    expect(model.value!('richtung')).toBe(0.5);
    for (let i = 0; i < 600; i++) model.step(1 / 60);
    expect(model.step(1 / 60)).toBe(false);
    model.input!('richtung', 0);
    expect(model.step(1 / 60)).toBe(true);
    expect(model.value!('richtung')).toBe(0);
  });
  it('is quiet when nobody touches it', () => {
    const { model } = make();
    expect(model.step(1 / 60)).toBe(false);
    model.setRunning(true);
    for (let i = 0; i < 1800; i++) model.step(1 / 60);
    model.setRunning(false);
    for (let i = 0; i < 300; i++) model.step(1 / 60);
    expect(model.step(1 / 60)).toBe(false);
  });
  it('ends the ride where it began, one round later', () => {
    const { model } = make();
    const [a, b] = [new Vector3(), new Vector3()];
    model.pathAt(0, a);
    model.pathAt(1, b);
    expect(a.distanceTo(b)).toBeLessThan(1e-6);
    let last = a.clone();
    for (let i = 1; i <= 1000; i++) {
      model.pathAt(i / 1000, b);
      expect(b.distanceTo(last)).toBeLessThan(0.05);
      last = b.clone();
    }
  });
});
