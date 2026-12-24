import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/dampflok/model';
import * as M from '../src/things/dampflok/motion';

const RAD = Math.PI / 180;
const HAND: M.Hand = { regulator: 0.5, astern: false, fireOut: false };
const run = (s: M.Engine, seconds: number, hand: Partial<M.Hand> = {}, watch: (s: M.Engine) => void = () => {}, rate = 60): M.Engine => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, { ...HAND, ...hand });
    watch(s);
  }
  return s;
};
const gap = (a: [number, number], b: [number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('valve gear', () => {
  it('keeps every rod at its length, wherever the wheels are', () => {
    for (let d = 0; d < 360; d += 7)
      for (const notch of [1, 0.4, 0, -1]) {
        const g = M.gear(d * RAD, notch);
        expect(gap(g.eccentric, g.tail)).toBeCloseTo(M.ECCENTRIC_ROD, 9);
        expect(gap(g.tail, [M.GEAR.link.x, M.GEAR.link.y])).toBeCloseTo(M.GEAR.link.tail, 9);
        expect(gap(g.block, g.top)).toBeCloseTo(M.GEAR.radius, 6);
        expect(gap(g.arm, g.bottom)).toBeCloseTo(M.GEAR.union, 6);
        expect(gap(g.top, g.bottom)).toBeCloseTo(M.GEAR.above + M.GEAR.below, 9);
      }
  });
  it('has just opened the port when the piston turns round, ahead and astern', () => {
    for (const notch of [1, -1])
      for (const front of [1, -1] as const) {
        const open = M.port(M.gear(front === 1 ? 0 : Math.PI, notch).valve, front);
        expect(open).toBeGreaterThan(0);
        expect(open).toBeLessThan(0.25);
      }
  });
  it('lets steam in on the side that pushes the engine ahead, and out on the other', () => {
    // A quarter turn after the front end the piston is on its way back.
    const ahead = M.gear(-90 * RAD, 1).valve;
    expect(M.port(ahead, 1)).toBeGreaterThan(0.3);
    expect(M.port(ahead, -1)).toBeLessThan(-0.5);
    // Astern it is the other way round.
    expect(M.port(M.gear(-90 * RAD, -1).valve, 1)).toBeLessThan(-0.5);
  });
  it('closes before the end of the stroke, so that the steam can spread out', () => {
    let shut = 0;
    for (let d = 0; d < 180; d++) if (M.port(M.gear(-d * RAD, 1).valve, 1) > 0) shut = d;
    expect(shut).toBeGreaterThan(95);
    expect(shut).toBeLessThan(135);
  });
  it('never reaches the ends of the chest', () => {
    for (let d = 0; d < 360; d += 5) for (const n of [1, -1]) expect(Math.abs(M.gear(d * RAD, n).valve)).toBeLessThan(0.07);
  });
});

describe('engine', () => {
  it('starts from every position of the wheels, in both directions', () => {
    for (let d = 0; d < 360; d += 10)
      for (const astern of [false, true]) {
        const s = run({ ...M.parked(), angle: d * RAD, notch: astern ? -1 : 1 }, 3, { regulator: 0.3, astern });
        expect(astern ? -s.speed : s.speed).toBeGreaterThan(0.2);
      }
  });
  it('puffs four times for each turn of the wheels', () => {
    let s = run(M.parked(), 8);
    const [angle, puffs] = [s.angle, s.puffs];
    while (angle - s.angle < 20 * Math.PI) s = M.step(s, 1 / 60, HAND);
    expect(Math.abs(s.puffs - puffs - 40)).toBeLessThanOrEqual(1);
  });
  it('rolls without slipping', () => {
    const s = run(M.parked(), 9);
    expect(s.way).toBeCloseTo(-(s.angle - M.parked().angle) * M.WHEEL, 6);
  });
  it('is faster with more steam, but not too fast to watch', () => {
    const v = [0.15, 0.5, 1].map((regulator) => run(M.parked(), 30, { regulator }).speed);
    expect(v[1]).toBeGreaterThan(v[0] + 0.5);
    expect(v[2]).toBeGreaterThan(v[1] + 0.5);
    expect(v[2]).toBeLessThan(7);
  });
  it('comes to a stop and to rest without steam', () => {
    const s = run(run(M.parked(), 15), 15, { regulator: 0 });
    expect(s.speed).toBe(0);
    expect(M.step(s, 1 / 60, { ...HAND, regulator: 0 }).way).toBe(s.way);
  });
  it('turns round when the driver changes the direction', () => {
    expect(run(run(M.parked(), 10), 20, { astern: true }).speed).toBeLessThan(-1);
  });
  it('gets weaker without a fire and stops, and builds up steam again', () => {
    const tired = run(run(M.parked(), 5), 60, { fireOut: true });
    expect(tired.boiler).toBeLessThan(2.5);
    expect(tired.speed).toBe(0);
    expect(run(tired, 20).boiler).toBeGreaterThan(9);
  });
  it('does the same with few or many pictures a second', () => {
    const [a, b] = [run(M.parked(), 12, {}, undefined, 20), run(M.parked(), 12)];
    expect(Math.abs(a.way - b.way)).toBeLessThan(0.05 * b.way);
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
  const loud = (model: ReturnType<typeof create>): number => Math.max(model.sound!().hiss, ...model.sound!().tones.map((t) => t.power));

  it('is silent until somebody plays, and gets quiet by itself while it drives on', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    wait(1);
    expect(loud(model)).toBe(0);
    model.input('regler', 0.6);
    let most = 0;
    for (let i = 0; i < 400; i++) {
      model.step(1 / 60);
      most = Math.max(most, loud(model));
    }
    expect(most).toBeGreaterThan(0.3);
    wait(20);
    for (let i = 0; i < 60; i++) {
      expect(model.step(1 / 60)).toBe(true);
      expect(loud(model)).toBe(0);
    }
    model.input('pfeife', 1);
    wait(0.2);
    expect(loud(model)).toBeGreaterThan(0.4);
    wait(2);
    expect(Math.max(...model.sound!().tones.map((t) => t.power))).toBe(0);
  });
  it('comes to rest when it is switched off, also in the middle of the experiment', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.setExperiment(true);
    wait(10);
    model.setExperiment(false);
    model.setRunning(false);
    expect(wait(60)).toBe(false);
  });
  it('starts afresh after a ride', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.input('regler', 1);
    wait(4);
    for (const s of [0, 0.4, 0.7, 1, 0.6, 0]) model.ride(s);
    model.ride(null);
    expect(model.value('regler')).toBe(0);
    expect(wait(20)).toBe(false);
  });
  it('draws only clouds that have already left the chimney', () => {
    const { model, wait } = setup();
    const fine = (): void =>
      model.root.traverse((o) => {
        const g = (o as Mesh).geometry;
        for (const name of ['position', 'look']) if (g?.getAttribute(name)) expect(Array.from(g.getAttribute(name).array).every(Number.isFinite)).toBe(true);
      });
    model.setRunning(true);
    model.input('regler', 1);
    for (let i = 0; i < 40; i++) {
      wait(0.1);
      fine();
    }
    model.ride(0.9);
    model.ride(0.95);
    fine();
  });
});
