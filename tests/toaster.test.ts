import { describe, expect, it } from 'vitest';
import { BREAD, HURRY, MAGNET, SLED, SPRING, TRAVEL, browning, calm, fresh, glowing, powered, pull, smoke, steam, step, timeFor, wish, type Toaster, type Wish } from '../src/things/toaster/motion';

const DT = 1 / 60;
/** Presses the lever for 0.7 seconds, lets go, and watches. */
function toast(set: Partial<Wish> = {}, seconds = 30, from: Toaster = fresh(), each: (t: Toaster, at: number) => void = () => {}): Toaster {
  const w = { ...wish(), plug: true, ...set };
  let t = from;
  for (let i = 0; i < seconds * 60; i++) {
    w.lever = i < 42 ? -1 : (set.lever ?? 0);
    t = step(t, w, DT);
    each(t, i * DT);
  }
  return t;
}

describe('toaster', () => {
  it('stays down only while current flows', () => {
    expect(toast({}, 3).held).toBe(true);
    expect(toast({}, 3).y).toBeCloseTo(-TRAVEL);
    const dead = toast({ plug: false }, 3);
    expect(dead.held).toBe(false);
    expect(dead.y).toBeCloseTo(0);
    expect(dead.wire).toBeCloseTo(293);
  });

  it('closes the switch only at the very bottom', () => {
    const w = { ...wish(), plug: true, lever: -0.6 };
    let t = fresh();
    for (let i = 0; i < 120; i++) t = step(t, w, DT);
    expect(t.y).toBeLessThan(-4);
    expect(t.y).toBeGreaterThan(-TRAVEL + 0.3);
    expect(powered(t, w)).toBe(false);
  });

  it('has a magnet stronger than the spring, and a spring stronger than the weight', () => {
    expect(MAGNET).toBeGreaterThan(SPRING.bottom * 1.5);
    expect(pull(0)).toBeGreaterThan((SLED + BREAD) * 9.81 + 0.8);
  });

  it('waits exactly as long as the timer needs, twelve times as fast', () => {
    for (const knob of [0, 0.5, 1]) {
      let [from, to] = [0, 0];
      toast({ knob }, 25, fresh(), (t, at) => {
        if (t.held && !from) from = at;
        if (t.held) to = at;
      });
      expect(to - from).toBeCloseTo(timeFor(knob) / HURRY, 0);
    }
    expect(timeFor(0)).toBeGreaterThan(60);
    expect(timeFor(1)).toBeLessThan(240);
  });

  it('dries the bread first and browns it afterwards', () => {
    toast({ knob: 1 }, 14, fresh(), (t) => {
      if (t.damp > 0.05) {
        expect(t.heat).toBeLessThanOrEqual(374);
        expect(t.brown).toBeLessThan(0.05);
      }
    });
    expect(browning(520) / browning(440)).toBeGreaterThan(3);
  });

  it('gives white, golden and dark bread along the knob, never black', () => {
    const [light, golden, dark] = [0, 0.45, 1].map((knob) => toast({ knob }, 25).brown);
    expect(light).toBeLessThan(0.4);
    expect(golden).toBeGreaterThan(0.6);
    expect(golden).toBeLessThan(1.4);
    expect(dark).toBeGreaterThan(1.7);
    expect(dark).toBeLessThan(2.7);
  });

  it('throws the bread up, and it lands on the sled again', () => {
    let [high, free] = [0, 0];
    const end = toast({}, 25, fresh(), (t) => {
      expect(t.bread).toBeGreaterThanOrEqual(t.y - 1e-6);
      expect(t.y).toBeLessThanOrEqual(1e-9);
      high = Math.max(high, t.bread);
      if (t.bread > t.y + 0.5) free++;
    });
    expect(high).toBeGreaterThan(3);
    // It must not fly out: half of the slice stays in the slot.
    expect(high).toBeLessThan(8);
    expect(free).toBeGreaterThan(5);
    expect(end.bread).toBeCloseTo(0);
    expect(end.knocks).toBeGreaterThanOrEqual(1);
  });

  it('lets go early when the lever is pulled up', () => {
    let t = toast({}, 4);
    expect(t.held).toBe(true);
    const w = { ...wish(), plug: true, lever: 1 };
    for (let i = 0; i < 60; i++) t = step(t, w, DT);
    expect(t.y).toBeCloseTo(0);
    expect(t.brown).toBeLessThan(0.1);
  });

  it('burns the bread when the magnet never lets go, and only then', () => {
    let worst = 0;
    toast({ knob: 1 }, 25, fresh(), (t) => (worst = Math.max(worst, smoke(t))));
    expect(worst).toBeLessThan(0.75);
    const burnt = toast({ stuck: true }, 25);
    expect(burnt.held).toBe(true);
    expect(burnt.brown).toBe(3);
    expect(smoke(burnt)).toBeGreaterThan(0.9);
    expect(steam(burnt)).toBe(0);
  });

  it('gives new slices after they have left the picture', () => {
    let t: Toaster = { ...toast({}, 25), swap: 1 };
    const before = t.brown;
    t = step(t, wish(), 0.3);
    expect(t.brown).toBe(before);
    for (let i = 0; i < 100; i++) t = step(t, wish(), DT);
    expect([t.brown, t.damp, t.swap]).toEqual([0, 1, 0]);
  });

  it('glows while it heats, goes dark afterwards and comes to rest', () => {
    expect(glowing(toast({}, 5).wire)).toBeGreaterThan(0.7);
    const w = { ...wish(), plug: true };
    const end = toast({ knob: 1 }, 40);
    expect(glowing(end.wire)).toBe(0);
    expect(calm(end, w)).toBe(true);
  });

  it('gives the same result at 20 and at 120 pictures a second', () => {
    const run = (dt: number): Toaster => {
      const w = { ...wish(), plug: true };
      let t = fresh();
      for (let at = 0; at < 9; at += dt) t = step(t, { ...w, lever: at < 0.7 ? -1 : 0 }, dt);
      return t;
    };
    const [slow, fast] = [run(1 / 20), run(1 / 120)];
    expect(slow.damp).toBeCloseTo(fast.damp, 1);
    expect(Math.abs(slow.heat - fast.heat)).toBeLessThan(8);
    expect(Math.abs(slow.charge - fast.charge)).toBeLessThan(0.02);
  });
});
