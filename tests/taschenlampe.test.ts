import { describe, expect, it } from 'vitest';
import { BULB, HOT, ROOM, amps, closed, heat, light, lidGap, wireOhms, type Contacts } from '../src/things/taschenlampe/motion';

const on: Contacts = { slide: 1, lid: 0, paper: false, apart: false };

describe('circle', () => {
  it('is closed only if every place is closed', () => {
    expect(closed(on)).toBe(true);
    expect(closed({ ...on, slide: 0 })).toBe(false);
    expect(closed({ ...on, lid: -1 })).toBe(false);
    expect(closed({ ...on, paper: true })).toBe(false);
    expect(closed({ ...on, apart: true })).toBe(false);
  });
  it('closes on the way of the switch, not at its very end', () => {
    expect(closed({ ...on, slide: 0.4 })).toBe(false);
    expect(closed({ ...on, slide: 0.7 })).toBe(true);
  });
  it('opens in the first quarter turn of the lid, long before the lid falls off', () => {
    expect(closed({ ...on, lid: -0.05 })).toBe(true);
    expect(closed({ ...on, lid: -0.25 })).toBe(false);
    expect(lidGap(-0.25)).toBeLessThan(1);
  });
});

describe('bulb', () => {
  it('settles near its rated current and temperature', () => {
    expect(wireOhms(BULB.kelvin)).toBeCloseTo(8.33, 1);
    expect(amps(HOT, true)).toBeGreaterThan(0.29);
    expect(amps(HOT, true)).toBeLessThan(0.36);
    expect(HOT).toBeGreaterThan(2400);
    expect(HOT).toBeLessThan(2750);
  });
  it('lets much more power through while it is cold', () => {
    expect(amps(ROOM, true) / amps(HOT, true)).toBeGreaterThan(5);
  });
  it('is bright within a fifth of a second, dark again soon after, and never jumps', () => {
    const warm = heat(ROOM, true, 0.2);
    expect(light(warm)).toBeGreaterThan(0.9);
    expect(light(heat(HOT, false, 0.3))).toBeLessThan(0.02);
    expect(light(heat(ROOM, true, 0.002))).toBeLessThan(0.1);
  });
  it('gives no power at all through an open circle', () => {
    expect(amps(ROOM, false)).toBe(0);
    expect(heat(ROOM, false, 1)).toBeCloseTo(ROOM);
  });
});
