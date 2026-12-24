import { InstancedMesh, Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/spieluhr/model';
import * as M from '../src/things/spieluhr/motion';

const run = (b: M.Box, seconds: number, { on = true, song = 0, bare = false, rate = 60 } = {}, watch: (b: M.Box, last: M.Box) => void = () => {}): M.Box => {
  for (let i = 0; i < seconds * rate; i++) {
    const last = b;
    b = M.step(b, 1 / rate, on, song, bare);
    watch(b, last);
  }
  return b;
};
/** Everything that sounds, one after another. */
const listen = (song: number): string[] => {
  const heard: string[] = [];
  const b = { ...M.fresh(), song, shift: song };
  // Exactly one turn of the drum.
  run(b, 21, { song }, (n, last) => n.phase < 2 * Math.PI && n.tines.forEach((t, i) => { for (let k = last.tines[i].count; k < t.count; k++) heard.push(M.COMB[i]); }));
  return heard;
};

describe('comb and drum', () => {
  it('has the real pitches, and longer tongues for lower ones', () => {
    expect(M.hertz('A5')).toBeCloseTo(880, 6);
    expect(M.hertz('C5')).toBeCloseTo(523.25, 1);
    for (let i = 1; i < M.TINES; i++) {
      expect(M.hertz(M.COMB[i])).toBeGreaterThanOrEqual(M.hertz(M.COMB[i - 1]));
      expect(M.lengthOf(i)).toBeLessThanOrEqual(M.lengthOf(i - 1));
    }
    // Twice the length, two octaves lower.
    const [low, high] = [M.COMB.indexOf('C5'), M.COMB.indexOf('G6')];
    expect((M.lengthOf(low) / M.lengthOf(high)) ** 2).toBeCloseTo(M.hertz('G6') / M.hertz('C5'), 6);
    expect(M.COMB.filter((_, i) => M.leaded(i))).toHaveLength(3);
  });
  it('lets a tongue go before the next pin touches it', () => {
    for (let song = 0; song < M.TUNES; song++) for (let i = 0; i < M.TINES; i++) {
      const at = M.PINS.filter((p) => p.song === song && p.tine === i).map((p) => p.angle).sort((a, b) => a - b);
      for (let k = 1; k < at.length; k++) expect(at[k] - at[k - 1]).toBeGreaterThan(2 * M.LET_GO);
    }
  });
  it('leaves a bare strip where the song begins', () => {
    const last = Math.max(...M.PINS.map((p) => p.angle));
    expect(2 * Math.PI - last + Math.min(...M.PINS.map((p) => p.angle))).toBeGreaterThan(0.5);
  });
  it('lifts by the height of the pin and lets go at the tip', () => {
    expect(M.lifted(0)).toBe(0);
    expect(M.lifted(M.LET_GO - 1e-6)).toBeCloseTo(M.LIFT, 4);
    expect(M.lifted(M.LET_GO)).toBe(0);
    const [, z] = M.spot(M.LET_GO);
    expect(-z).toBeCloseTo(M.TIPS, 9);
  });
});

describe('the songs', () => {
  const melody = (song: number): string => listen(song).filter((n) => n[1] === '5' || n === 'G4').join(' ');
  it('plays Alle meine Entchen', () => {
    expect(listen(0).filter((n) => n[1] === '5').join(' ')).toBe('C5 D5 E5 F5 G5 G5 A5 A5 A5 A5 G5 A5 A5 A5 A5 G5 F5 F5 F5 F5 E5 E5 D5 D5 D5 D5 C5');
  });
  it('plays Bruder Jakob', () => {
    expect(melody(1)).toBe('C5 D5 E5 C5 C5 D5 E5 C5 E5 F5 G5 E5 F5 G5 G5 A5 G5 F5 E5 C5 G5 A5 G5 F5 E5 C5 C5 G4 C5 C5 G4 C5');
  });
  it('plays Morgen kommt der Weihnachtsmann', () => {
    expect(listen(2).filter((n) => n[1] === '5').join(' ')).toBe(
      'C5 C5 G5 G5 A5 A5 G5 F5 F5 E5 E5 D5 D5 C5 G5 G5 F5 F5 E5 E5 D5 G5 G5 F5 F5 E5 E5 D5 C5 C5 G5 G5 A5 A5 G5 F5 F5 E5 E5 D5 D5 C5',
    );
  });
});

describe('the spring', () => {
  it('is a band that keeps its length, wound or not', () => {
    for (const w of [0, 0.7, M.AT_FIRST, M.FULL]) {
      const c = M.coil(w, 2000);
      let long = 0;
      for (let i = 1; i < c.length; i++) long += Math.hypot(c[i].r - c[i - 1].r, ((c[i].r + c[i - 1].r) / 2) * 2 * Math.PI * (c[i - 1].turn - c[i].turn));
      expect(Math.abs(long / M.BAND - 1)).toBeLessThan(0.005);
    }
    expect(M.coil(M.FULL)[120].r).toBeLessThan(M.coil(0)[120].r - 3);
  });
  it('can only be wound one way, and not further than full', () => {
    let b = M.wind(M.fresh(), 0.5);
    expect(M.wound(b)).toBeCloseTo(1.5, 9);
    b = M.wind(b, 0.2);
    expect(b.key).toBe(0.5);
    b = M.wind(b, 9);
    expect(M.wound(b)).toBeCloseTo(M.FULL, 9);
  });
  it('gives one and a half songs for one turn of the key', () => {
    const b = run(M.fresh(), 60);
    expect(b.phase / (2 * Math.PI)).toBeGreaterThan(1.45);
    expect(b.phase / (2 * Math.PI)).toBeLessThan(1.6);
    expect(M.calm(b, true, 0, false)).toBe(true);
  });
  it('plays evenly, and gets slower only at the very end', () => {
    let steady = 0;
    const b = run(M.fresh(), 20, {}, (n) => { if (n.phase > 0.5 && M.wound(n) > 0.25) { steady++; expect(n.speed).toBeGreaterThan(0.9); expect(n.speed).toBeLessThan(1.02); } });
    expect(steady).toBeGreaterThan(900);
    expect(run(b, 8).speed).toBeLessThan(0.4);
  });
  it('races through the song without the wing', () => {
    const seconds = (bare: boolean): number => {
      let [b, t] = [{ ...M.fresh(), loose: bare ? 1 : 0 }, 0];
      while (b.phase < 2 * Math.PI && t < 60) {
        b = M.step(b, 1 / 60, true, 0, bare);
        t += 1 / 60;
      }
      return t;
    };
    expect(seconds(false)).toBeGreaterThan(17);
    expect(seconds(true)).toBeLessThan(4);
  });
  it('is the same at ten and at sixty pictures a second', () => {
    const [a, b] = [60, 10].map((rate) => run(M.fresh(), 12, { rate }));
    expect(a.phase).toBeCloseTo(b.phase, 9);
    expect(a.tines.map((t) => t.count)).toEqual(b.tines.map((t) => t.count));
  });
});

describe('model', () => {
  const make = () => {
    const kit = new Kit();
    return { kit, model: create(kit) };
  };
  const heard = (model: ReturnType<typeof create>): number => model.sound!().tongues!.reduce((n, t) => n + t.count, 0);
  const go = (model: ReturnType<typeof create>, seconds: number): void => { for (let i = 0; i < seconds * 60; i++) model.step(1 / 60); };
  const find = (root: Object3D, part: string): Mesh[] => {
    const found: Mesh[] = [];
    root.traverse((o) => { if (o.parent?.userData.part === part && o instanceof Mesh) found.push(o); });
    return found;
  };
  it('is silent until somebody switches it on, and stops when switched off', () => {
    const { model } = make();
    go(model, 2);
    expect(heard(model)).toBe(0);
    model.setRunning(true);
    go(model, 5);
    const n = heard(model);
    expect(n).toBeGreaterThan(8);
    model.setRunning(false);
    go(model, 8);
    expect(heard(model)).toBeLessThan(n + 2);
    expect(model.step(1 / 60)).toBe(false);
  });
  it('gets wound a little when it is switched on empty', () => {
    const { model } = make();
    model.setRunning(true);
    go(model, 60);
    expect(model.step(1 / 60)).toBe(false);
    model.setRunning(false);
    model.setRunning(true);
    const [n, key] = [heard(model), model.value('aufziehen')];
    go(model, 6);
    expect(model.value('aufziehen')).toBeGreaterThan(key + 0.7);
    expect(heard(model)).toBeGreaterThan(n + 5);
  });
  it('changes the song by moving the drum', () => {
    const { model } = make();
    model.setRunning(true);
    model.input('lied', 0.5);
    go(model, 1);
    expect(model.value('lied')).toBe(0.5);
    model.input('lied', 1);
    go(model, 1);
    expect(model.value('lied')).toBe(1);
  });
  it('sings when a tongue is tapped, also while it stands still', () => {
    const { kit, model } = make();
    const comb = find(kit.root, 'zunge').find((o) => (o as InstancedMesh).count === M.TINES)!;
    expect(model.tap!('zunge', comb, 7)).toBe(false);
    expect(model.sound!().tongues![7]).toMatchObject({ count: 1, level: 1, hz: M.hertz('E5') });
    expect(model.step(1 / 60)).toBe(true);
    go(model, 6);
    expect(model.step(1 / 60)).toBe(false);
    model.setRunning(true);
    expect(model.tap!('zunge', comb, 7)).toBe(true);
  });
  it('keeps the experiment when it is switched off and on', () => {
    const { model } = make();
    model.setExperiment(true);
    model.setRunning(true);
    go(model, 5);
    expect(heard(model)).toBeGreaterThan(40);
    model.setRunning(false);
    model.setRunning(true);
    const n = heard(model);
    go(model, 5);
    expect(heard(model)).toBeGreaterThan(n + 25);
  });
  it('is silent during the ride, and the pin meets its tongue', () => {
    const { model } = make();
    for (let t = 0; t <= 1; t += 0.01) {
      model.ride(t);
      for (const s of model.sound!().tongues!) expect(s.level).toBe(0);
      expect(model.sound!().knock!.power).toBe(0);
    }
    model.ride(null);
    expect(heard(model)).toBe(0);
  });
});
