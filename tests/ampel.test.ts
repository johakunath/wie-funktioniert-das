import { Mesh, type MeshPhysicalMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { partOf } from '../src/engine/stage';
import { create } from '../src/things/ampel/model';
import * as M from '../src/things/ampel/motion';

const run = (c: M.Crossing, seconds: number, each?: () => void, fps = 60): void => {
  for (let i = 0; i < seconds * fps; i++) {
    c.step(1 / fps);
    each?.();
  }
};
const lit = (c: M.Crossing): string => M.LAMPS.filter((l) => c.burns(l)).join(' ');
const start = (): M.Crossing => {
  const c = new M.Crossing();
  c.on = true;
  return c;
};

describe('ampel', () => {
  it('shows one light to the walkers at any time, and never green to both', () => {
    const c = start();
    const edges = M.LAMPS.flatMap((l) => M.CAMS[l].flat()).map((s) => s % M.ROUND);
    for (c.round = 0; c.round < M.ROUND; c.round += 0.05) {
      expect(c.burns('fussGruen') && c.burns('autoGruen')).toBe(false);
      // In the very moment of the change two contacts may touch.
      if (edges.some((e) => Math.abs(e - c.round) < 0.02)) continue;
      expect(Number(c.burns('fussRot')) + Number(c.burns('fussGruen'))).toBe(1);
      expect(c.burns('fussGruen') && !c.burns('autoRot')).toBe(false);
      // Cars see one light as well, only before green red and yellow shine together.
      expect(M.LAMPS.slice(0, 3).filter((l) => c.burns(l)).length).toBe(c.round > 21 && c.round < 22 ? 2 : 1);
    }
  });

  it('gives yellow for three seconds, and red to everybody before and after the walkers', () => {
    const long = (cam: [number, number]): number => cam[1] - cam[0];
    expect(long(M.CAMS.autoGelb[0])).toBe(3);
    expect(M.CAMS.fussGruen[0][0]).toBeGreaterThan(M.CAMS.autoRot[0][0] + 1);
    // Whoever starts at the last moment is on the other side before the cars go.
    const across = (M.WALK.from - M.WALK.to) / M.WALK.speed;
    expect(M.CAMS.fussGruen[0][1] + across).toBeLessThan(M.CAMS.autoGruen[0][0]);
  });

  it('waits at rest until somebody presses, then makes one round', () => {
    const c = start();
    run(c, 20);
    expect([c.round, c.turns, lit(c)]).toEqual([0, 0, 'autoGruen fussRot']);
    c.press();
    const seen: string[] = [];
    run(c, 40, () => {
      if (seen.at(-1) !== lit(c)) seen.push(lit(c));
    });
    expect(seen).toEqual(['autoGruen fussRot', 'autoGelb fussRot', 'autoRot fussRot', 'autoRot fussGruen', 'autoRot fussRot', 'autoRot autoGelb fussRot', 'autoGruen fussRot']);
    expect(c.turns).toBeCloseTo(1, 6);
    expect(c.asked).toBe(false);
    expect(c.walker.at).toBe(1);
  });

  it('remembers a late press, but lets the cars go first', () => {
    const c = start();
    c.press();
    run(c, 18);
    c.press();
    run(c, 8);
    expect([c.round, c.asked]).toEqual([0, true]);
    run(c, 30);
    expect(c.turns).toBeCloseTo(2, 5);
    expect(c.walker.at).toBe(0);
  });

  it('keeps cars and figure apart, at any speed of the device', () => {
    for (const fps of [60, 20]) {
      const c = start();
      let i = 0;
      run(c, 240, () => {
        if (i++ % (fps * 7) === 0) c.press();
        if (c.crossing) expect(c.carsOnCrossing).toBe(0);
        const s = c.cars.map((car) => car.s);
        expect(Math.min(s[0] - s[1], s[1] - s[2], s[2] + M.LAP - s[0])).toBeGreaterThan(M.CAR.long);
      }, fps);
      expect(c.cars[2].s).toBeGreaterThan(5 * M.LAP);
    }
  });

  it('goes to flashing yellow when a disc has slipped and both would get green', () => {
    const c = start();
    c.trouble(true);
    let both = 0;
    run(c, 12, () => {
      if (c.burns('autoGruen') && c.burns('fussGruen')) both++;
    });
    expect(both).toBeLessThan(0.2 * 60);
    expect(c.caught).toBe(true);
    let changes = 0;
    let was = c.burns('autoGelb');
    run(c, 10, () => {
      expect(c.burns('fussGruen') || c.burns('autoGruen') || c.burns('autoRot')).toBe(false);
      if (c.burns('autoGelb') !== was) changes++;
      was = c.burns('autoGelb');
    });
    // About once a second on and off.
    expect(changes).toBeGreaterThan(17);
    expect(changes).toBeLessThan(23);
    expect(c.walker.at).toBe(0);
    c.trouble(false);
    expect(lit(c)).toBe('autoRot fussRot');
    run(c, 12);
    expect(lit(c)).toBe('autoGruen fussRot');
  });

  it('is dark and still without current, and can be turned by hand', () => {
    const c = start();
    c.press();
    run(c, 9);
    c.on = false;
    run(c, 4);
    expect([c.calm, lit(c)]).toEqual([true, '']);
    const at = c.turns;
    c.turn(at + 0.1);
    run(c, 2);
    expect(c.turns).toBeCloseTo(at + 0.1, 6);
    c.turn(NaN);
    run(c, 1);
    expect(c.calm).toBe(true);
  });

  it('has a closed ring for the cars', () => {
    for (let s = 0; s < M.LAP; s += 1) {
      const [a, b] = [M.lane(s), M.lane(s + 0.01)];
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(0.01, 3);
      expect(Math.cos(a.way) * (b.x - a.x) + Math.sin(a.way) * (b.z - a.z)).toBeCloseTo(0.01, 3);
    }
  });

  it('lights up both halves of a glass, also the one that comes off as a lid', () => {
    const model = create(new Kit());
    /** Strength of every glass of the car light, by colour. The far and the near half are two materials. */
    const glasses = (): Map<string, number[]> => {
      const seen = new Map<string, number[]>();
      model.root.traverse((o) => {
        const m = o instanceof Mesh ? (o.material as MeshPhysicalMaterial) : null;
        if (!m || partOf(o) !== 'autoampel' || m.clearcoat !== 1 || m.emissive.getHex() === 0) return;
        seen.set(m.color.getHexString(), [...(seen.get(m.color.getHexString()) ?? []), m.emissiveIntensity]);
      });
      return seen;
    };
    model.setRunning(true);
    model.input('druecken', 1);
    const most = new Map<string, number>();
    for (let i = 0; i < 60 * 24; i++) {
      model.step(1 / 60);
      if (i % 20) continue;
      for (const [colour, [far, near]] of glasses()) {
        expect(near).toBe(far);
        most.set(colour, Math.max(most.get(colour) ?? 0, far));
      }
    }
    expect([...most.values()].map((p) => p > 0.9)).toEqual([true, true, true]);
  });
});
