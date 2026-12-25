import { Color, CylinderGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, type MeshPhysicalMaterial } from 'three';
import type { P3 } from './kit';

/** Colour of a temperature: cold is teal, warm is orange. Water and floor use the same scale, in degrees Celsius. */
const SCALE: [number, Color][] = [
  [8, new Color('#1F6F8C')], [20, new Color('#6FB3B8')], [28, new Color('#F3E2AE')], [36, new Color('#F3A33B')], [48, new Color('#EC6A12')],
];
export function heatColour(t: number, out: Color): Color {
  let i = 0;
  while (i < SCALE.length - 2 && t > SCALE[i + 1][0]) i++;
  const [[a, from], [b, to]] = [SCALE[i], SCALE[i + 1]];
  return out.copy(from).lerp(to, Math.min(1, Math.max(0, (t - a) / (b - a))));
}

/** A closed way through all pipes, as points with equal distances. */
export class Course {
  readonly points: P3[] = [];
  readonly long: number;
  private readonly gap: number;
  constructor(corners: P3[], fine = 1) {
    const ends = corners.slice(1).map((p, i) => Math.hypot(p[0] - corners[i][0], p[1] - corners[i][1], p[2] - corners[i][2]));
    this.long = ends.reduce((n, l) => n + l, 0);
    const n = Math.round(this.long / fine);
    this.gap = this.long / n;
    let [i, before] = [0, 0];
    for (let k = 0; k < n; k++) {
      const s = k * this.gap;
      while (i < ends.length - 1 && s > before + ends[i]) before += ends[i++];
      const t = ends[i] ? (s - before) / ends[i] : 0;
      this.points.push([0, 1, 2].map((c) => corners[i][c] + (corners[i + 1][c] - corners[i][c]) * t) as P3);
    }
  }
  at(s: number, out: Vector3): Vector3 {
    const n = this.points.length;
    const f = (((s / this.gap) % n) + n) % n;
    const [a, b, t] = [this.points[Math.floor(f)], this.points[(Math.floor(f) + 1) % n], f % 1];
    return out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  }
  /** Way to the point that lies nearest. */
  near(p: P3, from = 0, to = this.long): number {
    let [best, where] = [Infinity, 0];
    this.points.forEach((q, i) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (d < best && i * this.gap >= from && i * this.gap <= to) [best, where] = [d, i * this.gap];
    });
    return where;
  }
}

/** Water that goes round in a closed pipe: parcels that keep their warmth and move on together. */
export class Water {
  readonly warm: Float32Array;
  /** How far the parcels have moved. */
  gone = 0;
  readonly size: number;
  constructor(readonly long: number, size: number, start: number) {
    const n = Math.round(long / size);
    this.size = long / n;
    this.warm = new Float32Array(n).fill(start);
  }
  place(i: number): number {
    return (((i + 0.5) * this.size + this.gone) % this.long + this.long) % this.long;
  }
  /** Temperature at a place, between two parcels. */
  at(s: number): number {
    const n = this.warm.length;
    const f = ((((s - this.gone) / this.size - 0.5) % n) + n) % n;
    const i = Math.floor(f);
    return this.warm[i] + (this.warm[(i + 1) % n] - this.warm[i]) * (f - i);
  }
  move(by: number): void {
    this.gone = (this.gone + by) % this.long;
  }
}

/** A heated floor of equal tiles above a pipe. x runs from `x0`, z from `z0`. */
export class WarmFloor {
  readonly warm: Float32Array;
  private readonly next: Float32Array;
  constructor(readonly x0: number, readonly z0: number, readonly tile: number, readonly nx: number, readonly nz: number, start: number) {
    this.warm = new Float32Array(nx * nz).fill(start);
    this.next = new Float32Array(nx * nz);
  }
  /** The four tiles round a point and how much of it belongs to each: [tile, share, tile, share, ...]. */
  round(x: number, z: number): number[] {
    const [f, g] = [(x - this.x0) / this.tile - 0.5, (z - this.z0) / this.tile - 0.5];
    const [i, k] = [Math.floor(f), Math.floor(g)];
    const within = (n: number, most: number): number => Math.min(most - 1, Math.max(0, n));
    return [0, 1, 2, 3].flatMap((q) => {
      const [a, b] = [q % 2, q >> 1];
      return [within(k + b, this.nz) * this.nx + within(i + a, this.nx), (a ? f - i : 1 - f + i) * (b ? g - k : 1 - g + k)];
    });
  }
  /** Warmth creeps to the neighbours and goes up into the room. Gives back what the room gets, in watts. */
  step(dt: number, room: number, holds: number, creeps: number, gives: number): number {
    const { warm, next, nx, nz } = this;
    let given = 0;
    for (let k = 0; k < nz; k++)
      for (let i = 0; i < nx; i++) {
        const c = k * nx + i;
        const t = warm[c];
        let flow = 0;
        if (i) flow += warm[c - 1] - t;
        if (i < nx - 1) flow += warm[c + 1] - t;
        if (k) flow += warm[c - nx] - t;
        if (k < nz - 1) flow += warm[c + nx] - t;
        const up = gives * (t - room);
        given += up;
        next[c] = t + ((flow * creeps - up) * dt) / holds;
      }
    warm.set(next);
    return given;
  }
  mean(): number {
    return this.warm.reduce((n, t) => n + t, 0) / this.warm.length;
  }
}

/** The parcels of water, drawn as short rods in the colour of their warmth. */
export class WaterRods {
  readonly mesh: InstancedMesh;
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly turn = new Quaternion();
  private readonly matrix = new Matrix4();
  private readonly one = new Vector3(1, 1, 1);
  private readonly colour = new Color();
  private readonly middle = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  constructor(public water: Water, readonly course: Course, r: number, material: MeshPhysicalMaterial) {
    this.mesh = new InstancedMesh(new CylinderGeometry(r, r, water.size * 0.86, 10), material, water.warm.length);
    this.mesh.userData.moves = true;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, this.colour);
  }
  /** `shown` gives the shift of a place when the thing is pulled apart, or null where nothing is to be seen. */
  draw(shown?: (s: number, y: number) => number | null): void {
    const { middle, up } = this;
    for (let i = 0; i < this.water.warm.length; i++) {
      const s = this.water.place(i);
      const half = this.water.size * 0.43;
      this.course.at(s - half, this.a);
      this.course.at(s + half, this.b);
      middle.copy(this.a).add(this.b).multiplyScalar(0.5);
      const shift = shown ? shown(s, middle.y) : 0;
      this.turn.setFromUnitVectors(up, this.b.sub(this.a).normalize());
      if (shift === null) this.matrix.makeScale(0, 0, 0);
      else this.matrix.compose(middle.setY(middle.y + shift), this.turn, this.one);
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, heatColour(this.water.warm[i], this.colour));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
