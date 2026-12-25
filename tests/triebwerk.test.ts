import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/triebwerk/model';
import * as M from '../src/things/triebwerk/motion';

const DT = 1 / 60;
const run = (jet: M.Jet, seconds: number, each: (at: number) => void = () => {}): M.Jet => {
  for (let i = 0; i < seconds * 60; i++) {
    jet.step(DT);
    each(i * DT);
  }
  return jet;
};
const started = (lever = 0): M.Jet => run(Object.assign(new M.Jet(), { on: true, lever }), 26);

describe('Triebwerk', () => {
  it('fits together: shaft, wheels, case, cowl and duct lie one around the other', () => {
    for (let x = 0.4; x > -1.5; x -= 0.02) {
      expect(M.along(M.INNER, x)).toBeGreaterThan(0.11); // room for both shafts
      expect(M.along(M.OUTER, x)).toBeGreaterThan(M.along(M.INNER, x) + 0.03);
      expect(M.along(M.COWL, x)).toBeGreaterThan(M.along(M.OUTER, x) + 0.022);
      if (x > -1.1) expect(M.along(M.DUCT, x)).toBeGreaterThan(M.along(M.COWL, x) + 0.1);
      if (x > -1.05) expect(M.along(M.SKIN, x)).toBeGreaterThan(M.along(M.DUCT, x) + 0.02);
    }
    for (let i = 1; i < M.WHEELS.length; i++) expect(M.WHEELS[i - 1].x - M.WHEELS[i].x).toBeGreaterThan(0.07);
  });

  it('squeezes the air: the way through the core gets narrower up to the fire', () => {
    const area = (x: number): number => M.along(M.OUTER, x) ** 2 - M.along(M.INNER, x) ** 2;
    expect(area(0.4) / area(-0.6)).toBeGreaterThan(2.5);
    // Behind the fire the gas needs more and more room.
    expect(area(-1.42)).toBeGreaterThan(area(-1.05) * 2);
  });

  it('gets four fifths of its push from the big wheel, and about 100 kilonewtons in all', () => {
    expect(M.THRUST).toBeGreaterThan(87_000);
    expect(M.THRUST).toBeLessThan(121_000);
    expect(M.MOST.fan / M.THRUST).toBeGreaterThan(0.75);
    expect(M.MOST.fan / M.THRUST).toBeLessThan(0.9);
  });

  it('starts in the right order: starter, fuel at a fifth, starter off at half', () => {
    const jet = Object.assign(new M.Jet(), { on: true });
    let lit = 0;
    let off = 0;
    run(jet, 22, () => {
      if (!lit && jet.flame > 0) lit = jet.core;
      if (!off && lit && !jet.starter) off = jet.core;
    });
    expect(lit).toBeCloseTo(0.2, 1);
    expect(off).toBeCloseTo(0.5, 1);
    expect(jet.core).toBeGreaterThan(0.54);
    expect(jet.core).toBeLessThan(0.62);
    expect(jet.fan).toBeGreaterThan(0.17);
    expect(jet.fan).toBeLessThan(0.25);
  });

  it('pushes hard with the lever, and the needle follows', () => {
    const jet = started(1);
    const { fan, core } = jet.thrust;
    expect(fan + core).toBeGreaterThan(0.9);
    expect(fan + core).toBeLessThan(1.02);
    expect(jet.shove).toBeCloseTo((fan + core) * 0.07, 2);
    // The inner shaft turns almost three times as slowly.
    const [a, b] = [jet.turnFan, jet.turnCore];
    run(jet, 5);
    expect((jet.turnCore - b) / (jet.turnFan - a)).toBeGreaterThan(2.6);
    expect((jet.turnCore - b) / (jet.turnFan - a)).toBeLessThan(3);
  });

  it('opens the reverser only while it turns slowly, and then pulls back, but much weaker', () => {
    const jet = started(1);
    jet.wish = true;
    run(jet, 16, () => {
      if (jet.rev > 0 && jet.rev < 1) expect(jet.fan).toBeLessThan(0.42);
    });
    expect(jet.rev).toBe(1);
    const back = jet.thrust.fan + jet.thrust.core;
    expect(back).toBeLessThan(-0.1);
    expect(back).toBeGreaterThan(-0.35);
    expect(jet.shove).toBeLessThan(0);
    jet.wish = false;
    run(jet, 16);
    expect(jet.rev).toBe(0);
    expect(jet.thrust.fan).toBeGreaterThan(0.6);
  });

  it('gets nowhere without fire: the starter alone reaches about a quarter', () => {
    const jet = Object.assign(new M.Jet(), { on: true, out: true, lever: 1 });
    run(jet, 40);
    expect(jet.core).toBeGreaterThan(0.2);
    expect(jet.core).toBeLessThan(0.3);
    expect(jet.fan).toBe(0);
    // And a running engine loses its push when the fire goes out.
    const other = started(1);
    other.out = true;
    run(other, 4);
    expect(other.thrust.fan + other.thrust.core).toBeLessThan(0.2);
  });

  it('keeps the air inside the walls', () => {
    for (let u = 0; u <= 1; u += 0.1) {
      for (let x = 1.5; x > -1.1; x -= 0.05) {
        expect(M.coldAt(x, u)).toBeLessThan(M.along(M.DUCT, x));
        if (x < 0.45) expect(M.coldAt(x, u)).toBeGreaterThan(M.along(M.COWL, x));
      }
      for (let x = 0.4; x > -1.7; x -= 0.05) {
        expect(M.hotAt(x, u)).toBeLessThan(M.along(M.OUTER, x));
        expect(M.hotAt(x, u)).toBeGreaterThan(M.along(M.INNER, x));
      }
    }
    // The reverser throws the air out to the side and forwards.
    const [far, high] = M.backAt(M.END, 0.5);
    expect(high).toBeGreaterThan(1.5);
    expect(far).toBeGreaterThan(M.backAt(-0.75, 0.5)[0]);
  });

  it('is hottest in the fire and cooler behind every wheel', () => {
    expect(M.heatAt(-0.9, 1, 1)).toBeGreaterThan(1300);
    expect(M.heatAt(-0.6, 1, 1)).toBeLessThan(520);
    expect(M.heatAt(-1.6, 1, 1)).toBeLessThan(M.heatAt(-1.1, 1, 1));
    expect(M.heatAt(-0.9, 0, 0)).toBeCloseTo(15, 0);
  });

  it('rides from the front to the back without a jump', () => {
    let last = Infinity;
    for (let s = 0; s <= 1; s += 0.01) {
      const { x } = M.rideAt(s);
      expect(x).toBeLessThanOrEqual(last);
      if (last < 5) expect(last - x).toBeLessThan(0.15);
      last = x;
    }
  });

  it('runs down and rests within a minute, also with the reverser open', () => {
    for (const reverse of [false, true]) {
      const machine = create(new Kit());
      machine.setRunning(true);
      machine.input('schub', 1);
      if (reverse) machine.input('umkehr', 1);
      for (let i = 0; i < 30 * 60; i++) machine.step(DT);
      machine.setRunning(false);
      let moving = true;
      let at = 0;
      while (moving && at++ < 60 * 60) moving = machine.step(DT);
      expect(moving).toBe(false);
    }
  });

  it('can only be heard after somebody has touched it', () => {
    const machine = create(new Kit());
    machine.setRunning(true);
    for (let i = 0; i < 25 * 60; i++) machine.step(DT);
    expect(machine.sound!().hiss).toBe(0);
    machine.input('schub', 1);
    for (let i = 0; i < 3 * 60; i++) machine.step(DT);
    expect(machine.sound!().hiss).toBeGreaterThan(0.1);
    for (let i = 0; i < 5 * 60; i++) machine.step(DT);
    expect(machine.sound!().hiss).toBe(0);
  });
});
