import { InstancedMesh, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/scannerkasse/model';
import * as M from '../src/things/scannerkasse/motion';

const run = (t: M.Till, seconds: number, fps = 60, each: () => void = () => {}): M.Till => {
  for (let i = 0; i < seconds * fps; i++) {
    t.step(1 / fps);
    each();
  }
  return t;
};
const widths = (code: string): number[] => code.match(/1+|0+/g)!.map((r) => r.length);

describe('Scannerkasse', () => {
  it('writes and reads numbers as they are on every packet', () => {
    // The worked example for the check digit.
    expect(M.checkDigit('400638133393')).toBe(1);
    for (const number of ['4006381333931', ...M.WARES.map((w) => w.number)]) {
      const code = M.stripes(number);
      expect(code.length).toBe(95);
      expect(widths(code).length).toBe(59);
      expect(M.decode(widths(code))).toBe(number);
      expect(M.decode(widths(code).reverse())).toBe(number);
    }
    expect(M.WARES.every((w) => w.number[0] === '2')).toBe(true);
  });

  it('notices when a digit is wrong', () => {
    const right = M.WARES[0].number;
    const wrong = `${right.slice(0, 7)}${(Number(right[7]) + 1) % 10}${right.slice(8)}`;
    expect(M.decode(widths(M.stripes(wrong)))).toBeNull();
  });

  it('throws the light by the law of the mirror', () => {
    for (let a = 0; a < 45; a += 1.7) {
      const turn = a * M.DEG;
      const b = M.beamAt(turn);
      expect(Math.hypot(b.dx, b.dy)).toBeCloseTo(1);
      const n = turn + (b.facet * Math.PI) / 4;
      // The same angle going in and coming out.
      expect(b.dx * Math.cos(n) + b.dy * Math.sin(n)).toBeCloseTo(-Math.cos(n));
    }
    // One degree of the wheel moves the beam by two.
    const [p, q] = [M.beamAt(135 * M.DEG), M.beamAt(136 * M.DEG)].map((b) => Math.atan2(b.dy, b.dx));
    expect((q - p) / M.DEG).toBeCloseTo(2);
  });

  it('sweeps over the whole window with every mirror', () => {
    const spots: number[] = [];
    for (let a = 0; a < 45; a += 0.1) {
      const b = M.beamAt(a * M.DEG);
      if (b.out) spots.push(b.spot);
    }
    expect(Math.min(...spots)).toBeLessThan(-7.5);
    expect(Math.max(...spots)).toBeGreaterThan(7.5);
  });

  it.each([20, 60])('beeps once for each packet, at %i pictures a second', (fps) => {
    const t = new M.Till();
    t.motor = true;
    run(t, 4, fps);
    expect(t.beeps).toBe(0);
    for (const [i, w] of M.WARES.entries()) {
      t.goal = 0.5;
      run(t, 6, fps);
      expect(t.beeps).toBe(i + 1);
      expect(t.number).toBe(w.number);
      expect(t.price).toBe(w.price);
      t.next();
      run(t, 3, fps);
    }
  });

  it('also reads while the packet moves, and again when it comes back', () => {
    const t = new M.Till();
    t.motor = true;
    let place = 0;
    const push = (from: number, to: number): void => {
      place = from;
      run(t, 6, 60, () => {
        place += (to - from) / 360;
        t.goal = place;
      });
    };
    push(0.06, 0.94);
    expect(t.beeps).toBe(1);
    run(t, 3);
    push(0.94, 0.06);
    expect(t.beeps).toBe(2);
  });

  it('can be swept by hand, forwards and backwards', () => {
    const t = new M.Till();
    t.motor = true;
    t.slide = t.goal = 0.5;
    const start = 112 * M.DEG;
    t.hand = start;
    t.step(1 / 60);
    let i = 0;
    run(t, 3, 60, () => (t.hand = start + (++i / 180) * 45 * M.DEG));
    expect(t.number).toBe(M.WARES[0].number);
    t.clear();
    run(t, 3, 60, () => (t.hand = start + (--i / 180) * 45 * M.DEG));
    expect(t.number).toBe(M.WARES[0].number);
  });

  it('draws hills for white and valleys for black', () => {
    const { code } = M.WARES[0];
    const at = (i: number): number => M.light(code, M.WIDE / 2 - (i + 0.5) * M.MODULE, M.BACK.black);
    for (let i = 0; i < 95; i++) expect(at(i) > 0.5).toBe(code[i] === '0');
  });

  it('sees nothing in orange stripes', () => {
    const t = new M.Till();
    t.motor = t.orange = true;
    t.goal = 0.5;
    run(t, 10);
    expect(t.beeps).toBe(0);
    expect(t.misses).toBeGreaterThan(3);
    t.orange = false;
    run(t, 3);
    expect(t.beeps).toBe(1);
  });

  it('is silent on the ride and shows the price at its end', () => {
    const model = create(new Kit());
    model.setRunning(true);
    model.input('ware', 0.5);
    let loud = 0;
    for (let i = 0; i < 300; i++) {
      model.step(1 / 60);
      loud = Math.max(loud, model.sound!().tones[0].power);
    }
    expect(loud).toBeGreaterThan(0);
    for (let s = 0; s <= 1; s += 0.05) {
      model.ride(s);
      expect(model.sound!().tones[0].power).toBe(0);
    }
    model.ride(null);
  });

  it('is light', () => {
    let triangles = 0;
    create(new Kit()).root.traverse((o) => {
      if (o instanceof Mesh) triangles += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o instanceof InstancedMesh ? o.count : 1);
    });
    expect(triangles).toBeLessThan(90_000);
  });
});
