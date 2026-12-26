import { InstancedMesh, Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { meshed, rim } from '../src/engine/teeth';
import { create } from '../src/things/fahrradklingel/model';
import * as M from '../src/things/fahrradklingel/motion';

const run = (b: M.Bell, seconds: number, fps = 60, each: () => void = () => {}): M.Bell => {
  for (let i = 0; i < seconds * fps; i++) {
    b.step(1 / fps);
    each();
  }
  return b;
};
const far = ([x, w]: [number, number], [u, v]: [number, number]): number => Math.hypot(x - u, w - v);

describe('Fahrradklingel', () => {
  it('has wheels that touch each other and fit under the bell', () => {
    expect(far(M.PIVOT, M.AXLE)).toBeCloseTo(M.radius(M.TEETH.sector) + M.radius(M.TEETH.first));
    expect(far(M.AXLE, [0, 0])).toBeCloseTo(M.radius(M.TEETH.big) + M.radius(M.TEETH.last));
    expect(far(M.AXLE, [0, 0]) + M.radius(M.TEETH.big) + M.TALL).toBeLessThan(2.85);
    // The arc of teeth does not reach the post in the middle.
    const post = Math.atan2(-M.PIVOT[1], -M.PIVOT[0]) + 2 * Math.PI;
    expect(post - (M.SECTOR.to + M.PUSH)).toBeGreaterThan(Math.asin(0.15 / Math.hypot(...M.PIVOT)));
  });

  it('keeps tooth and gap together all the way', () => {
    // At the place where two wheels touch, the tips of one face the gaps of the other.
    const overlap = (a: number, z: number, turn: number, own: number): number => {
      const other = meshed(a, z, turn, own);
      let most = -9;
      for (let d = -0.6; d <= 0.6; d += 0.05) {
        const y = d * M.radius(own);
        const [p, q] = [Math.asin(y / M.radius(z)), Math.asin(y / M.radius(own))];
        const one = rim(z, M.radius(z), M.TALL, a + p - turn) * Math.cos(p);
        const two = M.radius(z) + M.radius(own) - rim(own, M.radius(own), M.TALL, a + Math.PI - q - other) * Math.cos(q);
        most = Math.max(most, one - two);
      }
      return most;
    };
    for (let i = 0; i <= 40; i++) {
      const lever = (i / 40) * M.PUSH;
      expect(overlap(M.TO_AXLE, M.TEETH.sector, lever, M.TEETH.first)).toBeLessThan(0.02);
      expect(overlap(M.TO_MIDDLE, M.TEETH.big, M.bigTurn(lever), M.TEETH.last)).toBeLessThan(0.02);
    }
  });

  it('turns the arm about twice for one push, the same way as its wheel', () => {
    expect((M.armAt(M.PUSH) - M.armAt(0)) / (2 * Math.PI)).toBeCloseTo(1.98, 1);
    expect(M.lastTurn(M.PUSH) - M.lastTurn(0)).toBeCloseTo(M.armAt(M.PUSH) - M.armAt(0));
  });

  it('has rings that reach the studs only when they hang outwards, and never the bell', () => {
    expect(M.reaches(0)).toBeGreaterThan(M.STUD.r);
    expect(M.reaches(Math.PI / 2)).toBeLessThan(M.STUD.r);
    expect(M.reaches(0)).toBeLessThan(2.8);
  });

  it('rings going and coming back, also on a slow tablet', () => {
    for (const fps of [60, 20]) {
      const b = new M.Bell();
      b.ring();
      run(b, 0.42, fps);
      const going = b.hits;
      expect(going).toBeGreaterThan(5);
      run(b, 0.5, fps);
      expect(b.hits - going).toBeGreaterThan(4);
      expect(b.lever).toBe(0);
      expect(b.loud).toBeGreaterThan(0.6);
      run(b, 12, fps);
      expect(b.calm).toBe(true);
    }
  });

  it('hardly sounds when the lever is pushed slowly', () => {
    const b = new M.Bell();
    let most = 0;
    let i = 0;
    run(b, 3, 60, () => {
      b.thumb = Math.min(1, ++i / 170);
      most = Math.max(most, b.loud);
    });
    expect(b.lever).toBeCloseTo(M.PUSH, 2);
    expect(most).toBeLessThan(0.15);
  });

  it('only clacks under the hat', () => {
    const b = new M.Bell();
    b.hat = true;
    b.ring();
    run(b, 0.6);
    // The thumb waits until the hat is on.
    expect(b.hits).toBe(0);
    run(b, 1.2);
    expect(b.hits).toBeGreaterThan(9);
    expect(b.loud).toBeLessThan(0.05);
    expect(b.waves.length).toBe(0);
  });

  it('rings as often as it was asked, but not for ever', () => {
    const b = new M.Bell();
    for (let i = 0; i < 9; i++) b.ring();
    run(b, 12);
    expect(b.hits).toBeGreaterThan(36);
    expect(b.hits).toBeLessThan(48);
    expect(b.calm).toBe(true);
  });

  it('stops under the hat too', () => {
    const b = new M.Bell();
    b.hat = true;
    b.ring();
    run(b, 12);
    expect(b.hits).toBeLessThan(18);
    expect(b.calm).toBe(true);
  });

  it('is silent on the ride, and there the ring meets the stud', () => {
    const model = create(new Kit());
    model.setRunning(true);
    model.step(0.3);
    expect(model.sound!().bells![0].count).toBeGreaterThan(0);
    const rings: Object3D[] = [];
    model.root.traverse((o) => {
      if (o.userData.part === 'scheibe') rings.push(o);
    });
    model.ride(0.72);
    expect(model.sound!().bells![0].power).toBe(0);
    expect(model.sound!().knock!.power).toBe(0);
    const [x, w] = [rings[0].position.x, -rings[0].position.z];
    const stud = [M.STUD.r * Math.cos(M.STUD.at[1]), M.STUD.r * Math.sin(M.STUD.at[1])] as [number, number];
    expect(far([x, w], stud)).toBeLessThan(M.RING.r + 0.05);
    model.ride(null);
  });

  it('is light', () => {
    let triangles = 0;
    create(new Kit()).root.traverse((o) => {
      if (o instanceof Mesh) triangles += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o instanceof InstancedMesh ? o.count : 1);
    });
    expect(triangles).toBeLessThan(80_000);
  });
});
