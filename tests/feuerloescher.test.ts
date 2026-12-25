import { describe, expect, it } from 'vitest';
import * as M from '../src/things/feuerloescher/motion';

const run = (e: M.Extinguisher, seconds: number, each?: () => void): void => {
  for (let i = 0; i < seconds * 60; i++) {
    e.step(1 / 60);
    each?.();
  }
};
const ready = (): M.Extinguisher => {
  const e = new M.Extinguisher();
  e.switch(true);
  e.pull();
  run(e, 0.6);
  e.strike();
  run(e, 3);
  return e;
};

describe('feuerloescher', () => {
  it('holds six kilograms of powder and still has room', () => {
    const e = new M.Extinguisher();
    expect(e.litres).toBeLessThan(M.ROOM);
    expect(e.litres / M.ROOM).toBeGreaterThan(0.75);
    expect(M.below(M.levelOf(3))).toBeCloseTo(3, 3);
    expect(e.bar).toBe(0);
  });

  it('is blocked until the pin is out', () => {
    const e = new M.Extinguisher();
    e.switch(true);
    e.strike();
    e.squeeze = 1;
    run(e, 3);
    expect([e.struck, e.knob, e.gas, e.powder]).toEqual([false, 0, 0, M.POWDER]);
  });

  it('gets its pressure only from the cartridge, up to 10 to 15 bar', () => {
    const e = ready();
    run(e, 4);
    expect(e.cartridge).toBe(0);
    expect(e.gas).toBeCloseTo(M.GAS, 6);
    expect(e.bar).toBeGreaterThan(9);
    expect(e.bar).toBeLessThan(15);
    expect(e.powder).toBe(M.POWDER);
  });

  it('empties in about twenty seconds, and the pressure sinks on the way', () => {
    const e = ready();
    e.squeeze = 1;
    const first = e.bar;
    let seconds = 0;
    let before = Infinity;
    while (e.out.powder > 0 || seconds < 1) {
      e.step(1 / 60);
      seconds += 1 / 60;
      if (seconds > 1) expect(e.bar).toBeLessThanOrEqual(before + 1e-9);
      before = e.bar;
      if (seconds > 60) break;
    }
    expect(seconds).toBeGreaterThan(16);
    expect(seconds).toBeLessThan(28);
    expect(before).toBeLessThan(0.7 * first);
    expect(e.powder).toBeLessThan(0.03 * M.POWDER);
    run(e, 30);
    expect(e.bar).toBeLessThan(0.3);
  });

  it('puts the fire out with powder, but not with a short puff', () => {
    const e = ready();
    run(e, 10);
    expect(e.fire).toBeGreaterThan(0.9);
    e.squeeze = 1;
    run(e, 0.8);
    e.squeeze = 0;
    run(e, 12);
    expect(e.fire).toBeGreaterThan(0.8);
    e.squeeze = 1;
    run(e, 6);
    expect(e.fire).toBe(0);
    e.squeeze = 0;
    run(e, 5);
    expect(e.fire).toBe(0);
    e.again();
    run(e, 8);
    expect([e.pin, e.powder]).toEqual([true, M.POWDER]);
    expect(e.fire).toBeGreaterThan(0.5);
  });

  it('lets only the gas out when it is upside down', () => {
    const e = new M.Extinguisher();
    e.switch(true);
    e.trouble(true);
    run(e, 15);
    expect(e.tilt).toBe(1);
    expect(e.dips).toBe(false);
    expect(e.powder).toBe(M.POWDER);
    expect(e.bar).toBeLessThan(0.5);
    expect(e.fire).toBeGreaterThan(0.9);
  });

  it('comes to rest when it is switched off', () => {
    const e = ready();
    e.squeeze = 1;
    run(e, 3);
    e.switch(false);
    run(e, 25);
    expect(e.calm).toBe(true);
  });
});
