import { Mesh, Vector3, type Points } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/uboot/model';
import * as M from '../src/things/uboot/motion';

const run = (b: M.Boat, seconds: number, lever: number, thrust = 0, stuck = false, watch: (b: M.Boat) => void = () => {}, rate = 60): M.Boat => {
  for (let i = 0; i < seconds * rate; i++) {
    b = M.step(b, 1 / rate, lever, thrust, stuck);
    watch(b);
  }
  return b;
};
const sunk = (): M.Boat => run(run(M.afloat(), 18, -1), 2, 0);

describe('shape and weight', () => {
  it('knows the area of a part of a circle', () => {
    expect(M.segment(1, 0)).toBeCloseTo(Math.PI / 2, 9);
    expect(M.segment(1, 1)).toBeCloseTo(Math.PI, 9);
    expect(M.segment(1, -1)).toBe(0);
    let sum = 0;
    for (let y = -1; y < 0.3; y += 0.0001) sum += 2 * Math.sqrt(Math.max(0, 1 - y * y)) * 0.0001;
    expect(M.segment(1, 0.3)).toBeCloseTo(sum, 3);
  });
  it('finds the level that belongs to every filling', () => {
    for (const k of [0, 1]) for (let f = 0.02; f < 1; f += 0.03) {
      expect(M.room(M.TANKS[k], M.level(k, f)) / M.ROOMS[k]).toBeCloseTo(f, 1);
      expect(M.level(k, f)).toBeGreaterThan(M.level(k, f - 0.02));
    }
  });
  it('floats with empty tanks and is a little too heavy with full ones', () => {
    expect(M.lift(M.AFLOAT, 0)).toBeCloseTo(0, 6);
    expect(M.SEA - M.AFLOAT).toBeGreaterThan(0);
    expect(M.lift(3, 0)).toBeGreaterThan(8);
    expect(M.lift(3, M.ROOM)).toBeCloseTo(-M.HEAVY * M.SALT, 2);
  });
  it('has its flaps over the tanks and its holes under them', () => {
    for (const [i, t] of M.TANKS.entries()) for (const o of [M.HOLES[i], M.FLAPS[i]]) {
      expect(o.from).toBeGreaterThan(Math.min(t.from, t.to));
      expect(o.to).toBeLessThan(Math.max(t.from, t.to));
    }
  });
  it('stands on the ground without touching the surface', () => {
    expect(M.GROUND + M.MAST).toBeLessThan(M.SEA);
    expect(M.breathes(M.GROUND)).toBe(false);
    expect(M.breathes(M.AFLOAT)).toBe(true);
  });
});

describe('diving', () => {
  it('sinks when the flaps open, gently, and stays on the ground', () => {
    let fastest = 0;
    const b = run(M.afloat(), 18, -1, 0, false, (s) => (fastest = Math.min(fastest, s.vy)));
    expect(b.y).toBe(M.GROUND);
    expect(M.share(b)).toBeCloseTo(1, 3);
    expect(fastest).toBeGreaterThan(-0.6);
    expect(b.bottles).toBe(M.BOTTLES);
  });
  it('comes up when air pushes the water out, and floats again', () => {
    const b = run(run(sunk(), 10, 1), 50, 0);
    expect(b.y).toBeCloseTo(M.AFLOAT, 2);
    expect(M.share(b)).toBeLessThan(0.03);
    expect(M.calm(b, 0, 0, false)).toBe(true);
  });
  it('loses no air: bottles, tanks and bubbles together stay the same under water', () => {
    let gone = 0;
    const start = sunk();
    const b = run(start, 4, 1, 0, false, (s) => (gone += s.top + s.below));
    expect(M.breathes(b.y)).toBe(false);
    expect(b.bottles + b.air + gone).toBeCloseTo(start.bottles + start.air, 9);
    expect(b.air).toBeGreaterThan(2);
  });
  it('needs more air in the deep than at the surface', () => {
    expect(M.FULL_BLOW).toBeGreaterThan(M.ROOM * 1.4);
    expect(M.pressure(M.SEA - 10)).toBeCloseTo(2, 1);
  });
  it('never lets the child get stuck: whatever is done, there is air to come up again', () => {
    let b = M.afloat();
    for (let i = 0; i < 80; i++) b = run(b, 1.5, [1, -1, 0, 1, -0.5, -1, 0.6][(i * 5 + (i >> 2)) % 7], 0, i % 11 === 3);
    b = run(run(b, 25, 1), 20, 0);
    expect(M.breathes(b.y)).toBe(true);
    b = run(b, 20, 0);
    expect(b.bottles).toBeCloseTo(M.BOTTLES, 6);
  });
  it('stays down with a flap that cannot be shut, and all air bubbles out on top', () => {
    let top = 0;
    const down = run(M.afloat(), 20, 0, 0, true);
    expect(down.y).toBe(M.GROUND);
    const b = run(down, 20, 1, 0, true, (s) => (top += s.top));
    expect(b.y).toBe(M.GROUND);
    expect(M.share(b)).toBeGreaterThan(0.95);
    expect(top).toBeGreaterThan(15);
    // The rest is enough to come up once the flap is shut.
    expect(M.breathes(run(b, 12, 1).y)).toBe(true);
  });
  it('drives only when it does not stand on the ground', () => {
    expect(run(M.afloat(), 5, 0, 1).speed).toBeGreaterThan(1);
    expect(run(sunk(), 5, 0, 1).speed).toBe(0);
  });
  it('does not depend on how many pictures are drawn', () => {
    const ends = [60, 30, 20].map((rate) => run(run(M.afloat(), 12, -1, 0.5, false, () => {}, rate), 3, 1, 0.5, false, () => {}, rate));
    for (const b of ends) {
      expect(Math.abs(b.y - ends[0].y)).toBeLessThan(0.05);
      expect(Math.abs(b.way - ends[0].way)).toBeLessThan(0.05);
    }
  });
});

describe('model', () => {
  const setup = (): { model: ReturnType<typeof create>; wait: (seconds: number) => boolean; sane: () => void; height: () => number } => {
    const model = create(new Kit());
    const hull = model.root.children.flatMap((o) => o.children).find((o) => o.userData.part === 'rumpf')!;
    return {
      model,
      height: () => hull.parent!.position.y,
      wait: (seconds) => {
        let moves = true;
        for (let i = 0; i < seconds * 60; i++) moves = model.step(1 / 60);
        return moves;
      },
      sane: () =>
        model.root.traverse((o) => {
          for (const name of ['position', 'look', 'normal']) {
            const a = (o as Mesh | Points).geometry?.getAttribute(name);
            if (a) expect(Array.from(a.array).every(Number.isFinite), `${o.type} ${name}`).toBe(true);
          }
        }),
    };
  };
  it('rests until it is switched on, and again after a dive', () => {
    const { model, wait, sane, height } = setup();
    expect(wait(0.1)).toBe(false);
    model.setRunning(true);
    model.input('tauchen', -1);
    expect(wait(18)).toBe(true);
    sane();
    expect(height()).toBeCloseTo(M.GROUND, 3);
    model.input('tauchen', 0);
    model.setRunning(false);
    expect(wait(20)).toBe(false);
  });
  it('comes to rest with half full tanks as well', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.input('fahren', 0);
    model.input('tauchen', -1);
    wait(3);
    model.input('tauchen', 0);
    expect(wait(58)).toBe(false);
  });
  it('shows by itself what happens with the open flap, and comes up when it is shut', () => {
    const { model, wait, sane, height } = setup();
    model.setRunning(true);
    model.setExperiment(true);
    wait(26);
    sane();
    expect(height()).toBeCloseTo(M.GROUND, 3);
    model.setRunning(false);
    model.setRunning(true);
    wait(2);
    expect(height()).toBeCloseTo(M.GROUND, 3);
    model.setExperiment(false);
    wait(20);
    expect(height()).toBeGreaterThan(M.AFLOAT - 0.2);
  });
  it('rides forwards and backwards without a jump, and starts afresh afterwards', () => {
    const { model, wait, sane, height } = setup();
    model.setRunning(true);
    model.input('tauchen', -1);
    wait(9);
    const at = Array.from({ length: 2001 }, (_, i) => model.pathAt(i / 2000, new Vector3()));
    for (let i = 1; i < at.length; i++) expect(at[i].distanceTo(at[i - 1]), `at ${i / 2000}`).toBeLessThan(0.02);
    for (let i = 0; i <= 40; i++) {
      model.ride(i % 2 ? i / 40 : 1 - i / 40);
      model.step(1 / 60);
      sane();
    }
    model.ride(null);
    expect(height()).toBeCloseTo(M.AFLOAT, 6);
    model.setRunning(false);
    expect(wait(20)).toBe(false);
    // The lever that was held before the ride is forgotten.
    expect(height()).toBeCloseTo(M.AFLOAT, 2);
  });
});
