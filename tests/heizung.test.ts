import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { phasesAt } from '../src/engine/opening';
import { create } from '../src/things/heizung/model';
import * as M from '../src/things/heizung/motion';

const DT = 1 / 60;
const run = (house: M.House, seconds: number, look?: (h: M.House) => void): M.House => {
  for (let i = 0; i < seconds * 60; i++) {
    house.step(DT);
    look?.(house);
  }
  return house;
};
const heated = (knob = 0.75, seconds = 90): M.House => run(Object.assign(new M.House(), { knob }), seconds);

describe('Heizung', () => {
  it('has one closed way for the water, and no two pipes run through each other', () => {
    const p = M.course.points;
    const far = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    expect(far(p[0], p[p.length - 1])).toBeLessThan(2);
    for (let i = 1; i < p.length; i++) expect(far(p[i], p[i - 1])).toBeLessThan(1.2);
    let least = Infinity;
    for (let i = 0; i < p.length; i += 2)
      for (let k = i + 12; k < p.length - (i < 12 ? 12 : 0); k += 2) least = Math.min(least, far(p[i], p[k]));
    // Two pipes side by side, each 3.5 centimetres thick; in the coil 2.6.
    expect(least).toBeGreaterThan(3.5);
  });

  it('warms the water at the fire and cools it in the floor', () => {
    const h = heated(0.75, 45);
    const [cold, warm, back] = [h.water.at(20), h.water.at(M.PLACE.coil + 20), h.water.at(M.PLACE.back)];
    expect(warm).toBeGreaterThan(cold + 3);
    expect(back).toBeLessThan(warm - 3);
    // All the way through the floor it only gets cooler.
    for (let s = M.PLACE.floor + 60; s < M.PLACE.back; s += 60) expect(h.water.at(s)).toBeLessThan(h.water.at(s - 60) + 0.6);
  });

  it('loses no warmth in the calculation: what the gas gives is somewhere', () => {
    const h = heated(0.75, 40);
    const water = h.water.warm.reduce((n, t) => n + (t - M.COLD) * M.HOLDS * h.water.size, 0);
    const floor = h.floor.warm.reduce((n, t) => n + (t - M.COLD) * M.TILE, 0);
    const room = (h.room - M.COLD) * M.AIR;
    expect(water + floor + room + h.lost).toBeGreaterThan(h.burnt * 0.985);
    expect(water + floor + room + h.lost).toBeLessThan(h.burnt * 1.015);
  });

  it('warms the floor first over the pipe, then the room, and stays at what was asked for', () => {
    const early = heated(0.75, 15);
    expect(early.floor.mean()).toBeGreaterThan(M.COLD + 1);
    expect(early.room).toBeLessThan(M.COLD + 0.5);
    const h = heated(0.75, 200);
    run(h, 60, (now) => expect(Math.abs(now.room - M.wishOf(0.75))).toBeLessThan(1.6));
    expect(Math.max(...h.floor.warm)).toBeLessThan(M.LIMIT);
  });

  it('burns more gas while the window is open', () => {
    const [shut, open] = [heated(0.75, 200), heated(0.75, 200)];
    const [a, b] = [shut.burnt, open.burnt];
    open.window = true;
    run(shut, 30);
    run(open, 30);
    expect(open.burnt - b).toBeGreaterThan(1.8 * (shut.burnt - a));
    expect(open.room).toBeLessThan(shut.room - 3);
  });

  it('switches the flame off by itself when the pump stands still, and the floor stays cold', () => {
    const h = new M.House();
    h.knob = 0.8;
    h.pump = false;
    let hottest = 0;
    let off = false;
    run(h, 60, (now) => {
      hottest = Math.max(hottest, ...now.water.warm);
      off ||= now.time > 5 && now.flame === 0;
    });
    expect(off).toBe(true);
    expect(hottest).toBeGreaterThan(50);
    expect(hottest).toBeLessThan(80);
    expect(h.floor.mean()).toBeLessThan(M.COLD + 0.2);
  });

  it('comes to rest after it was switched off', () => {
    const h = heated(0.75, 60);
    h.knob = 0;
    let t = 0;
    while (!h.idle && t < 240) {
      h.step(DT);
      t += DT;
    }
    expect(t).toBeLessThan(200);
  });

  it('keeps the drop inside the water on the whole ride, forwards and backwards', () => {
    const model = create(new Kit());
    model.setPhases(phasesAt(0.55));
    let rods: InstancedMesh | undefined;
    model.root.traverse((o) => {
      if (o instanceof InstancedMesh && o.parent?.userData.part === 'wasser') rods = o;
    });
    const [at, rod, matrix] = [new Vector3(), new Vector3(), new Matrix4()];
    for (const s of [0, 0.1, 0.3, 0.5, 0.7, 1, 0.6, 0.2]) {
      model.ride(s);
      model.pathAt(s, at);
      model.root.updateMatrixWorld(true);
      let least = Infinity;
      for (let i = 0; i < rods!.count; i++) {
        rods!.getMatrixAt(i, matrix);
        least = Math.min(least, rod.setFromMatrixPosition(matrix).applyMatrix4(rods!.matrixWorld).distanceTo(at));
      }
      expect(least).toBeLessThan(0.03);
    }
  });

  it('opens the window by a tap and lets everything else be named', () => {
    const model = create(new Kit());
    expect(model.tap!('fenster')).toBe(true);
    expect(model.tap!('kasten')).toBe(false);
    expect(model.step(DT)).toBe(true);
  });
});
