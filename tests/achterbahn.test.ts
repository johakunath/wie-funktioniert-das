import { Mesh, Triangle, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/achterbahn/model';
import * as M from '../src/things/achterbahn/motion';

const { at } = M.TRACK;
interface Round {
  c: M.Coaster;
  /** Strongest and weakest press on the seat, and the weakest in the loop. */
  most: number;
  least: number;
  loop: number;
  fast: number;
  seconds: number;
}
/** One round with this height of the first hill, until the train waits again or is stuck. */
function round(hill = 1, loose = false, fps = 60): Round {
  const c = new M.Coaster();
  c.wantHill = hill;
  for (let i = 0; i < 3 * fps; i++) c.step(1 / fps);
  if (loose) c.trouble(true);
  else c.go();
  const r: Round = { c, most: -9, least: 9, loop: 9, fast: 0, seconds: 0 };
  while (r.seconds < 120 && !c.stuck && !(c.rounds === 1 && c.doing === 'waits')) {
    c.step(1 / fps);
    r.seconds += 1 / fps;
    if (c.doing !== 'runs') continue;
    const p = M.press(c.front, c.v, c.hill, M.HEART);
    r.most = Math.max(r.most, p);
    r.least = Math.min(r.least, p);
    r.fast = Math.max(r.fast, c.v);
    if (c.front > at.loop && c.front < at.up) r.loop = Math.min(r.loop, p);
  }
  return r;
}

describe('Achterbahn', () => {
  it('has a track that closes and does not run through itself', () => {
    const a = M.where(0.001, 1, M.spot());
    const b = M.where(M.LENGTH - 0.001, 1, M.spot());
    expect(a.at.distanceTo(b.at)).toBeLessThan(0.02);
    expect(a.ahead.dot(b.ahead)).toBeGreaterThan(0.9999);
    const points = Array.from({ length: Math.floor(M.LENGTH / 0.5) }, (_, i) => M.where(i * 0.5, 1, M.spot()).at);
    for (let i = 0; i < points.length; i++)
      for (let k = i + 8; k < points.length; k++) {
        if (points.length - k + i < 8) continue;
        expect(points[i].distanceTo(points[k]), `${i * 0.5} and ${k * 0.5} m`).toBeGreaterThan(1.3);
      }
  });

  it('has rails that show their outside', () => {
    const [outwards, inwards] = [new Vector3(), new Vector3()];
    let [out, inn] = [0, 0];
    const t = new Triangle();
    create(new Kit()).root.traverse((o) => {
      if (!(o instanceof Mesh) || o.parent?.userData.part !== 'schiene') return;
      const { position } = o.geometry.attributes;
      for (let i = 0; i < position.count; i += 3) {
        t.setFromAttributeAndIndices(position, i, i + 1, i + 2);
        t.getMidpoint(outwards);
        // The far rail in the station runs straight along x at z = 0.5.
        if (Math.abs(outwards.x) > 3 || Math.abs(outwards.z - 0.5) > 0.08 || Math.abs(outwards.y - M.LOW) > 0.08) continue;
        outwards.set(0, outwards.y - M.LOW, outwards.z - 0.5);
        // Further in are the ends of the cross bars.
        if (outwards.length() < 0.055) continue;
        if (outwards.dot(t.getNormal(inwards)) > 0) out++;
        else inn++;
      }
    });
    expect(out).toBeGreaterThan(100);
    expect(inn).toBeLessThan(0.1 * out);
  });

  it('has its highest place on the first hill, well above the loop', () => {
    const high = (from: number, to: number): number => Math.max(...Array.from({ length: 200 }, (_, i) => M.where(from + ((to - from) * i) / 199, 1, M.spot()).at.y));
    expect(high(0, at.drop)).toBeGreaterThan(high(at.loop, at.up) + 2);
    expect(high(at.up, M.LENGTH)).toBeLessThan(high(at.loop, at.up));
  });

  it('is tighter at the top of the loop than at its bottom', () => {
    const radius = (s: number): number => 0.4 / M.where(s - 0.2, 1, M.spot()).ahead.angleTo(M.where(s + 0.2, 1, M.spot()).ahead);
    expect(radius((at.loop + at.up) / 2)).toBeLessThan(0.6 * radius(at.loop + 2.5));
  });

  it('goes once round and stops where it began, also on a slow tablet', () => {
    for (const fps of [60, 20]) {
      const r = round(1, false, fps);
      expect(r.c.rounds).toBe(1);
      expect(r.c.s).toBe(0);
      expect(r.seconds).toBeGreaterThan(20);
      expect(r.seconds).toBeLessThan(40);
      for (let i = 0; i < 5 * fps; i++) r.c.step(1 / fps);
      expect(r.c.calm).toBe(true);
    }
  });

  it('presses into the seat in the loop and lifts out of it on the bump', () => {
    const r = round();
    expect(r.loop).toBeGreaterThan(0.8);
    expect(r.most).toBeGreaterThan(3.5);
    // More than this and it would not be allowed.
    expect(r.most).toBeLessThan(4.6);
    expect(r.least).toBeLessThan(-1);
    expect(r.least).toBeGreaterThan(-1.6);
  });

  it('never has more energy than before, once the chain has let go', () => {
    const c = new M.Coaster();
    c.go();
    let last = Infinity;
    while (c.s < M.BRAKES.from) {
      c.step(1 / 60);
      if (c.s < M.LIFT.to + 1) continue;
      const { height, speed } = c.energy;
      expect(height + speed).toBeLessThan(last + 0.35);
      last = Math.min(last, height + speed);
    }
    // But it still has most of it.
    expect(last).toBeGreaterThan(0.6 * M.G * (M.highest() - M.LOW));
  });

  it('does not get round the loop from a hill that is too low, and comes back when asked', () => {
    const r = round(M.HILL.low);
    expect(r.c.rounds).toBe(0);
    expect(r.c.stuck).toBe(true);
    r.c.go();
    for (let i = 0; i < 60 * 40; i++) r.c.step(1 / 60);
    expect(r.c.doing).toBe('waits');
    expect(r.c.s).toBe(0);
  });

  it('keeps the loose teddy in the loop and loses him on the bump, into the hay', () => {
    for (const fps of [60, 20]) {
      const { bear } = round(1, true, fps).c;
      expect(bear.state).toBe('lies');
      expect(M.softness(bear.at.x, bear.at.z)).toBeGreaterThan(0.3);
    }
  });

  it('lets him only hop from a medium hill, and loses him in the loop from a low one', () => {
    for (const hill of [0.8, 0.75]) expect(round(hill, true).c.bear.state).toBe('sits');
    const { bear } = round(0.62, true).c;
    expect(bear.state).toBe('lies');
    expect(bear.at.x).toBeLessThan(-5);
  });

  it('keeps him in the car when he is belted', () => {
    for (const hill of [1, 0.62]) expect(round(hill).c.bear.state).toBe('sits');
  });

  it('takes the ride along the whole way, and never backwards', () => {
    let last = -1;
    for (let i = 0; i <= 400; i++) {
      const s = M.frontAt(i / 400);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    expect(M.frontAt(0)).toBeCloseTo(M.CAR.apart);
    // Its stops: upside down in the loop, lifted on the bump.
    expect(M.where(M.frontAt(0.7), 1, M.spot()).up.y).toBeLessThan(-0.95);
    const bump = M.frontAt(0.86);
    expect(M.press(bump, M.usual(bump - M.CAR.apart), 1, M.HEART)).toBeLessThan(-0.8);
  });
});
