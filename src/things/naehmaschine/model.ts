import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Shape, ShapeGeometry, TorusGeometry, Vector2, Vector3, type Mesh, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import {
  ARM, CASE, CATCH, CLOTH, DEEP, EDGE, FAST, FRONT, GEARS, HOOK, KEPT, LOCK, LOWER, PIVOT, PLATE, RADII, REACH, ROD, ROLLER, SHAFT, SLIP, SLOW, STITCH, TENSION, TIGHT, TIP, TOP, UNDER,
  calm, camPath, eye, gape, guide, hookTurn, inside, knuckle, lever, loop, pinionTurn, roller, run, sewn, swerve, teeth, tilt, turnOf, under, type Sewing, type Wish,
} from './motion';

const SCALE = 0.115; // one centimetre
const RAD = Math.PI / 180;
/** Arm, head and column: half their width, the roundness of the edges, the wall. */
const [W, ROUND, WALL] = [4.6, 1.3, 0.45];
const FACE = -2.8; // here the head ends, the face plate sits on it
const [BED, NEAR, FAR] = [11, -6, 24.4];
const RIM = 0.5;
/** The cloth lies on the bed and hangs down over both edges. */
const [BEND, CURVE, LONG] = [10.6, 0.7, 16.4];
const [SEAM_NEAR, SEAM_FAR] = [-1.3, 6.2];
const CLEAR = -4.4; // on this side of it the cloth turns to glass, or it would hide the shafts
const DOTS = 1.9;
const BELT = 17.5;
const DRIVE = 20.3;
const MOTOR: P2 = [1.95, 13.4];

/** A thread that is laid anew all the time. It may have sharp bends. */
class Yarn {
  readonly mesh: Mesh;
  private readonly geometry = new BufferGeometry();
  constructor(kit: Kit, private readonly r: number, material: MeshPhysicalMaterial, parent: Object3D, private readonly max: number, private readonly sides = 7) {
    const count = max * (sides + 1);
    for (const name of ['position', 'normal']) this.geometry.setAttribute(name, new BufferAttribute(new Float32Array(count * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < max - 1; i++)
      for (let j = 0; j < sides; j++) {
        const [a, b] = [i * (sides + 1) + j, (i + 1) * (sides + 1) + j];
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    this.geometry.setIndex(index);
    this.mesh = kit.add(this.geometry, material, parent);
    this.mesh.userData.moves = true;
    this.mesh.frustumCulled = false;
  }
  lay(points: P3[]): void {
    const way = points.filter((p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1], p[2] - points[i - 1][2]) > 0.004).slice(0, this.max);
    this.mesh.visible = way.length > 1;
    if (way.length < 2) return;
    const [at, out] = [this.geometry.getAttribute('position') as BufferAttribute, this.geometry.getAttribute('normal') as BufferAttribute];
    const [normal, tangent, side, v] = [new Vector3(0.3, 0.2, 1), new Vector3(), new Vector3(), new Vector3()];
    way.forEach((p, i) => {
      const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]];
      tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (tangent.lengthSq() < 1e-6) tangent.set(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      tangent.normalize();
      normal.addScaledVector(tangent, -normal.dot(tangent));
      if (normal.lengthSq() < 1e-4) normal.set(tangent.y, tangent.z, tangent.x).addScaledVector(tangent, -(tangent.y * tangent.x + tangent.z * tangent.y + tangent.x * tangent.z));
      normal.normalize();
      side.crossVectors(tangent, normal);
      for (let j = 0; j <= this.sides; j++) {
        const t = (j / this.sides) * 2 * Math.PI;
        v.set(0, 0, 0).addScaledVector(normal, Math.cos(t)).addScaledVector(side, -Math.sin(t));
        const k = i * (this.sides + 1) + j;
        at.setXYZ(k, p[0] + v.x * this.r, p[1] + v.y * this.r, p[2] + v.z * this.r);
        out.setXYZ(k, v.x, v.y, v.z);
      }
    });
    at.needsUpdate = out.needsUpdate = true;
    this.geometry.setDrawRange(0, (way.length - 1) * this.sides * 6);
  }
}

/** Place at `s` along the cloth (0 is the needle) and `h` above the bed, with the direction that points away from the bed. */
function lie(s: number, h: number): { x: number; y: number; nx: number; ny: number } {
  const [side, far] = [Math.sign(s) || 1, Math.abs(s)];
  if (far <= BEND) return { x: s, y: PLATE + h, nx: 0, ny: 1 };
  const a = Math.min((far - BEND) / CURVE, Math.PI / 2);
  const [nx, ny] = [Math.sin(a), Math.cos(a)];
  const down = Math.max(0, far - BEND - (CURVE * Math.PI) / 2);
  return { x: side * (BEND + (CURVE + h) * nx), y: PLATE - CURVE + (CURVE + h) * ny - down, nx: side * nx, ny };
}

/** A strip of one layer of cloth that can lift. */
class Layer {
  private readonly parts: { geometry: BufferGeometry; corners: [number, number][] }[];
  private readonly at: number[];
  constructor(kit: Kit, material: MeshPhysicalMaterial, parent: Object3D, from: number, to: number, z0: number, z1: number, private readonly low: number) {
    const n = Math.max(2, Math.round((to - from) / 0.42));
    this.at = Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));
    // Upper side, lower side, both edges: each on its own, so that the edges stay sharp. A corner is [0 or 1 in height, z].
    const sides: [number, number][][] = [[[1, z0], [1, z1]], [[0, z1], [0, z0]], [[0, z0], [1, z0]], [[1, z1], [0, z1]]];
    this.parts = sides.map((corners) => {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array((n + 1) * 6), 3));
      const index: number[] = [];
      for (let i = 0; i < n; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
      geometry.setIndex(index);
      const mesh = kit.add(geometry, material, parent);
      mesh.userData.moves = true;
      return { geometry, corners };
    });
    // Ends, only seen on the hanging cloth: the material is seen from both sides there.
  }
  lay(lift: (s: number) => number): void {
    const up = this.at.map(lift);
    for (const { geometry, corners } of this.parts) {
      const at = geometry.getAttribute('position') as BufferAttribute;
      this.at.forEach((s, i) => corners.forEach(([high, z], k) => {
        const p = lie(s, this.low + up[i] + high * CLOTH);
        at.setXYZ(2 * i + k, p.x, p.y, z);
      }));
      at.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    }
  }
}

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#EFE4CB', 0.34, 0, { clearcoat: 0.7 });
  const lining = palette.shell('#CFC5AE', 0.6);
  const wood = palette.solid('#9A6A42', 0.7);
  const dark = palette.solid('#2B3134', 0.6);
  const brass = palette.solid('#D3A548', 0.35, 0.8);
  const teal = palette.solid('#2F6E73', 0.5);
  const rubber = palette.solid('#23292B', 0.8);
  const orange = palette.solid('#EE7F22', 0.6, 0, { emissive: '#EE7F22', emissiveIntensity: 0.16 });
  const green = palette.solid('#2F9A48', 0.6, 0, { emissive: '#2F9A48', emissiveIntensity: 0.16 });
  const [LILAC, CREAM] = ['#B39FCB', '#F2E2BE'];
  const [upper, lower] = [palette.solid(LILAC, 0.92, 0, { side: 2 }), palette.solid(CREAM, 0.92, 0, { side: 2 })];
  const [upperGlass, lowerGlass] = [LILAC, CREAM].map((c) => palette.early(palette.shell(c, 0.92)));

  // --- helpers ------------------------------------------------------------------------------------------------------------------------------------
  const arc = (x: number, y: number, r: number, n: number, from = 0, to = 2 * Math.PI): Corner[] =>
    Array.from({ length: n }, (_, i): Corner => {
      const a = from + (i / (to - from > 6.28 ? n : n - 1)) * (to - from);
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    });
  /** Plate that lies flat: outline in x and z, from `y0` to `y1`. */
  const flat = (outline: Corner[], y0: number, y1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh =>
    kit.add(new ExtrudeGeometry(shape(outline, ...holes), { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, y1, 0), material, parent);
  /** Red face in the plane x = 0 from z0, y0 to z1, y1. */
  const redSide = (z0: number, z1: number, y0: number, y1: number, parent: Object3D, x = -0.01): void =>
    void kit.add(new ShapeGeometry(shape([[z0, y0], [z1, y0], [z1, y1], [z0, y1]])).rotateY(-Math.PI / 2), cut, parent, [x, 0, 0]);
  const redFront = (x0: number, x1: number, y0: number, y1: number, parent: Object3D, z: number): void => void kit.face(shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), cut, parent, z);
  const cog = (n: number, r: number, tall: number): Corner[] =>
    Array.from({ length: n * 6 }, (_, i): Corner => {
      const a = (i / (n * 6)) * 2 * Math.PI;
      const q = r + tall * (smooth(0.15, 0.85, 0.5 + 0.5 * Math.cos(n * a)) * 2 - 1);
      return [q * Math.cos(a), q * Math.sin(a)];
    });

  // --- board and bed ----------------------------------------------------------------------------------------------------------------------------------
  const board = kit.piece('brett');
  flat([[-13, NEAR - 1.6, 1], [13, NEAR - 1.6, 1], [13, FAR + 1.6, 1], [-13, FAR + 1.6, 1]], 0, 0.8, wood, board);
  const OPEN = 3; // the needle plate lies in this opening
  const [bed, bedNear] = [kit.piece('gehaeuse'), kit.piece('gehaeuse', [-15, 0, 11.5])];
  const bedFront = kit.piece('gehaeuse', [7, 0, -7]);
  const [COL_A, COL_B] = [13 + WALL, 22.6 - WALL];
  const INNER = NEAR + RIM;
  flat([[0, INNER], [BED, INNER], [BED, FAR, 1.6], [0, FAR], [0, COL_B], [W - WALL, COL_B], [W - WALL, COL_A], [0, COL_A], [0, OPEN], [OPEN, OPEN], [OPEN, -2], [0, -2]], PLATE - RIM, PLATE, paint, bed);
  flat([[BED, INNER], [BED, FAR, 1.6], [0, FAR], [0, FAR - RIM], [BED - RIM, FAR - RIM, 1.2], [BED - RIM, INNER]], 0.8, PLATE - RIM, paint, bed);
  for (const [a, b] of [[INNER, -2], [OPEN, COL_A], [COL_B, FAR]]) redSide(a, b, PLATE - RIM, PLATE, bed);
  redSide(FAR - RIM, FAR, 0.8, PLATE - RIM, bed);
  redFront(0, BED, PLATE - RIM, PLATE, bed, INNER - 0.01);
  redFront(BED - RIM, BED, 0.8, PLATE - RIM, bed, INNER - 0.01);
  flat([[0, NEAR], [-BED, NEAR, 1.6], [-BED, FAR, 1.6], [0, FAR], [0, COL_B], [WALL - W, COL_B], [WALL - W, COL_A], [0, COL_A], [0, OPEN], [-OPEN, OPEN], [-OPEN, -2], [0, -2]], PLATE - RIM, PLATE, paint, bedNear);
  flat([[0, NEAR], [-BED, NEAR, 1.6], [-BED, FAR, 1.6], [0, FAR], [0, FAR - RIM], [RIM - BED, FAR - RIM, 1.2], [RIM - BED, INNER, 1.2], [0, INNER]], 0.8, PLATE - RIM, paint, bedNear);
  flat([[0, NEAR], [BED, NEAR, 1.6], [BED, INNER], [0, INNER]], 0.8, PLATE, paint, bedFront);

  // --- arm, head and column: two walls in the z-y plane, bent round to the sides ------------------------------------------------------------------------------
  /** Points along a line with round corners, and at each the direction into the machine. */
  const course = (corners: Corner[]): { p: P2; n: P2 }[] => {
    const points: P2[] = [];
    corners.forEach(([x, y, r = 0], i) => {
      if (!r) return void points.push([x, y]);
      const [a, b] = [corners[i - 1], corners[i + 1]];
      const to = (q: Corner): P2 => {
        const d = Math.hypot(q[0] - x, q[1] - y);
        const k = Math.min(r, d * 0.48) / d;
        return [x + (q[0] - x) * k, y + (q[1] - y) * k];
      };
      const [s, e] = [to(a), to(b)];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        points.push([(1 - t) ** 2 * s[0] + 2 * t * (1 - t) * x + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * y + t * t * e[1]]);
      }
    });
    // Long straight stretches get points near their ends, or the light runs across them.
    const full: P2[] = [];
    points.forEach((p, i) => {
      const q = points[i - 1];
      const d = q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0;
      if (d > 1.6) for (const t of [0.4 / d, 1 - 0.4 / d]) full.push([mix(q[0], p[0], t), mix(q[1], p[1], t)]);
      full.push(p);
    });
    return full.map((p, i) => {
      const [a, b] = [full[Math.max(0, i - 1)], full[Math.min(full.length - 1, i + 1)]];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { p, n: [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] };
    });
  };
  const HIGH = 27.7;
  const belly = course([[FACE, 14.6], [4.4, 14.6, 1.4], [4.4, 18.8, 2.2], [13, 18.8, 3], [13, PLATE]]);
  const top = course([[22.6, PLATE], [22.6, 26.2, 4], [6, HIGH, 5], [FACE, HIGH]]);
  /** Rows over the round edge: how far out in x, how far in from the outline. */
  const edge = (wide: number, r: number, more: number): P2[] => [[0, more], ...Array.from({ length: 7 }, (_, i): P2 => [wide - r + r * Math.sin((i / 6) * (Math.PI / 2)), more + r * (1 - Math.cos((i / 6) * (Math.PI / 2)))])];
  const [outside, within] = [edge(W, ROUND, 0), edge(W - WALL, ROUND - WALL, WALL)];
  const [arm, armNear] = [kit.piece('gehaeuse'), kit.piece('gehaeuse', [-15, 0, 11.5])];
  const place = ({ p, n }: { p: P2; n: P2 }, x: number, off: number): P3 => [x, p[1] + n[1] * off, p[0] + n[0] * off];
  for (const [group, side] of [[arm, 1], [armNear, -1]] as const) {
    for (const strip of [belly, top]) {
      kit.loft(outside.map(([x, off]) => strip.map((q) => place(q, side * x, off))), paint, group, side > 0);
      kit.loft(within.map(([x, off]) => strip.map((q) => place(q, side * x, off))), lining, group, side < 0);
    }
    for (const [x, off, material, way] of [[W, ROUND, paint, side], [W - WALL, ROUND, lining, -side]] as const) {
      const flatSide = new ShapeGeometry(new Shape([...belly, ...top].map((q) => {
        const [, y, z] = place(q, 0, off);
        return new Vector2(-way * z, y);
      }))).rotateY(way * (Math.PI / 2));
      kit.add(flatSide, material, group, [side * x, 0, 0]);
    }
  }
  for (const strip of [belly, top]) kit.loft([0, WALL].map((off) => strip.map((q) => place(q, -0.01, off))), cut, arm);
  // Rim of the open head, where the face plate sat.
  const rim = (rows: P2[]): P3[] => [...rows.map(([x, off]): P3 => [x, 14.6 + off, FACE - 0.01]), ...[...rows].reverse().map(([x, off]): P3 => [x, HIGH - off, FACE - 0.01])];
  kit.loft([rim(outside), rim(within)], cut, arm);

  // Face plate with the slot for the lever.
  const plateFace = kit.piece('gehaeuse', [7, 0, -9]);
  const slot = [...arc(...PIVOT, ARM + 0.42, 14, Math.PI - 0.66, Math.PI + 0.93), ...arc(...PIVOT, ARM - 0.42, 14, Math.PI - 0.66, Math.PI + 0.93).reverse()];
  kit.plate(shape([[-W, 14.6, 1.6], [W, 14.6, 1.6], [W, HIGH, 1.6], [-W, HIGH, 1.6]], slot), 0.5, paint, plateFace, FACE - 0.25, 0.12);
  for (const [x, y] of [[-3.7, 26.7], [3.7, 26.7], [3.7, 15.6], [-3.9, 25.2]]) kit.bar('z', 0.24, 0.12, steel, plateFace, [x, y, FACE - 0.53], 16);

  // Knob for the length of the stitch, on the side of the person who sews.
  const dial = kit.piece('knopf', [-15, 0, 11.5]);
  kit.bar('x', 1.75, 0.16, brass, dial, [-W - 0.08, 15.4, 17.6], 40);
  for (let i = 0; i <= 6; i++) {
    const a = mix(-2.2, 2.2, i / 6);
    kit.box([0.06, i % 3 ? 0.22 : 0.4, 0.1], black, dial, [-W - 0.18, 15.4 + 1.45 * Math.cos(a), 17.6 + 1.45 * Math.sin(a)], 0, [a, 0, 0]);
  }
  const knob = kit.piece('knopf', [-1, 0, 0], dial);
  const cap = kit.bar('x', 1.05, 0.9, dark, knob, [-0.45, 0, 0], 28);
  const mark = kit.box([0.08, 0.7, 0.16], chrome, knob, [-0.92, 0.55, 0], 0);
  for (const m of [cap, mark]) m.userData.moves = true;

  // --- needle plate -------------------------------------------------------------------------------------------------------------------------------------------
  const HALF = 0.05; // the plate and the cloth are cut just in front of the thread
  const plate = kit.piece('stichplatte', [0, 0, 0]);
  const gap = (z: number, by: number): Corner[] => [[0.34, z], [0.34, by], [-0.34, by], [-0.34, z]];
  const SLOTS: P2[] = [[0.72, 1.12], [1.72, 2.12]];
  flat([[-OPEN, HALF], ...gap(HALF, 0.36).reverse(), [OPEN, HALF], [OPEN, OPEN], [-OPEN, OPEN]], UNDER, PLATE - 0.01, chrome, plate, ...SLOTS.map(([a, b]): Corner[] => [[-1.75, a], [1.75, a], [1.75, b], [-1.75, b]]));
  redFront(-OPEN, -0.34, UNDER, PLATE - 0.01, plate, HALF - 0.01);
  redFront(0.34, OPEN, UNDER, PLATE - 0.01, plate, HALF - 0.01);
  const plateNear = kit.piece('stichplatte', [0, 0, -6]);
  flat([[-OPEN, HALF], [-OPEN, -2], [OPEN, -2], [OPEN, HALF], ...gap(HALF, -0.36)], UNDER, PLATE - 0.01, chrome, plateNear);

  // --- main shaft: crank, cam, belt wheels, handwheel -------------------------------------------------------------------------------------------------------------
  const shaft = kit.piece('welle', [0, 0, 0]);
  kit.bar('z', 0.5, 23, steel, shaft, [0, 0, 13.4], 28);
  const web = kit.piece('kurbel', [0, 0, -3]);
  // The pin sits at the top of the crank, a weight on the other side keeps the balance.
  kit.plate(shape([...arc(0, 1.95, 0.75, 14, 0.1, Math.PI - 0.1), ...arc(0, 0, 2.7, 22, Math.PI + 0.45, 2 * Math.PI - 0.45)]), 0.6, steelDark, web, 1.6, 0.06);
  kit.bar('z', 0.36, 1.1, chrome, web, [0, 2, 0.95], 20);
  kit.bar('z', 0.62, 0.7, steel, web, [0, 0, 1.6], 24);
  const cam = kit.piece('kurve', [0, 0, 0]);
  const mid = camPath(180);
  const offset = (by: number): Corner[] => mid.map((p, i): Corner => {
    const [a, b] = [mid[(i + 179) % 180], mid[(i + 1) % 180]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n: P2 = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
    const out = Math.sign(n[0] * p[0] + n[1] * p[1]);
    return [p[0] + n[0] * by * out, p[1] + n[1] * by * out];
  });
  const DISC = Math.max(...mid.map(([x, y]) => Math.hypot(x, y))) + ROLLER.r + 0.28;
  kit.plate(shape(arc(0, 0, DISC, 72)), 0.3, steelDark, cam, ROLLER.z + 0.62, 0.04);
  kit.plate(shape(offset(-ROLLER.r)), 0.55, brass, cam, ROLLER.z + 0.2, 0.03);
  kit.plate(shape(arc(0, 0, DISC, 72), offset(ROLLER.r).reverse()), 0.55, brass, cam, ROLLER.z + 0.2, 0.03);
  const pulleys = kit.piece('riemen', [0, 0, 0]);
  const groove = (r: number, wide: number, z: number, material: MeshPhysicalMaterial, parent: Object3D): void =>
    void kit.turned('z', [[z - wide / 2 - 0.12, 0], [z - wide / 2 - 0.12, r + 0.22], [z - wide / 2, r + 0.22], [z - wide / 2, r - 0.05], [z + wide / 2, r - 0.05], [z + wide / 2, r + 0.22], [z + wide / 2 + 0.12, r + 0.22], [z + wide / 2 + 0.12, 0]].reverse() as P2[], material, parent, [0, 0, 0], 36);
  const [WHEEL, SLIM] = [1.1, 0.5];
  groove(WHEEL, 1, BELT, teal, pulleys);
  groove(2.1, SLIM, DRIVE, teal, pulleys);
  const hand = kit.piece('handrad', [0, 0, 5]);
  kit.turned('z', [[23.3, 2.7], [23.2, 3.2], [23.4, 3.55], [24.4, 3.55], [24.6, 3.2], [24.5, 2.7], [23.3, 2.7]].reverse() as P2[], chrome, hand, [0, 0, 0], 60);
  kit.turned('z', [[22.9, 0], [22.9, 0.9], [24.6, 0.9], [24.9, 0.6], [24.9, 0]].reverse() as P2[], teal, hand, [0, 0, 0], 30);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 2 * Math.PI;
    kit.rod([0.8 * Math.cos(a), 0.8 * Math.sin(a), 23.9], [2.8 * Math.cos(a), 2.8 * Math.sin(a), 23.9], 0.3, teal, hand, 12);
  }
  kit.bar('z', 0.3, 0.3, orange, hand, [0, 3.1, 24.6], 14);

  // Bearings, held by the far side of the arm.
  for (const z of [5, 14.6, 21.6]) {
    kit.bar('z', 0.95, 0.9, brass, arm, [0, SHAFT[1], z], 28);
    kit.box([W - WALL - 0.6, 1.1, 0.7], lining, arm, [(W - WALL) / 2 + 0.3, SHAFT[1], z], 0.05);
  }

  // --- rod, needle bar, needle -----------------------------------------------------------------------------------------------------------------------------------
  const RODZ = 0.78;
  const link = kit.piece('kurbel', [0, 0, -5]);
  // It hangs from the crank pin: its own origin is there, the needle bar is at -ROD.
  kit.plate(shape([...arc(0, 0, 0.72, 16, 0.3, Math.PI - 0.3), [-0.34, -0.9], [-0.3, 0.8 - ROD], ...arc(0, -ROD, 0.56, 16, Math.PI - 0.6, 2 * Math.PI + 0.6), [0.3, 0.8 - ROD], [0.34, -0.9]], arc(0, 0, 0.36, 16).reverse()), 0.4, brass, link, RODZ, 0.04);
  const bar = kit.piece('nadelstange', [0, 0, -9]);
  // Origin at the eye of the needle.
  kit.bar('y', 0.36, 11.6, steel, bar, [0, 9.1, 0], 24);
  kit.box([1.05, 0.95, 0.9], steelDark, bar, [0, REACH, 0.02], 0.08);
  kit.bar('z', 0.25, 1, chrome, bar, [0, REACH, 0.6], 18);
  kit.bar('y', 0.5, 1, steelDark, bar, [0, 3.7, 0], 24);
  kit.bar('x', 0.16, 0.5, chrome, bar, [-0.7, 3.7, 0], 14);
  kit.add(new TorusGeometry(0.17, 0.05, 8, 18).rotateX(Math.PI / 2), chrome, bar, [0, 3.35, -0.62]);
  const needle = kit.piece('nadel', [0, 0, -9]);
  kit.turned('y', [[-0.45, 0], [-0.1, 0.1], [0.2, 0.14], [2.3, 0.14], [2.5, 0.22], [3.3, 0.22]], chrome, needle, [0, 0, 0], 18);
  kit.box([0.07, 0.3, 0.3], black, needle, [0, 0, 0], 0);
  // Bushes that guide the bar.
  for (const [y, high] of [[14.7, 1], [21.95, 0.6]] as const) kit.bar('y', 0.72, high, brass, arm, [0, y, 0], 26);
  kit.box([3.6, 0.5, 0.7], lining, arm, [2.3, 21.95, 0], 0.05);

  // --- lever that pulls the thread tight --------------------------------------------------------------------------------------------------------------------------
  const LEVERZ = -2.1;
  const swing = kit.piece('fadenhebel', [0, 0, -6]);
  // Along -x from the pivot; the rotation takes the sign of the angle.
  kit.plate(shape([...arc(0, 0, 0.62, 14, -Math.PI / 2, Math.PI / 2), [-ARM + 0.2, 0.26, 0.2], [-ARM - 0.35, 0.2, 0.2], [-ARM - 0.35, -0.2, 0.2], [-ARM + 0.2, -0.26, 0.2]]), 0.34, chrome, swing, LEVERZ, 0.04);
  kit.bar('z', 0.17, 1.35, chrome, swing, [-ARM, 0, LEVERZ - 0.8], 16);
  kit.add(new TorusGeometry(0.24, 0.075, 8, 20), chrome, swing, [-ARM, 0, FRONT]);
  kit.bar('z', 0.34, 5, steel, swing, [0, 0, 0.35], 20);
  const crook = kit.piece('fadenhebel', [0, 0, -6]);
  kit.plate(shape([...arc(0, 0, 0.6, 12, Math.PI / 2, 1.5 * Math.PI), ...arc(ROLLER.arm, 0, 0.42, 12, -Math.PI / 2, Math.PI / 2)]), 0.3, chrome, crook, ROLLER.z - 0.4, 0.03);
  kit.bar('z', ROLLER.r - 0.03, 0.9, steel, crook, [ROLLER.arm, 0, ROLLER.z + 0.1], 20);

  // --- presser foot ----------------------------------------------------------------------------------------------------------------------------------------------------
  const foot = kit.piece('fuss', [6, 0, -4]);
  const POLE = 2.05;
  kit.bar('y', 0.36, 8.7, steel, foot, [POLE, 14.6, 0], 24);
  kit.bar('y', 0.7, 0.4, steelDark, foot, [POLE, 15.7, 0], 24);
  const coil = Array.from({ length: 121 }, (_, i): P3 => [POLE + 0.55 * Math.cos((i / 120) * 14 * Math.PI), mix(15.9, 18.6, i / 120), 0.55 * Math.sin((i / 120) * 14 * Math.PI)]);
  const spring = new Yarn(kit, 0.09, chrome, foot, 121, 6);
  spring.lay(coil);
  kit.bar('y', 0.6, 0.8, brass, arm, [POLE, 14.7, 0], 24);
  kit.box([1.7, 0.45, 1.2], lining, arm, [POLE + 1, 18.85, 0], 0.05);
  kit.box([0.9, 1.1, 0.8], steelDark, foot, [POLE, 10.8, 0], 0.08);
  kit.rod([POLE, 10.6, 0.1], [1.4, TOP + 0.3, 0.55], 0.26, steelDark, foot, 14);
  const SOLE = TOP + 0.02;
  flat([[0.6, HALF], [2.7, HALF], [2.7, 1.25, 0.3], [-1.5, 1.25, 0.3], [-1.5, 0.45], [0.6, 0.45]], SOLE, SOLE + 0.24, chrome, foot);
  kit.rod([-1.4, SOLE + 0.12, 0.85], [-2.1, SOLE + 0.62, 0.85], 0.2, chrome, foot, 12, 0.2);
  const toe = kit.piece('fuss', [6, 0, -6]);
  const pane = palette.early(palette.shell('#E3E6E6', 0.16, 0.9));
  flat([[-1.5, -1.1, 0.3], [2.7, -1.1, 0.3], [2.7, HALF], [0.6, HALF], [0.6, -0.4], [-1.5, -0.4]], SOLE, SOLE + 0.24, pane, toe);

  // --- tension, guides, spool --------------------------------------------------------------------------------------------------------------------------------------------
  const tension = kit.piece('spannung', [-4, 0, -9]);
  const [TX, TY] = TENSION;
  kit.bar('z', 0.2, 2.7, steel, tension, [TX, TY, FRONT - 0.2], 18);
  for (const [z, s] of [[FRONT + 0.14, 1], [FRONT - 0.14, -1]]) kit.turned('z', (s > 0 ? [[0.12, 0], [0.12, 0.95], [-0.02, 0.98], [-0.08, 0.6], [-0.08, 0]] : [[0.08, 0], [0.08, 0.6], [0.02, 0.98], [-0.12, 0.95], [-0.12, 0]]) as P2[], chrome, tension, [TX, TY, z], 36);
  const squeeze = new Yarn(kit, 0.07, steelDark, tension, 80, 6);
  squeeze.lay(Array.from({ length: 80 }, (_, i): P3 => [TX + mix(0.62, 0.34, i / 79) * Math.cos((i / 79) * 9 * Math.PI), TY + mix(0.62, 0.34, i / 79) * Math.sin((i / 79) * 9 * Math.PI), FRONT - 0.3 - 0.75 * (i / 79)]));
  kit.bar('z', 0.62, 0.4, brass, tension, [TX, TY, FRONT - 1.25], 26);
  kit.box([3, 0.5, 0.3], steelDark, tension, [TX + 1.3, TY - 0.7, FACE - 0.05], 0.05, [0, 0, -0.18]);
  // The two fixed eyes for the thread.
  const eyes = kit.piece('spannung', [0, 0, -3]);
  kit.rod([0.6, 14.9, FACE + 0.5], [EDGE[0] + 0.1, EDGE[1] + 0.05, FRONT + 0.2], 0.09, chrome, eyes, 10);
  kit.add(new TorusGeometry(0.2, 0.07, 8, 18), chrome, eyes, [EDGE[0], EDGE[1], FRONT]);
  const [G1, G2]: P3[] = [[0.7, 29.3, 5.4], [TX - 0.3, HIGH + 0.7, -1.7]];
  const spoolSide = kit.piece('garnrolle', [0, 4, 0]);
  for (const [x, y, z] of [G1, G2]) {
    kit.bar('y', 0.11, y - 27, steel, spoolSide, [x, (y + 27) / 2 - 0.2, z], 12);
    kit.add(new TorusGeometry(0.22, 0.075, 8, 20), chrome, spoolSide, [x, y, z]);
  }
  const SPOOL: P3 = [0.4, 26.95, 12];
  kit.bar('y', 1.3, 0.2, steelDark, spoolSide, [SPOOL[0], SPOOL[1] + 0.05, SPOOL[2]], 32);
  kit.bar('y', 0.16, 6, steel, spoolSide, [SPOOL[0], SPOOL[1] + 2.9, SPOOL[2]], 14);
  const spool = kit.piece('garnrolle', [0, 4, 0]);
  for (const y of [0.3, 4.7]) kit.bar('y', 1.45, 0.3, wood, spool, [0, y, 0], 36);
  const wound = 40;
  kit.turned('y', Array.from({ length: wound * 2 + 1 }, (_, i): P2 => [0.45 + (i / (wound * 2)) * 4.1, 1.18 + (i % 2 ? 0.05 : 0)]), orange, spool, [0, 0, 0], 32);
  kit.box([0.9, 0.06, 0.2], brass, spool, [0.7, 4.87, 0], 0);

  // --- lower shaft, gears, feed -------------------------------------------------------------------------------------------------------------------------------------------
  const GEARZ = 9.6;
  const low = kit.piece('zahnraeder', [0, 0, 0]);
  kit.bar('z', 0.42, 15.6, steel, low, [0, 0, 11], 24);
  kit.plate(shape(cog(GEARS.big, RADII[0], 0.16), ...[0, 1, 2, 3, 4].map((i) => arc(1.6 * Math.cos(i * 1.2566), 1.6 * Math.sin(i * 1.2566), 0.48, 16).reverse())), 0.9, brass, low, GEARZ, 0.03);
  const lowWheel = kit.piece('riemen', [0, 0, 0]);
  groove(WHEEL, 1, BELT, teal, lowWheel);
  const hookShaft = kit.piece('zahnraeder', [0, 0, 0]);
  const pinion = kit.piece('zahnraeder', [0, 0, 0]);
  kit.plate(shape(cog(GEARS.small, RADII[1], 0.16)), 1, chrome, pinion, GEARZ, 0.03);
  kit.bar('z', 0.38, 9.6, steel, hookShaft, [0, 0, 5.8], 24);
  for (const [x, y, z, r] of [[HOOK[0], HOOK[1], 3.2, 0.7], [HOOK[0], HOOK[1], 11.4, 0.7], [LOWER[0], LOWER[1], 12.4, 0.75], [LOWER[0], LOWER[1], 19.4, 0.75]] as const) {
    kit.bar('z', r, 0.9, brass, board, [x, y, z], 24);
    kit.box([1, y - 0.6 - r * 0.6, 0.7], dark, board, [x, 0.7 + (y - 0.6 - r * 0.6) / 2, z], 0.05);
  }
  const feedBox = kit.piece('transport', [-3, 0, 0]);
  flat([[LOWER[0] - 1.9, 4.4, 0.4], [LOWER[0] + 1.9, 4.4, 0.4], [LOWER[0] + 1.9, 7.6, 0.4], [LOWER[0] - 1.9, 7.6, 0.4]], 0.8, 5.9, teal, feedBox);
  kit.box([1.7, 0.12, 1.2], black, feedBox, [LOWER[0], 5.92, 6], 0);
  const dog = kit.piece('transport', [0, 0, 0]);
  // Origin on the plate, under the needle.
  for (const [a, b] of SLOTS) {
    const saw: Corner[] = [[-1.1, -0.6]];
    for (let i = 0; i < 6; i++) saw.push([-1.1 + i * 0.36, -0.24], [-1.1 + i * 0.36 + 0.3, 0]);
    saw.push([1.1, -0.24], [1.1, -0.6]);
    kit.plate(shape(saw), b - a - 0.1, steel, dog, (a + b) / 2, 0.01);
  }
  kit.box([2.6, 0.22, 1.7], steelDark, dog, [0, -0.7, 1.42], 0.03);
  kit.box([0.9, 0.22, 4.6], steelDark, dog, [0, -0.7, 4.1], 0.03);
  kit.box([4.5, 0.3, 0.9], steelDark, dog, [LOWER[0] / 2, -0.7, 6], 0.04);
  kit.box([0.8, 3, 0.7], steelDark, dog, [LOWER[0], -2.05, 6], 0.04);

  // --- hook and bobbin ------------------------------------------------------------------------------------------------------------------------------------------------------
  const hookPiece = kit.piece('greifer', [0, 0, -4]);
  const [HIN, HOUT] = [0.12, 0.98];
  // The beak at angle 0 (up), the rest trails behind it: rows of four corners, thin at the point.
  const SWEEP = 235;
  const cross = Array.from({ length: 48 }, (_, i) => {
    const t = (i / 47) * SWEEP;
    const [grow, wide] = [smooth(0, 34, t) ** 0.7, smooth(0, 62, t)];
    const [r1, r0] = [TIP, TIP - 0.05 - 0.42 * grow];
    const [z0, z1] = [mix(0.27, HIN, wide), mix(0.33, HOUT, wide)];
    const a = -t * RAD;
    const at = (r: number, z: number): P3 => [r * Math.sin(a), r * Math.cos(a), z];
    return [at(r1, z0), at(r1, z1), at(r0, z1), at(r0, z0)];
  });
  for (let k = 0; k < 4; k++) kit.loft([k, (k + 1) % 4].map((c) => cross.map((row) => row[c])), chrome, hookPiece);
  const last = cross[cross.length - 1];
  kit.loft([[last[0], last[1]], [last[3], last[2]]], chrome, hookPiece);
  kit.loft([[last[0], last[1]], [last[3], last[2]]], chrome, hookPiece, true);
  kit.plate(shape(arc(0, 0, TIP - 0.12, 48), ...[0, 1, 2].map((i) => arc(1.15 * Math.cos(i * 2.0944 + 0.5), 1.15 * Math.sin(i * 2.0944 + 0.5), 0.42, 16).reverse())), 0.2, steel, hookPiece, 0.87, 0.02);
  const box = kit.piece('spule', [0, 0, -7.5]);
  kit.turned('z', [[-DEEP, CASE], [-DEEP, CASE - 0.14], [DEEP - 0.1, CASE - 0.14], [DEEP - 0.1, 0], [DEEP, 0], [DEEP, CASE], [-DEEP, CASE]], brass, box, [0, 0, 0], 48);
  kit.turned('z', [[-DEEP, CASE], [-DEEP, CASE - 0.14], [DEEP - 0.1, CASE - 0.14], [DEEP - 0.1, 0], [DEEP, 0], [DEEP, CASE], [-DEEP, CASE]].reverse() as P2[], brass, box, [0, 0, 0], 48);
  // Here the lower thread leaves the case.
  const EXIT: P3 = [-0.35, CASE + 0.03, -0.3];
  kit.box([0.5, 0.16, 0.5], steelDark, box, [EXIT[0], CASE - 0.02, -0.25], 0.03);
  // A finger that lies against the case keeps it from turning along.
  kit.box([0.36, 0.5, 0.34], steelDark, board, [HOOK[0] - CASE - 0.52, HOOK[1] - 1.05, -0.62], 0.05);
  kit.rod([HOOK[0] - CASE - 0.6, HOOK[1] - 1.2, -0.62], [HOOK[0] - 2.4, 0.8, -1.6], 0.2, steelDark, board, 14);
  const bobbin = kit.piece('spule', [0, 0, -10.5]);
  const REEL = CASE - 0.2;
  kit.plate(shape(arc(0, 0, REEL, 40), ...[0, 1, 2, 3, 4, 5].map((i) => arc(0.8 * Math.cos(i * 1.0472), 0.8 * Math.sin(i * 1.0472), 0.27, 14).reverse()), arc(0, 0, 0.2, 14).reverse()), 0.06, chrome, bobbin, -0.42, 0);
  kit.plate(shape(arc(0, 0, REEL, 40)), 0.06, chrome, bobbin, 0.34, 0);
  kit.bar('z', 0.3, 0.76, steel, bobbin, [0, 0, -0.04], 20);
  const fill = kit.piece('unterfaden', [0, 0, -10.5]);
  const FULL = REEL - 0.14;
  kit.bar('z', FULL, 0.68, green, fill, [0, 0, -0.04], 40);

  // --- motor ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const motor = kit.piece('motor', [7, 0, 5]);
  kit.bar('z', 1.6, 4.6, teal, motor, [MOTOR[0], MOTOR[1], 16.6], 40);
  for (const z of [14.6, 18.6]) kit.bar('z', 1.66, 0.3, steelDark, motor, [MOTOR[0], MOTOR[1], z], 40);
  for (let i = 0; i < 9; i++) kit.box([0.1, 0.24, 2.6], black, motor, [MOTOR[0] + 1.6 * Math.cos(2.2 + i * 0.35), MOTOR[1] + 1.6 * Math.sin(2.2 + i * 0.35), 16.6], 0, [0, 0, 2.2 + i * 0.35 + Math.PI / 2]);
  kit.box([1.4, 4, 3], dark, motor, [MOTOR[0] + 0.6, 10, 16.6], 0.1);
  const rotor = kit.piece('motor', [7, 0, 5]);
  kit.bar('z', 0.2, 2.6, steel, rotor, [0, 0, 19.8], 16);
  groove(0.6, SLIM, DRIVE, brass, rotor);

  // Belts: a band round two wheels, with marks that travel.
  /** Around both wheels, `a` with radius ra and `b` with rb: `n` points and the direction outwards. */
  const round = (a: P2, ra: number, b: P2, rb: number): { at: (d: number) => { x: number; y: number; t: number }; long: number } => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const [d, dir] = [Math.hypot(dx, dy), Math.atan2(dy, dx)];
    const lean = Math.acos((ra - rb) / d);
    const free = Math.sqrt(d * d - (ra - rb) ** 2);
    // Anticlockwise: round a on its far side, along, round b, back.
    const parts = [ra * (2 * Math.PI - 2 * lean), free, rb * 2 * lean, free];
    const long = parts.reduce((n, p) => n + p, 0);
    return {
      long,
      at: (way) => {
        let w = ((way % long) + long) % long;
        const on = (c: P2, r: number, t: number): { x: number; y: number; t: number } => ({ x: c[0] + r * Math.cos(t), y: c[1] + r * Math.sin(t), t });
        if (w < parts[0]) return on(a, ra, dir + lean + w / ra);
        w -= parts[0];
        const [p, q] = [on(a, ra, dir - lean), on(b, rb, dir - lean)];
        if (w < parts[1]) return { x: mix(p.x, q.x, w / free), y: mix(p.y, q.y, w / free), t: dir - lean };
        w -= parts[1];
        if (w < parts[2]) return on(b, rb, dir - lean + w / rb);
        w -= parts[2];
        const [u, v] = [on(b, rb, dir + lean), on(a, ra, dir + lean)];
        return { x: mix(u.x, v.x, w / free), y: mix(u.y, v.y, w / free), t: dir + lean };
      },
    };
  };
  const belts = kit.piece('riemen', [0, 0, 0]);
  const marks: { mesh: InstancedMesh; way: ReturnType<typeof round>; r: number; z: number; out: number }[] = [];
  for (const [way, wide, z, r, n, out] of [[round(SHAFT, WHEEL + 0.09, LOWER, WHEEL + 0.09), 0.86, BELT, WHEEL, 60, -0.06], [round(SHAFT, 2.14, MOTOR, 0.64), 0.4, DRIVE, 2.1, 0, 0]] as const) {
    const points = Array.from({ length: 160 }, (_, i) => way.at((i / 160) * way.long));
    const ring = (by: number): Corner[] => points.map(({ x, y, t }): Corner => [x + by * Math.cos(t), y + by * Math.sin(t)]);
    kit.plate(shape(ring(0.09), ring(-0.05).reverse()), wide, rubber, belts, z, 0);
    if (!n) continue;
    const mesh = new InstancedMesh(new BoxGeometry(0.1, 0.16, wide), rubber, n);
    mesh.userData.moves = true;
    belts.add(mesh);
    marks.push({ mesh, way, r, z, out });
    // Light marks on the back of the belt, so that you see it run.
    const light = new InstancedMesh(new BoxGeometry(0.04, 0.5, wide * 0.7), brass, 6);
    light.userData.moves = true;
    belts.add(light);
    marks.push({ mesh: light, way, r, z, out: 0.1 });
  }

  // --- cloth ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const cloth = kit.piece('stoff');
  const layers = [0, 1].flatMap((k) => [
    new Layer(kit, k ? upper : lower, cloth, CLEAR, LONG, HALF, SEAM_FAR, k * CLOTH),
    new Layer(kit, k ? upperGlass : lowerGlass, cloth, -LONG, CLEAR, HALF, SEAM_FAR, k * CLOTH),
    new Layer(kit, k ? upperGlass : lowerGlass, cloth, -LONG, LONG, SEAM_NEAR, HALF, k * CLOTH),
  ].map((layer) => ({ layer, upper: k === 1 })));
  const ROWS = [1.5, 3.2, 4.9];
  const PER = Math.floor((2 * LONG) / DOTS);
  const dots = new InstancedMesh(new CylinderGeometry(0.42, 0.42, 0.03, 20), palette.solid('#F7F0E2', 0.9), ROWS.length * PER);
  dots.userData.moves = true;
  dots.frustumCulled = false;
  dots.receiveShadow = true;

  // --- threads ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const threads = kit.piece('oberfaden');
  const over = new Yarn(kit, 0.095, orange, threads, 420);
  const [below, tail] = [kit.piece('unterfaden'), kit.piece('unterfaden')];
  const bottoms = [0, 1, 2, 3].map(() => new Yarn(kit, 0.09, green, below, 160));
  const feeder = new Yarn(kit, 0.09, green, tail, 40);

  kit.lid(armNear, [-4, 0, -1]);
  kit.lid(dial, [-4, 0, -1]);
  kit.lid(bedNear, [-4, 0, -1]);
  kit.lid(bedFront, [0, 0, -3]);
  kit.lid(plateFace, [0, 0, -4]);
  kit.lid(plateNear, [0, 0, -1.4]);
  kit.bake();
  cloth.add(dots);

  let now: Sewing = sewn(3 + 60 / 360);
  const want: Wish = { rate: 0, hand: null, stitch: STITCH, bare: false };
  let tempo = 0.3;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let [on, missing] = [false, false];
  /** Stitches the machine still owes the experiment. */
  let owed = 0;
  let riding: number | null = null;
  const [matrix, spare] = [new Matrix4(), new Matrix4()];
  const [ex, ey, ez] = [new Vector3(), new Vector3(), new Vector3(0, 0, 1)];

  const LOOSE = 2 * CLOTH + 0.06;
  /** Upper thread from the oldest hole to the newest, and all stretches of the lower thread. */
  const seam = (work: Sewing, lift: (s: number) => number): { over: P3[]; under: P3[][]; newest: P3 | null } => {
    const [overs, unders]: [P3[], P3[][]] = [[], []];
    const at = (s: number, h: number): P3 => {
      const p = lie(s, h);
      return [p.x, p.y, 0];
    };
    /** Along the cloth, following its bend. */
    const along = (a: number, b: number, h: (s: number) => number): P3[] => {
      const n = Math.max(1, Math.ceil(Math.abs(b - a) / 0.45));
      return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)).map((s) => at(s, h(s)));
    };
    let current: P3[] | null = null;
    let before: number | null = null;
    for (const { at: hole, bare } of [...work.holes].reverse()) {
      const s = work.cloth - hole;
      if (s > LONG - 0.1) continue;
      const topside = (q: number): number => LOOSE + lift(q);
      if (before !== null) overs.push(...along(before - 0.07, s + 0.07, topside));
      else overs.push(...along(LONG - 0.1, s + 0.07, topside));
      if (!bare) {
        overs.push(at(s + 0.05, CLOTH + 0.02), at(s, CLOTH - 0.05), at(s - 0.05, CLOTH + 0.02));
        if (!current) unders.push((current = before === null ? along(LONG - 0.1, s + 0.07, () => 0.0) : []));
        else current.push(...along(before! - 0.07, s + 0.07, () => 0.0));
        current.push(at(s + 0.05, CLOTH - 0.02), at(s, CLOTH + 0.06), at(s - 0.05, CLOTH - 0.02));
      } else {
        // The upper thread only dips a little into the hole.
        overs.push(at(s, LOOSE + lift(s) - 0.04));
        current = null;
      }
      before = s;
    }
    const end = work.holes[0];
    return { over: overs, under: unders, newest: end && !end.bare ? at(work.cloth - end.at - 0.05, CLOTH - 0.02) : null };
  };

  const arrange = (): void => {
    const deg = inside(now);
    const turned = turnOf(now.turn * 360);
    const e = eye(deg);
    const a = tilt(deg);
    for (const p of [shaft, web, cam, pulleys, hand]) kit.put(p, ...SHAFT, 0, turned);
    const pinAt = knuckle(deg);
    kit.put(link, pinAt[0], pinAt[1], 0, Math.asin(pinAt[0] / ROD) * -1);
    kit.put(bar, 0, e, 0);
    kit.put(needle, 0, e, 0);
    kit.put(swing, ...PIVOT, 0, -a);
    const r = roller(deg);
    kit.put(crook, ...PIVOT, 0, Math.atan2(r[1] - PIVOT[1], r[0] - PIVOT[0]));
    kit.put(low, ...LOWER, 0, turned);
    kit.put(lowWheel, ...LOWER, 0, turned);
    kit.put(pinion, ...HOOK, 0, pinionTurn(now.turn * 360));
    for (const p of [hookPiece, hookShaft]) kit.put(p, ...HOOK, 0, hookTurn(now.turn * 360));
    kit.put(box, ...HOOK, 0);
    const reeled = -now.cloth / FULL;
    kit.put(bobbin, ...HOOK, 0, reeled);
    kit.put(fill, ...HOOK, 0, reeled);
    kit.put(spool, ...SPOOL, 0);
    spool.rotation.y = now.cloth / 1.18;
    kit.put(rotor, ...MOTOR, 0, turned * (2.14 / 0.64));
    kit.put(knob, -W - 0.16, 15.4, 17.6);
    knob.rotation.x = mix(-2.2, 2.2, (want.stitch - 0.4) / 0.6);
    const push = teeth(deg);
    kit.put(dog, now.stitch * (push.way - 0.5), PLATE + push.up, 0);
    kit.setPhases(phases);

    for (const { mesh, way, z, out } of marks) {
      const n = mesh.count;
      for (let i = 0; i < n; i++) {
        const p = way.at((i / n) * way.long + turned * (WHEEL + 0.09));
        const [c, s] = [Math.cos(p.t), Math.sin(p.t)];
        mesh.setMatrixAt(i, matrix.makeBasis(ex.set(c, s, 0), ey.set(-s, c, 0), ez).setPosition(p.x + c * out, p.y + s * out, z));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Cloth with its dots.
    const lift = (s: number): number => gape(s, now);
    for (const { layer, upper: high } of layers) layer.lay(high ? lift : () => 0);
    const span = PER * DOTS;
    ROWS.forEach((z, row) => {
      for (let i = 0; i < PER; i++) {
        const s = ((((i + (row % 2) / 2) * DOTS + now.cloth) % span) + span) % span - span / 2;
        const p = lie(s, LOOSE - 0.05 + lift(s));
        const small = clamp((LONG - 0.45 - Math.abs(s)) * 4) * (s < CLEAR + 0.4 ? 1 - phases.cut : 1);
        spare.makeScale(small, 1, small);
        dots.setMatrixAt(row * PER + i, matrix.makeBasis(ex.set(p.ny, -p.nx, 0), ey.set(p.nx, p.ny, 0), ez).multiply(spare).setPosition(p.x, p.y, z));
      }
    });
    dots.instanceMatrix.needsUpdate = true;

    // Threads. Pulled apart, only the seam in the cloth stays.
    const whole = phases.apart < 0.02;
    const done = seam(now, lift);
    const [lx, ly] = lever(a);
    const path = under(deg, now.stitch);
    const hold: P3 = now.bare && path.hold[1] > UNDER && deg > SLIP ? [path.hold[0], mix(path.hold[1], TOP + 0.06, smooth(TIGHT - 40, TIGHT, deg)), 0] : path.hold;
    const inner = path.points.slice(1).map((p): P3 => (p === path.hold ? hold : p));
    const bend = arc(TX, TY, 0.32, 8, Math.PI, 2 * Math.PI).map(([x, y]): P3 => [x, y, FRONT]);
    const outer: P3[] = [
      [0, e, -0.2], guide(deg), EDGE, [lx, ly, FRONT], ...bend.reverse(), G2, G1, [SPOOL[0] - 1.2, SPOOL[1] + 2.5 + 1.6 * Math.sin(now.cloth * 0.21), SPOOL[2] - 0.2],
    ];
    over.lay(whole ? [...done.over, ...inner, ...outer] : done.over);
    bottoms.forEach((y, i) => y.lay(done.under[i] ?? []));
    fill.visible = !now.bare;
    const out: P3 = [HOOK[0] + EXIT[0], HOOK[1] + EXIT[1], EXIT[2]];
    if (whole && !now.bare && done.newest) {
      // Once the loop closes round the lower thread it takes it along, up into the cloth.
      const taken: P3[] = deg > SLIP && path.hold[1] > UNDER - 0.5 ? [[path.hold[0] + 0.1, Math.min(path.hold[1], PLATE - 0.03), 0], [path.hold[0], path.hold[1] + 0.09, 0], [path.hold[0] - 0.05, Math.min(path.hold[1], UNDER), 0]] : [];
      feeder.lay([done.newest, [done.newest[0], PLATE - 0.02, 0], ...taken, out]);
    } else feeder.lay([]);
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    want.rate = on ? mix(SLOW, FAST, tempo ** 2) * smooth(0, 0.06, tempo) : owed > 0 ? 1.3 : 0;
    want.bare = missing;
    if (calm(now, want)) return false;
    const before = now.turn;
    now = run(now, want, dt);
    owed = Math.max(0, owed - (now.turn - before));
    arrange();
    return true;
  };

  // --- ride: you are a bit of the upper thread --------------------------------------------------------------------------------------------------------------------------------------------
  const RIDE = { feed: 0.44, down: 0.54, hook: 0.7, tight: 0.84 };
  const BASE = 6; // whole turns
  const rideTurn = (s: number): number => {
    if (s < RIDE.feed) return BASE;
    if (s < RIDE.down) return BASE + (mix(0, CATCH, (s - RIDE.feed) / (RIDE.down - RIDE.feed)) / 360);
    if (s < RIDE.hook) return BASE + mix(CATCH, SLIP, (s - RIDE.down) / (RIDE.hook - RIDE.down)) / 360;
    if (s < RIDE.tight) return BASE + mix(SLIP, TIGHT, (s - RIDE.hook) / (RIDE.tight - RIDE.hook)) / 360;
    return BASE + (TIGHT + (s - RIDE.tight) * (3 * 360 / (1 - RIDE.tight))) / 360;
  };
  const still: P3[] = [[SPOOL[0] - 1.2, SPOOL[1] + 2.5, SPOOL[2] - 0.2], G1, G2, [TX - 0.32, TY, FRONT], [TX, TY - 0.32, FRONT], [TX + 0.32, TY, FRONT], [...lever(tilt(0)), FRONT], EDGE, guide(0), [0, eye(0), -0.2]];
  const lengths = still.slice(1).map((p, i) => Math.hypot(p[0] - still[i][0], p[1] - still[i][1], p[2] - still[i][2]));
  const way = (s: number): P3 => {
    if (s < RIDE.feed) {
      let left = (s / RIDE.feed) * lengths.reduce((n, l) => n + l, 0);
      for (let i = 0; i < lengths.length; i++) {
        if (left <= lengths[i]) return [0, 1, 2].map((k) => mix(still[i][k], still[i + 1][k], left / lengths[i])) as P3;
        left -= lengths[i];
      }
      return still[still.length - 1];
    }
    const work = sewn(rideTurn(s));
    const deg = (work.turn - BASE) * 360;
    if (s < RIDE.down) return [0, eye(deg), mix(-0.2, 0.3, smooth(CATCH - 24, CATCH, deg))];
    if (s < RIDE.tight) {
      const p = loop(Math.max(deg, CATCH), STITCH * smooth(318, 430, deg));
      const [q, near] = [mix(eye(CATCH), p[1], smooth(CATCH, CATCH + 14, deg)), -1.15 * smooth(RIDE.down, RIDE.down + 0.05, s) * (1 - smooth(RIDE.hook + 0.06, RIDE.tight, s))];
      // Drawn in front of the case, so that the drop can be seen.
      return [p[0], q, p[2] + near * (0.35 + 0.62 * swerve(p[0], q))];
    }
    // The stitch is done and moves away with the cloth.
    const hole = work.holes.find(({ at }) => Math.abs(at - (BASE) * STITCH) < 1e-6);
    const x = hole ? work.cloth - hole.at : work.cloth - BASE * STITCH;
    return [x, mix(LOCK, TOP + 0.12, smooth(RIDE.tight, RIDE.tight + 0.04, s)), 0];
  };

  arrange();

  return {
    root,
    home: { direction: [-5, 2.5, -6.4], target: [0, 14.6 * SCALE, 7 * SCALE], size: [33 * SCALE, 35.5 * SCALE], apartZoom: 0.42, apartShift: [-3 * SCALE, 1 * SCALE, 0] },
    footprint: [15 * SCALE, 18 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      on = next;
      if (!on) want.hand = null;
    },
    input(control, value) {
      if (control === 'tempo') tempo = clamp(value);
      if (control === 'stich') {
        want.stitch = mix(0.4, 1, clamp(value));
        arrange();
      }
      if (control === 'rad') want.hand = Number.isNaN(value) ? null : value;
    },
    value(control) {
      if (control === 'tempo') return tempo;
      if (control === 'stich') return (want.stitch - 0.4) / 0.6;
      return now.turn;
    },
    step,
    setExperiment(next) {
      if (next === missing) return;
      missing = next;
      owed = next ? 13 : now.holes.some((h) => h.bare) || now.bare ? KEPT + 2 : 0;
    },
    pathAt(s, out) {
      return out.set(...way(clamp(s))).multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      if (s === null) {
        riding = null;
        now = sewn(BASE + 60 / 360, want.stitch);
        // The seam is whole again, nothing is left to mend.
        owed = 0;
      } else {
        riding = s;
        now = sewn(rideTurn(s));
      }
      arrange();
    },
  };
}
