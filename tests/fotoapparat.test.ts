import { describe, expect, it } from 'vitest';
import type { DataTexture, Mesh, MeshPhysicalMaterial } from 'three';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/fotoapparat/model';
import * as M from '../src/things/fotoapparat/motion';

const duck = M.TOYS[0].at[0] - 0.7;
const picture = (v: number, hole: number, glass = true): M.Picture => {
  const p = new M.Picture();
  while (!p.done) p.pass(v, hole, glass);
  return p;
};
/** Middle row and column of the pixels that look like this. */
const where = (p: M.Picture, like: (r: number, g: number, b: number) => boolean): { row: number; col: number; n: number } => {
  let [row, col, n] = [0, 0, 0];
  for (let i = 0; i < M.PIXELS[0] * M.PIXELS[1]; i++)
    if (like(p.data[i * 4], p.data[i * 4 + 1], p.data[i * 4 + 2])) {
      row += Math.floor(i / M.PIXELS[0]);
      col += i % M.PIXELS[0];
      n++;
    }
  return { row: row / n / M.PIXELS[1], col: col / n / M.PIXELS[0], n };
};
const orange = (r: number, g: number, b: number): boolean => r > 170 && g < 140 && b < 80;
const yellow = (r: number, g: number, b: number): boolean => r > 180 && g > 130 && b < 90;
const slate = (r: number, g: number, b: number): boolean => r < 95 && g < 125 && b > g && b < 140;

/** How much the blocks of a coarse picture differ from their mean, in blue. */
const contrast = (p: M.Picture): number => {
  const cells = new Float64Array(12 * 9);
  const size = (M.PIXELS[0] / 12) * (M.PIXELS[1] / 9);
  for (let i = 0; i < p.data.length / 4; i++) cells[Math.floor((i % M.PIXELS[0]) / (M.PIXELS[0] / 12)) + 12 * Math.floor(Math.floor(i / M.PIXELS[0]) / (M.PIXELS[1] / 9))] += p.data[i * 4 + 2] / size;
  const mean = cells.reduce((a, b) => a + b) / cells.length;
  return cells.reduce((a, b) => a + (b - mean) ** 2, 0) / cells.length;
};

describe('Fotoapparat', () => {
  it('bends the light like a lens: one point outside, one point on the wall', () => {
    for (const x of [duck, 21, 27]) {
      const v = M.sharp(x);
      const w = M.way(v);
      for (const a of [-1, -0.4, 0, 0.7, 1]) expect(M.hit(w, v, x, 0.8, a)).toBeCloseTo(M.hit(w, v, x, 0.8, 0), 3);
      // The formula for thin lenses, with the focal length of the pair.
      const f = 1 / (2 / M.FOCAL - (2 * M.GAP) / M.FOCAL ** 2);
      expect(1 / v + 1 / (x - v)).toBeGreaterThan(0.93 / f);
      expect(1 / v + 1 / (x - v)).toBeLessThan(1.07 / f);
    }
  });

  it('has to bring the lens further out for near things', () => {
    expect(M.sharp(duck)).toBeGreaterThan(M.sharp(21));
    expect(M.sharp(21)).toBeGreaterThan(M.sharp(26));
    expect(M.NEAR - M.FAR).toBeGreaterThan(1);
    expect(M.NEAR - M.FAR).toBeLessThan(2.6);
  });

  it('draws the world upside down and the wrong way round', () => {
    const p = picture(M.sharp(duck), 1);
    const [beak, body] = [where(p, orange), where(p, yellow)];
    expect(beak.n).toBeGreaterThan(20);
    // The head is above the body, so on the wall it lies below.
    expect(beak.row).toBeLessThan(body.row);
    // The duck stands on the right of the camera, on the wall it is on the other side.
    expect(M.TOYS[0].at[2]).toBeGreaterThan(0);
    expect(body.col).toBeLessThan(0.5);
    const far = picture(M.sharp(21), 0.2);
    expect(where(far, slate).col).toBeGreaterThan(0.55);
    expect(M.lands(5, 14, 1)).toBeLessThan(0);
  });

  it('is sharp only at one distance, and with a small hole almost everywhere', () => {
    // The duck's eye is a small black spot. Out of focus it is washed out.
    const eye = (r: number, g: number, b: number): boolean => r < 50 && g < 50 && b < 50;
    expect(M.spread(M.sharp(duck), duck)).toBeCloseTo(0, 4);
    expect(Math.abs(M.spread(M.sharp(duck), 26))).toBeGreaterThan(0.5);
    expect(where(picture(M.sharp(duck), 1), eye).n).toBeGreaterThan(2);
    expect(where(picture(M.sharp(26), 1), eye).n).toBe(0);
    expect(where(picture(M.sharp(21), 0.1), eye).n).toBeGreaterThan(0);
  });

  it('shows only grey light without the lens, and an upside down picture through a tiny hole', () => {
    const open = picture(5, 1, false);
    const pin = picture(5, M.TINY, false);
    expect(where(open, orange).n || 0).toBe(0);
    expect(contrast(pin)).toBeGreaterThan(2.5 * contrast(open));
    expect(where(pin, orange).row).toBeLessThan(where(pin, yellow).row);
  });

  it('closes the hole with seven turning blades', () => {
    for (const hole of [M.OPEN, 0.5, 0.2, M.TINY]) expect(M.holeOf(M.bladeTurn(hole))).toBeCloseTo(hole);
    expect(M.bladeTurn(M.TINY)).toBeLessThan(1);
  });

  it('takes a photo: dark for a moment, then the picture stays, then it looks again', () => {
    const c = new M.Camera();
    for (let i = 0; i < 300; i++) c.step(1 / 60);
    expect(c.calm).toBe(true);
    c.shoot();
    let [covered, dark] = [0, false];
    for (let i = 0; i < 60 * 3.4; i++) {
      c.step(1 / 60);
      covered = Math.max(covered, ...c.curtains);
      dark ||= c.dark;
      expect(c.curtains[0] + c.curtains[1]).toBeLessThan(1.6);
    }
    expect([covered > 0.99, dark, c.photos, c.clicks]).toEqual([true, true, 1, 2]);
    expect(c.shown).toBeGreaterThan(0);
    expect(c.photo).toEqual(c.picture.data);
    for (let i = 0; i < 300; i++) c.step(1 / 60);
    expect(c.calm).toBe(true);
  });

  it('turns its ring until the tapped toy is sharp', () => {
    const c = new M.Camera();
    for (const toy of M.TOYS) {
      c.sharpen(toy.id);
      for (let i = 0; i < 200; i++) c.step(1 / 60);
      expect(Math.abs(M.spread(c.v, toy.at[0]))).toBeLessThan(0.2);
    }
  });

  it('shows the second photo when it follows quickly', () => {
    const kit = new Kit();
    const model = create(kit);
    model.setRunning(true);
    const run = (seconds: number): void => {
      for (let i = 0; i < seconds * 60; i++) model.step(1 / 60);
    };
    // Two pictures: the wall is empty after the click, the display keeps the photo.
    const pictures = (): Uint8Array[] => {
      const found = new Set<Uint8Array>();
      kit.root.traverse((o) => {
        const map = ((o as Mesh).material as MeshPhysicalMaterial | undefined)?.emissiveMap as DataTexture | null | undefined;
        if (map) found.add((map.image.data as Uint8Array).slice());
      });
      return [...found];
    };
    run(1);
    model.input('klick', 1);
    run(M.CLICK_TIME + 0.1);
    const first = pictures();
    model.tap!('baum');
    // Long enough for the ring to stand still and the picture to be finished.
    run(1.6);
    model.input('klick', 1);
    run(M.CLICK_TIME + 0.1);
    const second = pictures();
    expect(first.length).toBeGreaterThan(1);
    // The display belongs to the second photo, and so does the wall once it is finished.
    for (const old of first) for (const now of second) expect(now).not.toEqual(old);
  });

  it('is quick enough: one pass in a few hundredths of a second', () => {
    const p = new M.Picture();
    const start = performance.now();
    for (let i = 0; i < 5; i++) p.pass(5 + i * 0.01, 1, true);
    expect((performance.now() - start) / 5).toBeLessThan(100);
  });
});
