import { InstancedMesh, Raycaster, Vector3, type Mesh, type Points } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit, freshBounds } from '../src/engine/kit';
import { create } from '../src/things/feuerwehrauto/model';
import * as M from '../src/things/feuerwehrauto/motion';

const run = (s: M.Engine, seconds: number, gas: number, aim = M.START_AIM, bare = false, watch: (s: M.Engine) => void = () => {}, rate = 60): M.Engine => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, gas, aim, bare);
    watch(s);
  }
  return s;
};
const litres = (q: number): number => q * 60000;

describe('pump and nozzle', () => {
  it('gives the values of a real roof monitor: 1200 litres a minute at 10 bar', () => {
    expect(litres(M.flow(1, 0))).toBeGreaterThan(1180);
    expect(litres(M.flow(1, 0))).toBeLessThan(1220);
    expect(M.pressure(M.speed(1, 0)) / 1e5).toBeCloseTo(10, 1);
  });
  it('lets twice as much through without the nozzle, but slower', () => {
    expect(M.flow(1, 1) / M.flow(1, 0)).toBeCloseTo(2, 2);
    expect(M.speed(1, 1) / M.speed(1, 0)).toBeLessThan(0.7);
  });
  it('shares the pressure of the pump between the jet and the losses, and none gets lost', () => {
    for (const rpm of [0.3, 0.7, 1]) for (const bare of [0, 0.5, 1]) {
      const q = M.flow(rpm, bare);
      expect(M.pressure(M.speed(rpm, bare)) + M.PUMP.loss * q * q).toBeCloseTo(M.PUMP.shut * rpm * rpm, 3);
    }
  });
  it('leads the water outwards all the way, and towards the outlet', () => {
    for (const a of [-3, -1, 0, 1.45, 2, 3]) {
      let [last, before] = M.round(a, 0);
      expect(last).toBeCloseTo(M.WHEEL.out, 9);
      for (let t = 0.02; t <= 1; t += 0.02) {
        const [r, now] = M.round(a, t);
        expect(now).toBeLessThan(before);
        expect(r).toBeLessThanOrEqual(M.casing(M.ROUND));
        expect(Math.abs(r - last)).toBeLessThan(0.05);
        [last, before] = [r, now];
      }
      const [r, end] = M.round(a, 1);
      expect(Math.cos(end)).toBeCloseTo(-1, 6);
      expect(r).toBeCloseTo(-M.OUTLET[0], 6);
    }
  });
  it('has pipes that join: tank, eye of the wheel, outlet, monitor', () => {
    expect(M.SUCTION[0][0]).toBeGreaterThan(M.TANK.back);
    expect(M.SUCTION[0][1]).toBeGreaterThan(M.TANK.floor);
    expect(M.SUCTION.at(-1)!.slice(0, 2)).toEqual(M.WHEEL.at);
    expect(M.PIVOT[0]).toBeCloseTo(M.WHEEL.at[0] + M.OUTLET[0], 1);
    const end = M.riser(0.6).at(-1)!;
    const tip = M.muzzle(0.6, 1);
    expect(Math.hypot(end[0] - tip[0], end[1] - tip[1])).toBeLessThan(1e-9);
  });
});

describe('jet', () => {
  it('reaches the fire with the nozzle, and never without it', () => {
    let hit = 0;
    for (let aim = 0; aim <= 1; aim += 0.02) for (let gas = 0.2; gas <= 1; gas += 0.02) {
      if (M.hits(M.lands(M.angleOf(aim), gas, 0, M.FIRE.y))) hit++;
      expect(M.hits(M.lands(M.angleOf(aim), gas, 1, M.FIRE.y))).toBe(false);
    }
    expect(hit).toBeGreaterThan(200);
  });
  it('flies further with more pressure', () => {
    let last = 0;
    for (let gas = 0.3; gas <= 1; gas += 0.1) {
      const x = M.lands(M.angleOf(0.5), gas, 0);
      expect(x).toBeLessThan(last);
      last = x;
    }
  });
  it('follows the law of falling: the calculated place is the place where it comes down', () => {
    const at: number[] = [];
    run({ ...M.parked(), heat: 0 }, 6, 1, 0.3, false, (s) => s.rpm === 1 && s.aim === 0.3 && at.push(...s.splash.map((p) => p.x)));
    const wanted = M.lands(M.angleOf(0.3), 1, 0);
    expect(at.length).toBeGreaterThan(30);
    for (const x of at.slice(-20)) expect(Math.abs(x - wanted)).toBeLessThan(0.08);
  });
});

describe('fire engine', () => {
  it('loses no water: what left the tank flies or has come down', () => {
    let down = 0;
    const start = M.parked();
    const s = run(start, 20, 1, 0.5, false, (now) => now.splash.forEach((p) => (down += p.much)));
    const flying = s.jet.reduce((sum, d) => sum + d.much, 0);
    expect(start.water - s.water).toBeCloseTo(down + flying, 6);
    expect(down).toBeGreaterThan(0.2);
  });
  it('empties the tank in about two and a half minutes, then only air comes', () => {
    let empty = 0;
    let seconds = 0;
    const s = run({ ...M.parked(), water: M.FULL }, 200, 1, 0.5, false, (now) => {
      seconds += 1 / 60;
      if (!empty && now.water < 0.05) empty = seconds;
    });
    expect(empty).toBeGreaterThan(130);
    expect(empty).toBeLessThan(165);
    expect(s.water).toBeLessThan(0.01);
    expect(s.water).toBeGreaterThanOrEqual(0);
  });
  it('puts the fire out in some seconds; the embers light it again', () => {
    let s = run(M.parked(), 9, M.HIT.rpm);
    expect(s.heat).toBe(0);
    s = run(s, 4, 0);
    expect(s.heat).toBe(0);
    s = run(s, 20, 0);
    expect(s.heat).toBe(1);
    expect(M.calm(s, 0, M.START_AIM, false)).toBe(true);
  });
  it('does not touch the fire without the nozzle', () => {
    expect(run({ ...M.parked(), bare: 1 }, 12, 1, 0.5, true).heat).toBe(1);
  });
  it('fills the tank from the hydrant and stops when it is full', () => {
    let s: M.Engine = { ...M.parked(), water: 0.1, filling: true };
    s = run(s, 12, 0);
    expect(s).toMatchObject({ water: M.FULL, filling: false });
  });
  it('does not depend on how many pictures are drawn', () => {
    const ends = [60, 30, 20].map((rate) => run(M.parked(), 6, 0.8, 0.6, false, () => {}, rate));
    for (const s of ends) {
      expect(s.water).toBeCloseTo(ends[0].water, 4);
      expect(Math.abs(s.jet.length - ends[0].jet.length)).toBeLessThanOrEqual(2);
      expect(Math.abs(s.heat - ends[0].heat)).toBeLessThan(0.05);
    }
  });
});

describe('model', () => {
  const setup = (): { model: ReturnType<typeof create>; wait: (seconds: number) => boolean; sane: () => void } => {
    const model = create(new Kit());
    return {
      model,
      wait: (seconds) => {
        let moves = true;
        for (let i = 0; i < seconds * 60; i++) moves = model.step(1 / 60);
        return moves;
      },
      sane: () =>
        model.root.traverse((o) => {
          for (const name of ['position', 'look', 'along']) {
            const a = (o as Mesh | Points).geometry?.getAttribute(name);
            if (a) expect(Array.from(a.array).every(Number.isFinite), `${o.type} ${name}`).toBe(true);
          }
          if (o instanceof InstancedMesh) expect(Array.from(o.instanceMatrix.array).every(Number.isFinite)).toBe(true);
        }),
    };
  };
  it('stands still until it is switched on, and again afterwards', () => {
    const { model, wait, sane } = setup();
    expect(wait(0.1)).toBe(false);
    model.setRunning(true);
    expect(model.value('gas')).toBeGreaterThan(0.5);
    expect(wait(5)).toBe(true);
    sane();
    model.setRunning(false);
    expect(wait(40)).toBe(false);
  });
  it('lets the fire rest when nobody plays for a while', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.input('gas', 0);
    expect(wait(5)).toBe(true);
    expect(wait(40)).toBe(false);
  });
  it('can be tapped on the jet, also when the first tap came before there was one', () => {
    const { model, wait } = setup();
    const middle = new Vector3(-3.6, 3.6, 0);
    const parts = (): unknown[] => {
      freshBounds(model.root);
      model.root.updateMatrixWorld(true);
      // From the front, a fan of rays over the place where the jet flies by.
      return Array.from({ length: 60 }, (_, i) => new Raycaster(new Vector3(middle.x, 1 + i * 0.06, -8), new Vector3(0, 0, 1)).intersectObject(model.root, true)).flat()
        .map(({ object }) => object.parent?.userData.part);
    };
    expect(parts()).not.toContain('strahl');
    model.setRunning(true);
    wait(5);
    expect(parts()).toContain('strahl');
  });
  it('keeps the experiment when it is switched off and on again', () => {
    const { model, wait, sane } = setup();
    model.setRunning(true);
    model.setExperiment(true);
    wait(4);
    sane();
    model.setRunning(false);
    wait(20);
    model.setRunning(true);
    model.input('gas', 1);
    // Still without the nozzle: after ten seconds the fire burns as before.
    wait(10);
    const nozzle = model.root.children.find((o) => o.userData.part === 'duese')!;
    expect(nozzle.position.x).toBeCloseTo(-1.55, 6);
    model.setExperiment(false);
    wait(2);
    expect(nozzle.position.x).toBeLessThan(M.PIVOT[0]);
  });
  it('rides forwards and backwards without a jump, and starts afresh afterwards', () => {
    const { model, wait, sane } = setup();
    model.setRunning(true);
    model.setExperiment(true);
    wait(3);
    const at = Array.from({ length: 2001 }, (_, i) => model.pathAt(i / 2000, new Vector3()));
    for (let i = 1; i < at.length; i++) expect(at[i].distanceTo(at[i - 1]), `at ${i / 2000}`).toBeLessThan(0.035);
    for (let i = 0; i <= 40; i++) {
      model.ride(i % 2 ? i / 40 : 1 - i / 40);
      model.step(1 / 60);
      sane();
    }
    model.ride(null);
    model.setExperiment(false);
    model.setRunning(false);
    expect(wait(20)).toBe(false);
    const again = model.pathAt(0.5, new Vector3());
    expect(again.distanceTo(at[1000])).toBe(0);
  });
  it('carries the drop of the ride between two blades, never through one', () => {
    const { model } = setup();
    const wheel = model.root.children.find((o) => o.userData.part === 'laufrad')!;
    for (let t = 0.3; t < 0.42; t += 0.005) {
      model.ride(t);
      const p = model.pathAt(t, new Vector3()).divideScalar(model.root.scale.x);
      const r = Math.hypot(p.x - M.WHEEL.at[0], p.y - M.WHEEL.at[1]);
      const f = (r - M.WHEEL.eye) / (M.WHEEL.out - M.WHEEL.eye);
      if (f < 0.05) continue;
      // Angle to the blade before, in parts of the way to the next one.
      const angle = Math.atan2(p.y - M.WHEEL.at[1], p.x - M.WHEEL.at[0]) - wheel.rotation.z - M.blade(f);
      const share = (((angle / (2 * Math.PI)) * M.WHEEL.blades) % 1 + 1) % 1;
      expect(share).toBeGreaterThan(0.4);
      expect(share).toBeLessThan(0.6);
    }
  });
});
