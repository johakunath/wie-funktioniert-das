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
const far = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('the pipes', () => {
  it('make one closed way, and no two of them run through each other', () => {
    const p = M.course.points;
    expect(far(p[0], p[p.length - 1])).toBeLessThan(2);
    for (let i = 1; i < p.length; i++) expect(far(p[i], p[i - 1])).toBeLessThan(1.2);
    let least = Infinity;
    for (let i = 0; i < p.length; i += 2)
      for (let k = i + 12; k < p.length - (i < 12 ? 12 : 0); k += 2) least = Math.min(least, far(p[i], p[k]));
    // Two pipes side by side, each 3.5 centimetres thick; in the coil 2.6.
    expect(least).toBeGreaterThan(3.5);
  });

  it('split in the radiator without losing any water', () => {
    for (const air of [0, 0.3, 1]) {
      let sum = 0;
      for (let i = 0; i < M.RAD.many; i++) sum += M.shareOf(i, air);
      expect(sum).toBeCloseTo(1, 6);
    }
    // What still runs along on top gets less from tube to tube.
    for (let i = 1; i < M.RAD.many - 1; i++) expect(M.pace.head(i)).toBeLessThan(M.pace.head(i - 1));
  });
});

describe('warmth', () => {
  it('is never lost in the calculation: what the gas gives is somewhere', () => {
    for (const seconds of [20, 45, 100]) {
      const h = heated(0.75, seconds);
      const all = h.stored() + h.radiator.stored() + (h.room - M.COLD) * M.AIR + h.lost;
      expect(all / h.burnt).toBeGreaterThan(0.985);
      expect(all / h.burnt).toBeLessThan(1.015);
    }
  });

  it('comes in at the top of the radiator and leaves it cooler at the bottom', () => {
    const { radiator: r } = heated(0.85, 28);
    for (let i = 0; i < M.RAD.many; i++) for (let y = M.RAD.high; y > M.RAD.low + 6; y -= 6) expect(r.tube(i, y - 6)).toBeLessThan(r.tube(i, y) + 0.01);
    expect(r.tube(0, M.RAD.high)).toBeGreaterThan(r.out + 12);
  });

  it('stays in the room at about what the thermostat was set to', () => {
    for (const knob of [0.4, 0.7, 0.95]) run(heated(knob, 110), 40, (h) => expect(Math.abs(h.room - M.wishOf(knob))).toBeLessThan(1.6));
  });

  it('flies out of the open window, although the radiator does what it can', () => {
    const h = heated(0.75, 110);
    h.window = true;
    run(h, 20);
    expect(h.valve).toBe(1);
    expect(h.power).toBeGreaterThan(700);
    expect(h.room).toBeLessThan(M.wishOf(0.75) - 5);
  });

  it('never makes the water boil', () => {
    let hottest = 0;
    run(Object.assign(new M.House(), { knob: 0.9 }), 160, (h) => (hottest = Math.max(hottest, ...h.water.warm)));
    expect(hottest).toBeLessThan(90);
  });
});

describe('the thermostat', () => {
  it('closes the hole when the room gets warm and opens it when the knob is turned up', () => {
    expect(M.gapOf(0.7, 14)).toBe(M.OPEN);
    expect(M.gapOf(0.7, M.wishOf(0.7) + 1)).toBe(0);
    expect(M.gapOf(0.9, M.wishOf(0.7) + 1)).toBeGreaterThan(0.2);
    // With the knob at nothing it is shut, even in the coldest room there is.
    expect(M.gapOf(0, M.COLD)).toBe(0);
    for (let t = 14; t < 24; t++) expect(M.long(t + 1)).toBeGreaterThan(M.long(t));
  });
});

describe('air in the radiator', () => {
  it('keeps all but the first tube cold, and the room too', () => {
    const [good, bad] = [heated(0.8, 45), run(Object.assign(new M.House(), { knob: 0.8, airy: true }), 45)];
    expect(bad.radiator.tube(0, 50)).toBeGreaterThan(45);
    for (let i = 2; i < M.RAD.many; i++) expect(bad.radiator.tube(i, 50)).toBeLessThan(20);
    expect(bad.room).toBeLessThan(good.room - 5);
    expect(bad.level).toBeLessThan(M.RAD.high - 10);
  });

  it('is gone after it was let out', () => {
    const h = run(Object.assign(new M.House(), { knob: 0.8, airy: true }), 30);
    h.airy = false;
    run(h, 30);
    expect(h.air).toBe(0);
    expect(h.radiator.tube(M.RAD.many - 1, 60)).toBeGreaterThan(35);
  });
});

describe('Heizung', () => {
  it('comes to rest after it was switched off', () => {
    const h = heated(0.75, 60);
    h.knob = 0;
    let t = 0;
    while (!h.idle && t < 240) {
      h.step(DT);
      t += DT;
    }
    expect(t).toBeLessThan(120);
  });

  it('keeps the drop inside the water on the whole ride, forwards and backwards, without jumps', () => {
    const model = create(new Kit());
    model.setPhases(phasesAt(0.55));
    const rods: InstancedMesh[] = [];
    model.root.traverse((o) => {
      if (o instanceof InstancedMesh && o.parent?.userData.part === 'wasser') rods.push(o);
    });
    expect(rods.length).toBe(2);
    const [at, rod, matrix, before] = [new Vector3(), new Vector3(), new Matrix4(), new Vector3()];
    for (const s of [0, 0.1, 0.3, 0.45, 0.75, 0.84, 0.9, 1, 0.8, 0.2]) {
      model.ride(s);
      model.pathAt(s, at);
      model.root.updateMatrixWorld(true);
      let least = Infinity;
      for (const mesh of rods)
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          least = Math.min(least, rod.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld).distanceTo(at));
        }
      expect(least, `at ${s}`).toBeLessThan(0.045);
    }
    model.pathAt(0, before);
    for (let i = 1; i <= 600; i++) {
      model.pathAt(i / 600, at);
      expect(at.distanceTo(before)).toBeLessThan(0.16);
      before.copy(at);
    }
  });

  it('opens the window by a tap and lets everything else be named', () => {
    const model = create(new Kit());
    expect(model.tap!('fenster')).toBe(true);
    expect(model.tap!('kasten')).toBe(false);
    expect(model.step(DT)).toBe(true);
  });
});
