import { describe, expect, it } from 'vitest';
import * as M from '../src/things/rauchmelder/motion';

const run = (a: M.Alarm, seconds: number, each?: (t: number) => void, dt = 1 / 60): void => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    each?.(i * dt);
    a.step(dt);
  }
};
const fresh = (): M.Alarm => {
  const a = new M.Alarm();
  a.on = true;
  return a;
};

describe('Rauchmelder: light round the corner', () => {
  it('keeps the light of the lamp away from the eye', () => {
    expect(M.blocked(M.LAMP, M.EYE)).toBe(true);
    // Also from the edges of the lamp to the edges of the eye.
    for (const a of [-0.5, 0.5]) for (const b of [-0.4, 0.4]) expect(M.blocked([M.LAMP[0], M.LAMP[1] + a * 0.7], [M.EYE[0], M.EYE[1] + b])).toBe(true);
    // The beam goes under the wall and ends below the eye.
    expect(M.MEET[1] + M.BEAM.to).toBeLessThan(M.WALL);
    expect(M.END[1]).toBeLessThan(M.EYE[1] - 2);
    expect(M.END[1]).toBeGreaterThan(M.ROOM.floor);
  });
  it('sends the light a little to the side, not back', () => {
    expect((M.TURN * 180) / Math.PI).toBeGreaterThan(25);
    expect((M.TURN * 180) / Math.PI).toBeLessThan(60);
  });
  it('lets no daylight in: nowhere a straight way between the baffles', () => {
    for (const [x, z] of [[0, 0], [M.EYE[0], 0], [-3, 2], [1, -3.5], [2.5, 2.5]])
      for (let i = 0; i < 2000; i++) expect(M.through(x, z, (i / 2000) * 2 * Math.PI)).toBe(false);
    // The two rows do not touch: smoke finds its way round.
    const [[outer, tilt], [inner]] = M.BAFFLES.rows;
    expect(outer - inner - M.BAFFLES.long * Math.cos(tilt)).toBeGreaterThan(0.05);
  });
  it('knows which grain is in the light', () => {
    expect(M.inBeam([...M.MEET, 0])).toBe(true);
    expect(M.inBeam([0, -4.5, 0])).toBe(false);
    expect(M.inBeam([...M.MEET, 1])).toBe(false);
  });
});

describe('Rauchmelder: smoke and alarm', () => {
  it('is quiet as long as the air is clean', () => {
    const a = fresh();
    run(a, 30, () => expect(a.calls).toBe(false));
    expect(a.seen).toBeCloseTo(M.SEEN.dark);
  });
  it('calls when the smoke has come in, not before, and stops by itself', () => {
    const a = fresh();
    a.burn();
    let first = 0;
    run(a, 20, (t) => {
      if (!first && a.alarm) first = t;
    });
    expect(first).toBeGreaterThan(M.WAY.up + M.WAY.round);
    expect(first).toBeLessThan(8);
    run(a, 10);
    expect(a.alarm).toBe(false);
    expect(a.smoke.empty).toBe(true);
  });
  it('does not mind a single grain', () => {
    const a = fresh();
    a.puff = 0.05;
    run(a, 15, () => expect(a.calls).toBe(false));
  });
  it('is quiet sooner when somebody waves', () => {
    const quiet = (wave: boolean): number => {
      const a = fresh();
      a.burn();
      let last = 0;
      run(a, 25, (t) => {
        if (wave && t > 6) a.goal = Math.floor(t * 2.5) % 2;
        if (a.alarm) last = t;
      });
      return last;
    };
    expect(quiet(true)).toBeLessThan(quiet(false) - 2);
  });
  it('takes steam for smoke', () => {
    const a = fresh();
    a.steam = true;
    a.burn();
    let heard = false;
    run(a, 15, () => (heard ||= a.alarm));
    expect(heard).toBe(true);
  });
  it('beeps for a moment when the button is pressed, and only with a battery', () => {
    const a = fresh();
    a.press();
    expect(a.beeps).toBe(true);
    run(a, 2);
    expect(a.calls).toBe(false);
    const off = new M.Alarm();
    off.press();
    expect(off.calls).toBe(false);
  });
  it('gives the same at 20 pictures a second', () => {
    const at = (dt: number): number => {
      const a = fresh();
      a.burn();
      let first = 0;
      run(a, 12, (t) => (first ||= a.alarm ? t : 0), dt);
      return first;
    };
    expect(Math.abs(at(1 / 20) - at(1 / 60))).toBeLessThan(0.2);
  });
  it('comes to rest', () => {
    const a = fresh();
    a.burn();
    run(a, 3);
    a.off();
    run(a, 12);
    expect(a.calm).toBe(true);
  });
  it('lets smoke in between the baffles, and most of it past', () => {
    const a = fresh();
    a.burn();
    let most = 0;
    run(a, 10, () => (most = Math.max(most, a.smoke.within)));
    expect(most).toBeGreaterThan(25);
    expect(most).toBeLessThan(M.GRAINS / 2);
  });
});
