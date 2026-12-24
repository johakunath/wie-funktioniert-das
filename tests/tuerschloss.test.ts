import { describe, expect, it } from 'vitest';
import { KEYS, LOCK, PIN_LENGTH, SHEAR, boltOut, free, misfit, pinTop } from '../src/things/tuerschloss/motion';

describe('pins', () => {
  it('all end on the shear line with the right key', () => {
    for (const m of misfit('right', 0)) expect(m).toBeCloseTo(0, 1);
    expect(free('right', 0)).toBe(true);
  });
  it('do not with the wrong key, and one direction is not enough: some are too high, some too low', () => {
    const m = misfit('wrong', 0);
    expect(free('wrong', 0)).toBe(false);
    expect(Math.max(...m)).toBeGreaterThan(0.3);
    expect(Math.min(...m)).toBeLessThan(-0.3);
  });
  it('block the core without a key: every housing pin reaches into it', () => {
    LOCK.pins.forEach((_, i) => {
      expect(pinTop('right', LOCK.pull, i)).toBe(LOCK.stop);
      expect(LOCK.stop - PIN_LENGTH[i]).toBeGreaterThan(SHEAR + 0.3);
    });
  });
  it('block it while the right key is only half in', () => {
    for (const out of [1, 3, 9, 18]) expect(free('right', out)).toBe(false);
  });
  it('move smoothly over the teeth, without jumps', () => {
    for (const key of Object.keys(KEYS) as (keyof typeof KEYS)[])
      for (let i = 0; i < 5; i++)
        for (let out = 0; out < LOCK.pull; out += 0.05) expect(Math.abs(pinTop(key, out + 0.05, i) - pinTop(key, out, i))).toBeLessThan(0.12);
  });
});

describe('bolt', () => {
  it('moves only while the cam holds it, about 20 mm in one turn', () => {
    expect(boltOut(0)).toBeCloseTo(0);
    expect(boltOut(0.3)).toBeCloseTo(0);
    expect(boltOut(0.5)).toBeGreaterThan(9);
    expect(boltOut(0.7)).toBeCloseTo(boltOut(1));
    expect(boltOut(1)).toBeGreaterThan(19);
    expect(boltOut(1)).toBeLessThan(21);
  });
});
