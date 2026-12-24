import { describe, expect, it } from 'vitest';
import { BIKE, GEARS, LEGS, LINKS, PITCH, RING, SPROCKETS, along, chain, development, legSpeed, load, parked, push, step, topOf, type Ride } from '../src/things/fahrradgang/motion';

const HILL = BIKE.hill;
/** Pedal for some seconds with the hand always ahead. */
function pedal(from: Ride, seconds: number, target: number, slope: number, ahead = 0.12): Ride {
  let r = from;
  for (let i = 0; i < seconds * 60; i++) r = step(r, 1 / 60, r.crank + ahead, target, slope);
  return r;
}

describe('chain', () => {
  it('has the same length wherever chain and derailleur are, also far apart', () => {
    for (let gear = 0; gear <= GEARS - 1; gear += 0.25)
      for (let mech = 0; mech <= GEARS - 1; mech += 0.25) expect(chain(gear, mech).length / PITCH).toBeCloseTo(LINKS, 3);
  });
  it('is one closed line without jumps', () => {
    const path = chain(2, 2);
    let last = along(path, 0, { u: 0, v: 0, run: 0, t: 0 });
    for (let s = 1; s <= path.length; s += 1) {
      const next = along(path, s, { u: 0, v: 0, run: 0, t: 0 });
      expect(Math.hypot(next.u - last.u, next.v - last.v)).toBeLessThan(1.02);
      last = next;
    }
  });
  it('lies on top of chainring and sprocket where topOf says', () => {
    const path = chain(4, 4);
    for (const leg of [0, 1]) {
      const p = along(path, topOf(path, leg), { u: 0, v: 0, run: 0, t: 0 });
      const { u, v, r } = path.legs[leg].wheel;
      // The upper run rises a little, so the chain leaves the sprocket just before its highest point.
      expect(Math.hypot(p.u - u, p.v - v - r)).toBeLessThan(0.15);
    }
  });
  it('stretches the cage forward for the big sprocket and never touches the ground', () => {
    expect(chain(0, 0).cage).toBeGreaterThan(chain(6, 6).cage);
    for (let g = 0; g < GEARS; g++) expect(chain(g, g).tension.v - chain(g, g).tension.r).toBeGreaterThan(60);
  });
});

describe('gears', () => {
  it('double the way and double the force between first and last', () => {
    expect(development(0)).toBeCloseTo(2.02, 1);
    expect(development(GEARS - 1)).toBeCloseTo(4.04, 1);
    expect(load(GEARS - 1, HILL) / load(0, HILL)).toBeCloseTo(SPROCKETS[0] / SPROCKETS[GEARS - 1]);
  });
  it('give nothing for free: force times way is the same in every gear', () => {
    for (let g = 0; g < GEARS; g++) expect(load(g, HILL) / development(g)).toBeCloseTo(load(0, HILL) / development(0));
  });
  it('match what the parent text says about the hill', () => {
    expect(push(HILL) / push(0)).toBeGreaterThan(8.5);
    expect(push(HILL) / push(0)).toBeLessThan(9.6);
    // Average weight on the pedal, in kilograms.
    const kilos = (g: number): number => load(g, HILL) / BIKE.crank / 9.81;
    expect(kilos(GEARS - 1)).toBeGreaterThan(17);
    expect(kilos(GEARS - 1)).toBeLessThan(18);
    expect(load(GEARS - 1, HILL)).toBeGreaterThan(LEGS.most);
  });
});

describe('riding', () => {
  it('turns the wheel by the ratio of the teeth', () => {
    const r = pedal(parked(3), 3, 3, 0);
    expect(r.sprocket / r.crank).toBeCloseTo(RING / SPROCKETS[3], 2);
    expect(r.wheel).toBeCloseTo(r.sprocket, 2);
  });
  it('gets hardly anywhere on the hill on the smallest sprocket and works on the biggest', () => {
    expect(legSpeed(load(GEARS - 1, HILL))).toBe(LEGS.crawl);
    expect(legSpeed(LEGS.peak)).toBe(0);
    expect(pedal(parked(GEARS - 1), 3, GEARS - 1, HILL).crank).toBeLessThan(0.4);
    expect(pedal(parked(0), 3, 0, HILL).crank).toBeGreaterThan(2);
  });
  it('comes out of the hard gear on the hill by shifting and pedalling on', () => {
    const r = pedal(parked(5), 10, 0, HILL);
    expect(r.gear).toBeCloseTo(0);
    expect(r.crank).toBeGreaterThan(3);
  });
  it('shifts only while pedalling', () => {
    let r = parked(6);
    for (let i = 0; i < 120; i++) r = step(r, 1 / 60, r.crank, 0, 0);
    expect(r.mech).toBeCloseTo(0);
    expect(r.gear).toBe(6);
    expect(pedal(r, 5, 0, 0).gear).toBeCloseTo(0);
  });
  it('rolls on when the feet stop, and stands still in the end', () => {
    let r = pedal(parked(4), 3, 4, 0);
    const crank = r.crank;
    const wheel = r.wheel;
    for (let i = 0; i < 60; i++) r = step(r, 1 / 60, crank, 4, 0);
    expect(r.wheel - wheel).toBeGreaterThan(1);
    expect(Math.abs(r.crank - crank)).toBeLessThan(0.2);
    for (let i = 0; i < 60 * 60; i++) r = step(r, 1 / 60, crank, 4, 0);
    expect(r.wheelRate).toBe(0);
  });
  it('pedalling backwards does not turn the wheel', () => {
    const r = pedal(parked(4), 2, 4, 0, -0.1);
    expect(r.crank).toBeLessThan(-1);
    expect(r.wheel).toBe(0);
  });
});
