import { describe, expect, it } from 'vitest';
import * as M from '../src/things/regenschirm/motion';

const degrees = (a: number): number => (a * 180) / Math.PI;
const run = (u: M.Umbrella, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) u.step(1 / 60);
};
const lengthOf = (points: [number, number][]): number => points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0);

describe('regenschirm', () => {
  it('keeps every strut at its length, wherever the slider stands', () => {
    for (let d = M.OPEN; d <= M.SHUT; d += 0.7) {
      const { a, k } = M.frameAt(d);
      const [x, y] = M.along(a, k, M.JOINT);
      expect(Math.hypot(x - M.HINGE.slider, d - y)).toBeCloseTo(M.STRUT, 1);
    }
  });

  it('opens a stick into a roof of a good metre', () => {
    const wide = (d: number): number => 2 * M.ribAt(d, 0).at(-1)![0];
    expect(wide(M.SHUT)).toBeLessThan(7);
    expect(wide(M.OPEN)).toBeCloseTo(105, 0);
    // The tips travel much further than the slider.
    expect((wide(M.OPEN) - wide(M.SHUT)) / 2).toBeGreaterThan(1.5 * (M.SHUT - M.OPEN));
  });

  it('bends the ribs only on the last stretch, when the cloth is tight', () => {
    expect(M.frameAt(M.TIGHT + 0.5).k).toBe(0);
    expect(M.frameAt(M.OPEN).k * M.RIB).toBeGreaterThan(0.5);
    let last = -1;
    for (let d = M.SHUT; d >= M.OPEN; d -= 0.5) {
      const [x] = M.ribAt(d, 0).at(-1)!;
      expect(x).toBeLessThan(M.RIM + 0.1);
      const { a } = M.frameAt(d);
      expect(degrees(a)).toBeGreaterThan(last);
      last = degrees(a);
    }
  });

  it('never stretches ribs or cloth, not even inside out', () => {
    for (const d of [M.SHUT, 45, M.TIGHT, 33, M.OPEN]) for (const w of [0, 0.2, 0.5, M.OVER]) expect(lengthOf(M.ribAt(d, w))).toBeCloseTo(M.RIB, 0);
    for (const [u, wide] of M.WIDE.entries()) {
      const [x] = M.ribAt(M.OPEN, 0)[u];
      expect(M.fold(wide, 2 * x * Math.sin(Math.PI / M.RIBS))).toBeCloseTo(0, 5);
    }
    // Half of the panel and the gap make a triangle: the cloth keeps its width.
    expect(2 * Math.hypot(M.fold(30, 12), 6)).toBeCloseTo(30, 5);
  });

  it('has a spring that is strong enough to open it, and pulls hardest when it is shut', () => {
    expect(M.pull(M.SHUT)).toBeGreaterThan(2 * M.pull(M.OPEN));
    for (let d = M.SHUT; d >= M.OPEN; d -= 0.5) expect(M.pull(d)).toBeGreaterThan(M.push(d));
  });

  it('stays shut until somebody presses the button, then opens by itself', () => {
    const u = new M.Umbrella();
    u.grab(0);
    run(u, 2);
    expect(u.shut).toBe(true);
    run(u, 5);
    expect(u.shut).toBe(true);
    u.press();
    let seconds = 0;
    let last = u.d;
    while (u.sprung && seconds < 10) {
      u.step(1 / 60);
      seconds += 1 / 60;
      expect(u.d).toBeLessThanOrEqual(last);
      last = u.d;
    }
    expect(u.d).toBe(M.OPEN);
    expect(seconds).toBeGreaterThan(0.5);
    expect(seconds).toBeLessThan(4);
    run(u, 1);
    expect(u.calm).toBe(true);
  });

  it('turns over in the wind, one rib after the other, and comes back when it is closed once', () => {
    const u = new M.Umbrella();
    u.storm(true);
    const order: number[] = [];
    for (let i = 0; i < 600; i++) {
      u.step(1 / 60);
      order.push(u.turned);
    }
    expect(u.turned).toBe(M.RIBS);
    // Not all in the same moment.
    expect(new Set(order).size).toBeGreaterThan(2);
    const tip = (): number => M.ribs(u)[0].at(-1)![1];
    expect(tip()).toBeGreaterThan(0);
    // Without wind it stays like this: only closing brings the ribs back.
    u.without = false;
    run(u, 6);
    expect(u.turned).toBe(M.RIBS);
    u.storm(false);
    run(u, 6);
    expect([u.turned, u.d, u.calm]).toEqual([0, M.OPEN, true]);
    expect(tip()).toBeLessThan(-20);
  });

  it('holds against a light wind', () => {
    const u = new M.Umbrella();
    u.wind = M.ENOUGH * 0.6;
    for (let i = 0; i < 300; i++) {
      u.wind = M.ENOUGH * 0.6;
      u.step(1 / 240);
    }
    expect(u.turned).toBe(0);
  });

  it('keeps the teddy dry only while the roof is open', () => {
    const after = (d: number, w: number, wind: number, rate = 60): M.Rain => {
      const all = Array.from({ length: M.RIBS }, () => M.ribAt(d, w));
      const rain = new M.Rain(200);
      for (let i = 0; i < rate * 15; i++) rain.step(1 / rate, true, all, wind);
      return rain;
    };
    const open = after(M.OPEN, 0, 0);
    expect([open.hits, open.wet]).toEqual([0, 0]);
    // Also on a slow tablet, where a drop falls 8 cm from one picture to the next.
    for (const rate of [20, 25, 33]) expect(after(M.OPEN, 0, 0, rate).hits).toBe(0);
    expect(open.drops.some((d) => d.state === 'runs')).toBe(true);
    expect(after(M.SHUT, 0, 0).wet).toBeGreaterThan(0.5);
  });

  it('lets drops run down the roof and fall from its edge', () => {
    const all = Array.from({ length: M.RIBS }, () => M.ribAt(M.OPEN, 0));
    for (const angle of [0.1, 1.3, 2.6, 4, 5.8]) {
      const [x, y, z] = M.onRoof(all, angle, 30);
      const [high, u] = M.roofAt(all, x, z)!;
      expect(high).toBeCloseTo(y, 1);
      expect(u).toBeCloseTo(30, 0);
    }
    expect(M.roofAt(all, 60, 0)).toBeNull();
  });
});
