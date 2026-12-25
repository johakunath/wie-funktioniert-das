import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/windrad/model';
import { rim } from '../src/engine/teeth';
import * as M from '../src/things/windrad/motion';

const run = (m: M.Mill, w: M.Wish, seconds: number, watch: (m: M.Mill) => void = () => {}): M.Mill => {
  for (let i = 0; i < seconds * 60; i++) {
    m = M.step(m, w, 1 / 60);
    watch(m);
  }
  return m;
};
const blowing = (wind: number, more: Partial<M.Wish> = {}): M.Mill => run(M.fresh(), { ...M.wish(), wind, ...more }, 30);
/** How far a tooth of one wheel is from the middle of a gap of the other, in parts of a tooth. */
const off = (phase: number): number => {
  const p = ((phase - Math.PI) / (2 * Math.PI)) % 1;
  return Math.min(Math.abs(p), Math.abs(1 - Math.abs(p)));
};

describe('Windrad: wind and power', () => {
  it('gives eight times the power for twice the wind', () => {
    expect(M.offer(10) / M.offer(5)).toBeCloseTo(8, 9);
    expect(M.power(blowing(10)) / M.power(blowing(5))).toBeCloseTo(8, 1);
  });
  it('never takes more than nature allows, and reaches full power at 12 metres a second', () => {
    expect(M.SHARE).toBeLessThan(16 / 27);
    expect(M.offer(M.WIND.full)).toBeGreaterThan(M.RATED);
    expect(M.power(blowing(12))).toBeGreaterThan(0.99 * M.RATED);
    for (const v of [14, 18, 24]) expect(M.power(blowing(v))).toBeLessThanOrEqual(M.RATED);
  });
  it('stands still in a breeze that is too weak', () => {
    expect(blowing(2.5).speed).toBe(0);
    expect(blowing(4).speed).toBeGreaterThan(0.3);
  });
  it('runs with its tip at about 250 kilometres an hour, as the text says', () => {
    const tip = blowing(12).speed * M.RADIUS * 3.6;
    expect(tip).toBeGreaterThan(250);
    expect(tip).toBeLessThan(260);
  });
  it('turns the blades edge on in a storm and stops, and starts again only when the storm is over', () => {
    const storm = blowing(28);
    expect(storm.pitch).toBe(M.FEATHER);
    expect(storm.speed).toBe(0);
    expect(M.power(storm)).toBe(0);
    expect(run(storm, { ...M.wish(), wind: 23 }, 20).speed).toBe(0);
    expect(run(storm, { ...M.wish(), wind: 18 }, 20).speed).toBeGreaterThan(1.5);
  });
  it('spills wind by turning the blades a little when it blows harder than needed', () => {
    expect(blowing(10).pitch).toBe(0);
    expect(blowing(16).pitch).toBeGreaterThan(0.1);
    expect(blowing(22).pitch).toBeGreaterThan(blowing(16).pitch);
    expect(blowing(22).speed).toBeCloseTo(M.FASTEST, 3);
  });
  it('gets less when the head looks past the wind, and all of it again when it is turned back', () => {
    const w = { ...M.wish(), wind: 9 };
    const straight = run(M.fresh(), w, 25);
    const away = run(straight, { ...w, from: M.DIRECTIONS[1] }, 25);
    expect(M.power(away)).toBeLessThan(0.4 * M.power(straight));
    const back = run(away, { ...w, from: M.DIRECTIONS[1], yaw: M.DIRECTIONS[1] }, 25);
    expect(M.power(back)).toBeCloseTo(M.power(straight), 0);
    // The child can always reach the wind.
    for (const d of M.DIRECTIONS) {
      expect(d).toBeGreaterThanOrEqual(M.TURN.least);
      expect(d).toBeLessThanOrEqual(M.TURN.most);
    }
  });
  it('turns without magnets, but no lamp shines', () => {
    const m = blowing(12, { gone: true });
    expect(m.speed).toBeGreaterThan(1.5);
    expect(M.power(m)).toBe(0);
    for (let i = 0; i < M.HOUSES; i++) expect(M.lamp(M.power(m), i)).toBe(0);
  });
  it('lights one house with a little wind and all eight with a lot', () => {
    const lit = (wind: number): number => Array.from({ length: M.HOUSES }, (_, i) => M.lamp(M.power(blowing(wind)), i)).reduce((a, b) => a + b, 0);
    expect(lit(6)).toBeGreaterThan(0.9);
    expect(lit(6)).toBeLessThan(1.3);
    expect(lit(12)).toBeGreaterThan(7.9);
  });
  it('comes to rest when the wind is over, and never jumps', () => {
    let last = blowing(12);
    const w = M.wish();
    const end = run(last, w, 40, (m) => {
      expect(Math.abs(m.speed - last.speed)).toBeLessThan(0.05);
      expect(Math.abs(M.power(m) - M.power(last))).toBeLessThan(200);
      last = m;
    });
    expect(M.calm(end, w)).toBe(true);
  });
  it('translates the slider into wind and back', () => {
    for (const s of [0, 0.2, 0.5, 1]) expect(M.slideAt(M.windAt(s))).toBeCloseTo(s, 9);
  });
});

describe('Windrad: gears', () => {
  const { ring, planet, sun, wheel, pinion, crown, drive } = M.TEETH;
  it('fit together: planets fill the space between sun and ring, and can be put in evenly', () => {
    expect(sun + 2 * planet).toBe(ring);
    expect((sun + ring) % 3).toBe(0);
    expect(M.RATIO).toBe(20);
  });
  it('have a tooth of one wheel in a gap of the other, at every moment', () => {
    for (let a = 0; a < 7; a += 0.0137) {
      const t = M.train(a);
      for (const { at, turn } of t.planets) {
        expect(off(sun * (at - t.sun) + planet * (at + Math.PI - turn))).toBeLessThan(1e-6);
        // Ring with inner teeth: a tooth of it at angle 0.
        expect(off(planet * (at - turn) - ring * at)).toBeLessThan(1e-6);
      }
      expect(off(wheel * (M.UP - t.sun) + pinion * (M.UP + Math.PI - t.pinion))).toBeLessThan(1e-6);
    }
  });
  it('never cut into each other: the real outlines of planets, ring and sun', () => {
    const orbit = M.radius(sun) + M.radius(planet);
    let deepest = 0;
    for (let a = 0; a < 0.6; a += 0.011) {
      const t = M.train(a);
      for (const { at, turn } of t.planets) {
        for (let i = 0; i < 720; i++) {
          const b = (i / 720) * 2 * Math.PI;
          const q = rim(planet, M.radius(planet), M.TALL, b);
          const [x, y] = [orbit * Math.cos(at) + q * Math.cos(b + turn), orbit * Math.sin(at) + q * Math.sin(b + turn)];
          const [far, angle] = [Math.hypot(x, y), Math.atan2(y, x)];
          deepest = Math.max(deepest, far - rim(ring, M.radius(ring), -M.TALL, angle), rim(sun, M.radius(sun), M.TALL, angle - t.sun) - far);
        }
      }
    }
    // Less than a sixth of a tooth, too little to be seen.
    expect(deepest).toBeLessThan(M.TALL / 3);
  });
  it('turn at the right speeds and ways: the quick shaft twenty times as fast, the other way round', () => {
    const [a, b] = [M.train(1), M.train(1.01)];
    expect((b.sun - a.sun) / 0.01).toBeCloseTo(5, 6);
    expect((b.pinion - a.pinion) / 0.01).toBeCloseTo(-20, 6);
    expect((b.planets[0].turn - a.planets[0].turn) / 0.01).toBeCloseTo(1 - ring / planet, 6);
  });
  it('let the yaw drives run round the fixed crown', () => {
    for (let yaw = -0.7; yaw < 1.5; yaw += 0.013) {
      const at = 0.32;
      const a = at + yaw;
      expect(off(crown * a + drive * (a + Math.PI - (M.drive(yaw, at) + yaw)))).toBeLessThan(1e-6);
    }
  });
});

describe('Windrad: model', () => {
  it('takes the knob as the head seen from above, and rests when switched off', () => {
    const model = create(new Kit());
    model.setRunning(true);
    for (let i = 0; i < 60; i++) model.step(1 / 60);
    model.input('kopf', -0.1);
    for (let i = 0; i < 120; i++) model.step(1 / 60);
    expect(model.value('kopf')).toBeCloseTo(-0.1, 6);
    model.input('kopf', Number.NaN);
    model.setRunning(false);
    let n = 0;
    while (model.step(1 / 60) && n < 4000) n++;
    expect(n).toBeLessThan(3600);
  });
  it('keeps the experiment when it is switched off and on', () => {
    const model = create(new Kit());
    model.setExperiment(true);
    model.setRunning(false);
    model.setRunning(true);
    for (let i = 0; i < 200; i++) model.step(1 / 60);
    const hidden: string[] = [];
    model.root.traverse((o) => void (!o.visible && o.userData.part === 'magnet' && hidden.push('magnet')));
    expect(hidden.length).toBe(1);
  });
  it('rides along a path without gaps', () => {
    const model = create(new Kit());
    const [a, b] = [new Vector3(), new Vector3()];
    model.pathAt(0, a);
    for (let i = 1; i <= 400; i++) {
      model.pathAt(i / 400, b);
      expect(a.distanceTo(b)).toBeLessThan(0.08);
      a.copy(b);
    }
  });
});
