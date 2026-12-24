import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { inWedge } from '../src/engine/materials';
import { create } from '../src/things/betonmischer/model';
import * as M from '../src/things/betonmischer/motion';

const run = (s: M.Mixer, seconds: number, slide: number, forgotten = false, watch: (s: M.Mixer) => void = () => {}, rate = 60): M.Mixer => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, slide, forgotten);
    watch(s);
  }
  return s;
};

describe('drum', () => {
  it('holds as much as its shape says', () => {
    let whole = 0;
    for (let i = 1; i < M.DRUM.length; i++) {
      const [[a0, r0], [a1, r1]] = [M.DRUM[i - 1], M.DRUM[i]];
      whole += ((a1 - a0) * Math.PI * (r0 * r0 + r0 * r1 + r1 * r1)) / 3;
    }
    expect(Math.abs(M.volume(9, 0) - whole)).toBeLessThan(0.01 * whole);
    for (const v of [0.5, 3, 4.2]) expect(M.volume(M.level(v, M.FLAT), M.FLAT)).toBeCloseTo(v, 3);
  });
  it('keeps a full load in at rest, because the opening is higher', () => {
    expect(M.mouth(M.LOAD, M.FLAT)).toBeLessThan(-M.LIP);
    expect(M.volume(M.FLAT * M.LONG - M.LIP, M.FLAT)).toBeGreaterThan(1.5 * M.LOAD);
  });
  it('moves its spirals one pitch for each turn, to the cab while it mixes', () => {
    expect(M.wander(2 * Math.PI)).toBeCloseTo(-M.PITCH, 9);
  });
});

describe('mixing and unloading', () => {
  it('loses nothing while it mixes', () => {
    const s = run(M.parked(), 60, 0);
    expect(s.rpm).toBe(M.FASTEST);
    expect(s.amount).toBe(M.START);
    expect(s.mould).toBe(0);
  });
  it('is emptied by turning the other way, faster with more turns', () => {
    const empty = (slide: number): number => {
      let s = M.parked();
      let t = 0;
      while (s.amount > 0 && t < 300) {
        s = M.step(s, 1 / 60, slide, false);
        t += 1 / 60;
      }
      return t;
    };
    const [fast, slow] = [empty(1), empty(0.75)];
    expect(fast).toBeGreaterThan(12);
    expect(fast).toBeLessThan(45);
    expect(slow).toBeGreaterThan(1.6 * fast);
    expect(slow).toBeLessThan(200);
  });
  it('never brings out more than the screw can carry', () => {
    run(M.parked(), 40, 1, false, (s) => {
      if (s.amount > 0.25) expect(s.out).toBeLessThanOrEqual((Math.abs(s.rpm) / 60) * M.PITCH * Math.PI * M.LIP ** 2 + 1e-9);
    });
  });
  it('loses no concrete on the way', () => {
    let s = M.refill(run(M.parked(), 4, 1));
    const all = M.total(s);
    s = { ...s, leaving: false };
    for (const slide of [0, 1, 0.3, 1]) s = run(s, 12, slide, false, (x) => expect(M.total(x)).toBeCloseTo(all, 6));
  });
  it('never fills the mould over its edge, however often more is ordered', () => {
    let s = M.parked();
    for (let i = 0; i < 8; i++) s = run(M.refill(s), 9, i % 3 ? 1 : 0, false, (x) => expect(x.amount + x.mould).toBeLessThanOrEqual(2 * M.LOAD));
    expect(s.mould).toBeLessThanOrEqual(M.LOAD);
    s = run(M.refill(run(s, 60, 1)), 90, 1);
    expect(s.mould).toBeCloseTo(M.LOAD, 6);
  });
  it('does the same with few or many pictures a second', () => {
    const [a, b] = [run(M.parked(), 14, 1, false, undefined, 20), run(M.parked(), 14, 1)];
    expect(Math.abs(a.mould - b.mould)).toBeLessThan(0.06);
  });
});

describe('forgotten drum', () => {
  it('sets hard, turns as one lump and gives nothing back', () => {
    let s = run(M.parked(), 12, 0.2, true);
    expect(s.set).toBe(1);
    s = run(s, 10, 1, true);
    expect(s.amount).toBe(M.START);
    expect(s.mould).toBe(0);
    expect(Math.abs(s.stuck)).toBeGreaterThan(6);
  });
  it('lets new concrete run past the lump', () => {
    let s = run(M.parked(), 12, 0.2, true);
    s = run(M.refill(s), 12, 0.5, true);
    expect(s.amount).toBe(M.START);
    expect(s.mould).toBeCloseTo(M.LOAD - M.START, 6);
  });
  it('is soft again afterwards', () => {
    const s = run(run(M.parked(), 12, 0.2, true), 40, 1);
    expect(s.set).toBe(0);
    expect(s.amount).toBe(0);
  });
});

describe('model', () => {
  const setup = (): { model: ReturnType<typeof create>; wait: (seconds: number) => boolean } => {
    const model = create(new Kit());
    return {
      model,
      wait: (seconds) => {
        let moves = true;
        for (let i = 0; i < seconds * 60; i++) moves = model.step(1 / 60);
        return moves;
      },
    };
  };
  it('mixes at once when it is switched on, and comes to rest when it is off', () => {
    const { model, wait } = setup();
    expect(wait(0.1)).toBe(false);
    model.setRunning(true);
    expect(model.value('trommel')).toBeLessThan(0.4);
    expect(wait(5)).toBe(true);
    model.input('trommel', 0.5);
    expect(wait(12)).toBe(false);
    model.input('trommel', 1);
    model.input('laden', 1);
    wait(6);
    model.setRunning(false);
    expect(wait(20)).toBe(false);
  });
  it('comes to rest in the middle of the experiment and after it', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.setExperiment(true);
    model.input('trommel', 0.5);
    expect(wait(16)).toBe(false);
    model.setExperiment(false);
    model.setRunning(false);
    expect(wait(16)).toBe(false);
  });
  it('keeps the experiment when it is switched off and on again', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.setExperiment(true);
    wait(1);
    model.setRunning(false);
    wait(1);
    model.setRunning(true);
    wait(0.5);
    // Nobody turns the drum while the concrete sets.
    const turns = (): number[] => {
      const all: number[] = [];
      model.root.traverse((o) => all.push(o.rotation.x, o.rotation.z));
      return all;
    };
    const before = turns();
    wait(0.5);
    expect(turns()).toEqual(before);
    model.setExperiment(false);
    wait(3);
    expect(turns()).not.toEqual(before);
  });
  it('starts afresh after a ride, and draws only real places on the way', () => {
    const { model, wait } = setup();
    for (let i = 0; i <= 40; i++) {
      model.ride(i % 2 ? i / 40 : 1 - i / 40);
      model.root.traverse((o) => {
        const p = (o as Mesh).geometry?.getAttribute('position');
        if (p && (o as Mesh).visible) expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
      });
    }
    model.ride(null);
    expect(wait(4)).toBe(false);
  });
});

it('a gap in a turning part stays in front of the viewer', () => {
  for (const turn of [0, 1, 3, -8]) {
    const wedge = { angle: { value: Math.PI }, turn: { value: turn } };
    // A place in the world, seen from the turned part.
    const own = (y: number, z: number): [number, number] => [y * Math.cos(turn) + z * Math.sin(turn), -y * Math.sin(turn) + z * Math.cos(turn)];
    expect(inWedge(wedge, ...own(0.3, -1))).toBe(true);
    expect(inWedge(wedge, ...own(0.3, 1))).toBe(false);
  }
});
