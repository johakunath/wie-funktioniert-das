import { CatmullRomCurve3, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector3, CylinderGeometry, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { rim } from '../../engine/teeth';
import type { Phases, ThingModel } from '../../engine/types';
import { Air, BEND, BLADES, CHORD, HINGE, HORN, HUB, Heli, LANE, PIVOT, RADIUS, RIDE, SHOWN, TAIL, TEETH, WAIT, bladePitch, flap, plateAt, rideState, rideTurn, tailPitch, wind } from './motion';

const SCALE = 0.42;
/** Height of the long shaft, and where it ends. */
const SHAFT = 1.66;
const TAIL_X = -TAIL.arm;
const TAIL_Z = -0.27;
/** Height of the swash plate when the blades lie flat, and of the rods above it. */
const PLATE = 2.42;
const RING = 0.05;
/** Big gear on the mast. */
const CROWN = 0.24;
const TAIL_GEAR = 0.062;
/** The rods from below stand so far out. */
const OUT = 0.36;
const CRANK = 0.16;
const RODS = [0, (2 * Math.PI) / 3, (-2 * Math.PI) / 3];
const LEVER: P3 = [0.62, 0.74, 0.07];
const GRIP = 0.44;
const STICK: P3 = [1.3, 0.6, 0.31];
const UP = new Vector3(0, 1, 0);

/** Shape of the cabin from the nose to the tail boom: [x, bottom, top, half its width]. */
const HULL: [number, number, number, number][] = [
  [2.16, 0.98, 1.02, 0.02],
  [2.09, 0.8, 1.2, 0.2],
  [1.92, 0.64, 1.4, 0.37],
  [1.62, 0.53, 1.62, 0.51],
  [1.2, 0.47, 1.83, 0.6],
  [0.7, 0.44, 1.96, 0.64],
  [0.15, 0.44, 2.0, 0.64],
  [-0.4, 0.46, 1.98, 0.6],
  [-0.9, 0.62, 1.92, 0.5],
  [-1.3, 0.98, 1.86, 0.35],
  [-1.7, 1.33, 1.84, 0.22],
];

/** A light helicopter, about 12 metres long. The nose points to +x (left), the tail rotor sits on the near side. Metres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut, chrome } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#2E8C86', 0.36, 0, { clearcoat: 0.7, clearcoatRoughness: 0.2, side: DoubleSide });
  const cream = palette.shell('#F1ECDD', 0.4, 0, { clearcoat: 0.6, side: DoubleSide });
  const solidCream = palette.solid('#F1ECDD', 0.42, 0, { clearcoat: 0.5 });
  const solidPaint = palette.solid('#2E8C86', 0.38, 0, { clearcoat: 0.6 });
  const lining = palette.shell('#C6CBC6', 0.8, 0, { side: DoubleSide });
  const pane = palette.solid('#CFE8EE', 0.05, 0, { transparent: true, opacity: 0.26, depthWrite: false, clearcoat: 1, side: DoubleSide });
  pane.userData.shell = true;
  const dark = palette.solid('#30383B', 0.5, 0.1, { side: DoubleSide });
  const yellow = palette.solid('#F3BE2E', 0.45, 0, { clearcoat: 0.4 });
  const brass = palette.solid('#DDB053', 0.34, 0.55);
  const alloy = palette.shell('#AEB6B8', 0.45, 0.6, { side: DoubleSide });
  const cast = palette.solid('#8C979A', 0.5, 0.5);
  const leather = palette.solid('#6B4A35', 0.7);
  const cloth = palette.solid('#3C5F86', 0.75);
  const skin = palette.solid('#D9B48F', 0.6);
  const white = palette.solid('#F4F4F0', 0.5, 0, { clearcoat: 0.3 });
  const copper = palette.solid('#C9703A', 0.36, 0.55);

  const ship = new Group();
  root.add(ship);
  const piece = (name: string | null, apart: P3): Group => kit.piece(name, apart, ship);

  // --- cabin: a skin over rings -------------------------------------------------------------------------------------------------------------------------------
  const hull = [0, 1].map((k) => new CatmullRomCurve3(HULL.map((h) => (k ? new Vector3(h[3], 0, 0) : new Vector3(h[0], h[1], h[2]))), false, 'catmullrom', 0.5));
  const last = HULL.length - 1;
  const hullAt = (u: number): [number, number, number, number] => {
    const a = hull[0].getPoint(clamp(u / last));
    return [a.x, a.y, a.z, hull[1].getPoint(clamp(u / last)).x];
  };
  /** A point of the skin: `u` counts the rings, `a` runs from the keel (-1) to the roof (1), `side` is -1 near. */
  const skinAt = (u: number, a: number, side: number, off = 0): P3 => {
    const [x, low, high, half] = hullAt(u);
    const [c, s] = [Math.cos((a * Math.PI) / 2), Math.sin((a * Math.PI) / 2)];
    const r = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.82;
    return [x, (low + high) / 2 + ((high - low) / 2 - off) * r(s), side * Math.max(0, half - off) * r(c)];
  };
  const cabin = piece('rumpf', [0, 0.55, 1.6]);
  const cabinNear = piece('rumpf', [2.7, 0.2, -3.0]);
  const patch = (u0: number, u1: number, a0: (u: number) => number, a1: (u: number) => number, material: MeshPhysicalMaterial, side: number, group: Group, off = 0): void => {
    const [n, m] = [Math.ceil((u1 - u0) * 5), 12];
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const u = mix(u0, u1, i / n);
      return Array.from({ length: m + 1 }, (_, j) => skinAt(u, mix(a0(u), a1(u), j / m), side, off));
    });
    kit.loft(rows, material, group, side > 0);
  };
  const edge = (points: P3[], r: number, material: MeshPhysicalMaterial, group: Object3D): void => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    kit.add(new TubeGeometry(curve, points.length * 3, r, 8), material, group);
  };
  const sill = (u: number): number => mix(-0.62, -0.02, smooth(0.6, 3.4, u));
  const roof = (): number => 0.68;
  const [bottom, top] = [(): number => -1, (): number => 1];
  const [POST, BACK] = [4.05, 5.75];
  const skins: Group[] = [];
  const band = (u: number): number => Math.min(sill(u), -0.42);
  for (const [side, group] of [[1, cabin], [-1, cabinNear]] as const) {
    const skinOf = new Group();
    group.add(skinOf);
    skins.push(skinOf);
    // Outside the paint, inside a lining. Only the lining throws a shadow: a skin that shades itself gets ripples.
    for (const [parent, off, colours] of [[skinOf, 0, [cream, paint]], [group, 0.055, [lining, lining]]] as const) {
      for (const [from, to] of [[0, BACK], [BACK, last]]) {
        patch(from, to, bottom, band, colours[0], side, parent, off);
        patch(from, to, band, sill, colours[1], side, parent, off);
      }
      patch(POST, BACK, roof, top, colours[1], side, parent, off);
      patch(BACK, last, roof, top, colours[1], side, parent, off);
      patch(BACK, last, sill, roof, colours[1], side, parent, off);
    }
    patch(0, POST, sill, top, pane, side, skinOf);
    patch(POST, BACK, sill, roof, pane, side, skinOf);
    const run = (u0: number, u1: number, a: (u: number) => number): P3[] => Array.from({ length: 15 }, (_, i) => skinAt(mix(u0, u1, i / 14), a(mix(u0, u1, i / 14)), side));
    const post = (u: number, a0: number, a1: number): P3[] => Array.from({ length: 11 }, (_, i) => skinAt(u, mix(a0, a1, i / 10), side));
    edge(run(0, BACK, sill), 0.022, solidPaint, group);
    edge(run(POST, BACK, roof), 0.022, solidPaint, group);
    edge(post(POST, sill(POST), 1), 0.026, solidPaint, group);
    edge(post(BACK, sill(BACK), roof()), 0.022, solidPaint, group);
    // The door: a thin line in the skin, and its handle.
    edge([...post(POST, -0.62, sill(POST)), ...run(POST, BACK, () => -0.62).slice(1), ...post(BACK, -0.62, sill(BACK)).slice(1)], 0.007, dark, group);
    const [hx, hy, hz] = skinAt(5.4, -0.2, side);
    kit.box([0.16, 0.035, 0.03], chrome, group, [hx, hy, hz + side * 0.015], 0.012);
  }
  // Cut face: the outline as a thin red frame.
  const outline = (off: number, to: number): P2[] => {
    const us = Array.from({ length: 61 }, (_, i) => (i / 60) * to);
    return [...us.map((u) => skinAt(u, 1, 1, off)), ...us.map((u) => skinAt(u, -1, 1, off)).reverse()].map(([x, y]): P2 => [x, y]);
  };
  const inner = outline(0.05, last).filter(([x]) => x < 2.11);
  kit.face(shape(outline(0, last), inner), cut, cabin);
  // Floor, wall behind the seats, desk.
  const half = (x: number): number => {
    const u = Array.from({ length: 101 }, (_, i) => (i / 100) * last).reduce((a, b) => (Math.abs(hullAt(b)[0] - x) < Math.abs(hullAt(a)[0] - x) ? b : a));
    return hullAt(u)[3];
  };
  kit.box([1.35, 0.035, 0.44], cast, cabin, [1.08, 0.585, 0.23], 0.01);
  const wall = shape([[0.405, 0.56], [0.435, 0.56], [0.435, 1.94, 0.02], [0.405, 1.94, 0.02]]);
  kit.plate(wall, half(0.42) - 0.06, dark, cabin, (half(0.42) - 0.06) / 2 + 0.005, 0.004);
  kit.box([0.16, 0.5, 0.2], black, cabin, [1.66, 0.84, 0.11], 0.04);
  kit.box([0.12, 0.26, 0.36], black, cabin, [1.62, 1.12, 0.19], 0.05);
  for (const [y, z, r] of [[1.17, 0.1, 0.045], [1.17, 0.21, 0.045], [1.17, 0.31, 0.035], [1.06, 0.1, 0.035], [1.06, 0.2, 0.045], [1.06, 0.3, 0.035]] as const) {
    kit.bar('x', r, 0.02, white, cabin, [1.556, y, z], 20);
    kit.box([0.006, r * 1.3, 0.008], black, cabin, [1.544, y + r * 0.2, z], 0, [0.6 + z * 9, 0, 0]);
  }
  const seat = (z: number, group: Group): void => {
    kit.box([0.5, 0.24, 0.42], dark, group, [0.76, 0.71, z], 0.04);
    kit.box([0.5, 0.09, 0.42], leather, group, [0.78, 0.86, z], 0.04);
    kit.box([0.1, 0.62, 0.42], leather, group, [0.52, 1.15, z], 0.05, [0, 0, 0.14]);
    kit.box([0.08, 0.16, 0.24], leather, group, [0.46, 1.52, z], 0.04, [0, 0, 0.1]);
  };
  seat(0.31, cabin);
  seat(-0.31, cabinNear);

  // --- pilot ---------------------------------------------------------------------------------------------------------------------------------------------------
  const pilot = piece('pilot', [0.9, 0.55, 0.7]);
  const PZ = 0.31;
  kit.turned('y', [[0.9, 0], [0.9, 0.13], [1.12, 0.145], [1.3, 0.165], [1.4, 0.12], [1.44, 0.05], [1.5, 0.045]], cloth, pilot, [0.7, 0, PZ], 22);
  kit.ball(0.115, skin, pilot, [0.72, 1.59, PZ]);
  kit.ball(0.122, solidCream, pilot, [0.705, 1.615, PZ], [1, 0.95, 1]);
  kit.ball(0.02, skin, pilot, [0.835, 1.58, PZ]);
  for (const s of [-1, 1]) {
    kit.bar('z', 0.048, 0.04, black, pilot, [0.71, 1.59, PZ + s * 0.115], 18);
    kit.rod([0.74, 0.97, PZ + s * 0.09], [1.16, 1.0, PZ + s * 0.1], 0.07, cloth, pilot, 12);
    kit.rod([1.16, 1.0, PZ + s * 0.1], [1.36, 0.68, PZ + s * 0.08], 0.05, cloth, pilot, 12);
    kit.box([0.24, 0.075, 0.09], black, pilot, [1.43, 0.645, PZ + s * 0.08], 0.03, [0, 0, 0.2]);
    kit.ball(0.07, cloth, pilot, [1.16, 1.0, PZ + s * 0.1]);
  }
  edge([[0.78, 1.52, PZ - 0.13], [0.86, 1.5, PZ - 0.09], [0.87, 1.525, PZ - 0.02]], 0.007, black, pilot);
  const [LEFT, RIGHT]: P3[] = [[0.76, 1.08, 0.06], [0.98, 1.1, 0.5]];
  kit.rod([0.7, 1.32, PZ - 0.16], LEFT, 0.043, cloth, pilot, 12);
  kit.rod([0.7, 1.32, PZ + 0.16], RIGHT, 0.043, cloth, pilot, 12);
  for (const p of [LEFT, RIGHT]) kit.ball(0.045, cloth, pilot, p);
  const stick = (r: number, material: MeshPhysicalMaterial, parent: Object3D): Mesh => {
    const mesh = kit.add(new CylinderGeometry(r, r, 1, 14), material, parent);
    mesh.userData.moves = true;
    return mesh;
  };
  const hands = [stick(0.036, skin, pilot), stick(0.036, skin, pilot)];

  // --- levers and rods ------------------------------------------------------------------------------------------------------------------------------------------
  const lever = piece('hebel', [2.0, 1.15, -0.4]);
  kit.bar('z', 0.032, 0.07, steel, lever, [0, 0, 0], 20);
  kit.rod([0, 0, 0], [GRIP - 0.14, 0.07, 0], 0.016, steel, lever);
  kit.rod([GRIP - 0.15, 0.067, 0], [GRIP, 0.1, 0], 0.028, yellow, lever, 18);
  kit.rod([0, 0, 0], [0, -CRANK, 0], 0.016, steelDark, lever);
  const cyclic = piece('knueppel', [2.0, 1.1, -0.3]);
  kit.ball(0.04, steelDark, cyclic);
  edge([[0, 0, 0], [0.03, 0.2, 0], [-0.05, 0.38, 0], [-0.1, 0.5, 0]], 0.015, steel, cyclic);
  kit.rod([-0.085, 0.45, 0], [-0.13, 0.58, 0], 0.026, black, cyclic, 16);
  const mounts = piece('stangen', [0.4, 0.2, -1.5]);
  kit.box([0.1, 0.14, 0.08], steelDark, mounts, [OUT - CRANK, 0.6, 0.06], 0.01);
  kit.rod([-0.18 - CRANK, 1.27, -0.36], [-0.18 - CRANK, 1.27, 0.36], 0.018, steelDark, mounts);
  const cranks = RODS.map((angle, i) => {
    const g = piece('stangen', [0.4, 0.2, -1.5]);
    kit.bar('z', 0.03, 0.05, steel, g, [0, 0, 0], 18);
    kit.rod([0, 0, 0], [CRANK, 0, 0], 0.014, steel, g);
    if (!i) kit.rod([0, 0, 0], [0, -CRANK, 0], 0.014, steel, g);
    const x = OUT * Math.cos(angle);
    return { g, angle, at: [x - CRANK, i ? 1.27 : 0.7, -OUT * Math.sin(angle)] as P3 };
  });
  const pushers = RODS.map(() => piece('stangen', [0.4, 0.2, -1.5]));
  RODS.forEach((_, i) => {
    const long = PLATE - (i ? 1.27 : 0.7);
    kit.bar('y', 0.014, long, copper, pushers[i], [0, long / 2, 0], 12);
    for (const y of [0, long]) kit.ball(0.026, steel, pushers[i], [0, y, 0]);
  });
  const floorRod = stick(0.012, copper, mounts);

  // --- skids -----------------------------------------------------------------------------------------------------------------------------------------------------
  const skids = piece('kufen', [0, 0, 0]);
  for (const s of [-1, 1]) {
    edge([[-1.35, 0.05, s * 0.95], [-1.2, 0.045, s * 0.95], [0, 0.045, s * 0.95], [1.2, 0.045, s * 0.95], [1.55, 0.06, s * 0.95], [1.82, 0.2, s * 0.95]], 0.042, steelDark, skids);
    kit.box([1.1, 0.02, 0.09], black, skids, [0.3, 0.09, s * 0.95], 0.008);
  }
  for (const x of [0.85, -0.6]) edge([[x, 0.07, -0.95], [x, 0.2, -0.85], [x, 0.42, -0.45], [x, 0.44, 0], [x, 0.42, 0.45], [x, 0.2, 0.85], [x, 0.07, 0.95]], 0.034, steelDark, skids);

  // --- engine: six cylinders lying flat, belts up to the shaft ----------------------------------------------------------------------------------------------------
  const engine = piece('motor', [-0.5, -0.25, -2.2]);
  const EY = 0.84;
  const PULLEY = -1.02;
  kit.box([0.86, 0.26, 0.24], cast, engine, [-0.42, EY, 0], 0.04);
  kit.box([0.7, 0.1, 0.2], steelDark, engine, [-0.42, EY - 0.17, 0], 0.03);
  for (const x of [-0.7, -0.43, -0.16])
    for (const s of [-1, 1]) {
      kit.bar('z', 0.075, 0.27, steelDark, engine, [x, EY, s * 0.25], 22);
      for (let i = 0; i < 6; i++) kit.bar('z', 0.108, 0.012, cast, engine, [x, EY, s * (0.15 + i * 0.03)], 26);
      kit.box([0.19, 0.17, 0.09], cast, engine, [x, EY, s * 0.375], 0.025);
      kit.rod([x, EY - 0.06, s * 0.38], [x - 0.04, EY - 0.2, s * 0.34], 0.022, copper, engine, 12);
    }
  for (const s of [-1, 1]) edge([[-0.12, EY - 0.21, s * 0.33], [-0.5, EY - 0.22, s * 0.33], [-0.8, EY - 0.2, s * 0.27], [-0.95, EY - 0.26, s * 0.14]], 0.028, copper, engine);
  const [LOW, HIGH] = [0.14, 0.18];
  const belt = piece('riemen', [-1.0, 0.1, -2.2]);
  for (const x of [-0.045, 0, 0.045]) {
    const [turn, d] = [Math.asin((HIGH - LOW) / (SHAFT - EY)), 0.012];
    const loop = (off: number): Corner[] => {
      const arc = (y: number, r: number, from: number, to: number): Corner[] => Array.from({ length: 13 }, (_, i): Corner => [Math.cos(mix(from, to, i / 12)) * (r + off), y + Math.sin(mix(from, to, i / 12)) * (r + off)]);
      return [...arc(SHAFT, HIGH, -turn, Math.PI + turn), ...arc(EY, LOW, Math.PI + turn, 2 * Math.PI - turn)];
    };
    const mesh = kit.plate(shape(loop(d), loop(0)), 0.032, black, belt, 0, 0.002);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.x = x;
  }
  const pulley = (r: number, group: Group): void => {
    kit.turned('x', [[-0.08, 0.03], [-0.08, r + 0.012], [-0.068, r + 0.012], [-0.066, r], [-0.024, r], [-0.022, r + 0.006], [-0.021, r], [0.021, r], [0.022, r + 0.006], [0.024, r], [0.066, r], [0.068, r + 0.012], [0.08, r + 0.012], [0.08, r - 0.03], [0.05, r - 0.035], [0.05, 0.03]], steel, group, [0, 0, 0], 40);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * Math.PI;
      kit.bar('x', r * 0.2, 0.006, black, group, [0.054, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52], 18);
      kit.bar('x', r * 0.2, 0.006, black, group, [-0.081, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52], 18);
    }
  };
  const lowPulley = piece('motor', [-0.5, -0.25, -2.2]);
  pulley(LOW, lowPulley);
  kit.bar('x', 0.03, 0.22, steelDark, lowPulley, [0.1, 0, 0], 16);
  const tank = piece('tank', [-0.6, 0.9, 1.6]);
  kit.box([0.6, 0.34, 0.2], solidCream, tank, [-0.5, 1.5, 0.4], 0.07);
  kit.bar('y', 0.04, 0.05, black, tank, [-0.62, 1.69, 0.4], 18);

  // --- gears: cones that roll on each other -----------------------------------------------------------------------------------------------------------------------
  /** Bevel wheel. Its axis is y, the point of its cone the origin, the wheel sits at +y. `other` is the number of teeth of the wheel that runs on it. */
  const bevel = (teeth: number, other: number, r: number, inside: number, material: MeshPhysicalMaterial, parent: Object3D, thick = 0.03): void => {
    const cone = Math.atan2(teeth, other);
    const far = r / Math.sin(cone);
    const tall = (r / teeth) * 0.95;
    const row = (k: number, lift: number): P3[] =>
      Array.from({ length: teeth * 6 + 1 }, (_, i): P3 => {
        const a = (i / (teeth * 6)) * 2 * Math.PI;
        const t = rim(teeth, 0, tall, a) * k;
        const q = far * k * Math.sin(cone) + t * Math.cos(cone);
        return [q * Math.cos(a), far * k * Math.cos(cone) - t * Math.sin(cone) + lift, -q * Math.sin(a)];
      });
    const middle = (y: number): P3[] => row(1, 0).map(([x, , z]) => [(x / r) * inside, y, (z / r) * inside]);
    const [y0, y1] = [far * 0.72 * Math.cos(cone), far * Math.cos(cone)];
    kit.loft([row(1, 0), row(0.72, 0)], material, parent, true);
    kit.loft([row(0.72, 0), middle(y0)], material, parent, true);
    kit.loft([row(1, thick), row(1, 0)], material, parent, true);
    kit.loft([middle(y1 + thick), row(1, thick)], material, parent, true);
  };
  const mast = piece('getriebe', [0, 0.85, -1.1]);
  bevel(TEETH.crown, TEETH.pinion, CROWN, 0.045, steel, mast);
  kit.bar('y', 0.07, 0.07, steelDark, mast, [0, 0.1, 0], 28);
  for (let i = 0; i < 6; i++) kit.bar('y', 0.016, 0.02, steelDark, mast, [Math.cos((i * Math.PI) / 3) * 0.13, 0.085, Math.sin((i * Math.PI) / 3) * 0.13], 10);
  kit.bar('y', 0.04, HUB - SHAFT + 0.05, chrome, mast, [0, (HUB - SHAFT + 0.05) / 2, 0], 24);
  // The carrier that takes the turning ring along.
  kit.bar('y', 0.062, 0.07, steelDark, mast, [0, 2.86 - SHAFT, 0], 24);

  const shaft = piece('welle', [0, 0.85, -1.1]);
  const cone = new Group();
  cone.rotation.z = Math.PI / 2;
  shaft.add(cone);
  bevel(TEETH.pinion, TEETH.crown, (CROWN * TEETH.pinion) / TEETH.crown, 0.012, brass, cone, 0.04);
  kit.bar('x', 0.028, -TAIL_X - 0.3, steel, shaft, [(TAIL_X - 0.24) / 2 + 0.03, 0, 0], 18);
  for (const x of [-0.48, -1.35, -2.5, -3.65, -4.8]) {
    kit.bar('x', 0.062, 0.035, steelDark, shaft, [x, 0, 0], 24);
    for (let i = 0; i < 4; i++) kit.bar('x', 0.013, 0.075, brass, shaft, [x, Math.cos((i * Math.PI) / 2) * 0.044, Math.sin((i * Math.PI) / 2) * 0.044], 8);
  }
  // A painted stripe, so that one can see it turn.
  for (let i = 0; i < 24; i++) {
    const a = i * 0.55;
    kit.box([0.12, 0.006, 0.02], white, shaft, [-1.6 - i * 0.145, Math.cos(a) * 0.028, Math.sin(a) * 0.028], 0, [a, 0, 0]);
  }
  const upPulley = new Group();
  upPulley.position.x = PULLEY;
  shaft.add(upPulley);
  pulley(HIGH, upPulley);
  const tailCone = new Group();
  tailCone.position.x = TAIL_X;
  tailCone.rotation.z = -Math.PI / 2;
  shaft.add(tailCone);
  bevel(TEETH.tailBig, TEETH.tailSmall, TAIL_GEAR, 0.02, steel, tailCone, 0.02);

  // Housing round the big gear, and the tube round the mast on which the plate slides.
  const [box, boxNear] = [piece('getriebe', [0, 0.85, 0.5]), piece('getriebe', [0, 0.85, -2.2])];
  const shell: P2[] = [[-0.14, 0.0], [-0.14, 0.09], [-0.09, 0.2], [-0.05, 0.3], [0.1, 0.3], [0.16, 0.26], [0.24, 0.11], [0.3, 0.085], [0.3, 0.05], [0.22, 0.05], [0.14, 0.23], [0.085, 0.272], [-0.04, 0.272], [-0.075, 0.18], [-0.115, 0.08], [-0.115, 0]];
  kit.halves(shell, alloy, box, boxNear, cut, 40, 'y');
  kit.halves([[0.28, 0.05], [0.28, 0.066], [1.0, 0.066], [1.0, 0.05]], steel, box, boxNear, null, 28, 'y');
  for (const [s, group] of [[1, box], [-1, boxNear]] as const)
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) / 5) * Math.PI;
      kit.bar('y', 0.018, 0.2, steelDark, group, [Math.cos(a) * 0.3, 0.025, s * Math.sin(a) * 0.3], 10);
    }
  // The mast's fairing on the roof.
  const collar = piece('rumpf', [0, 0.55, 1.6]);
  const collarNear = piece('rumpf', [2.7, 0.2, -3.0]);
  kit.halves([[1.97, 0.26], [1.97, 0.3], [2.03, 0.22], [2.12, 0.16], [2.12, 0.14], [2.02, 0.2]], paint, collar, collarNear, cut, 36, 'y');

  // Rubber boots where the three rods come through the roof.
  RODS.forEach((angle, i) => {
    const [x, z] = [OUT * Math.cos(angle), -OUT * Math.sin(angle)];
    kit.ball(0.045, black, z < -0.01 ? collarNear : collar, [x, i ? 1.945 : 1.985, z], [1, 0.8, 1]);
  });

  // --- swash plate ---------------------------------------------------------------------------------------------------------------------------------------------------
  const lower = piece('taumelscheibe', [0, 1.35, 0]);
  kit.turned('y', [[-0.03, 0.1], [-0.03, 0.25], [-0.02, 0.265], [0.0, 0.265], [0.012, 0.25], [0.012, 0.1], [-0.03, 0.1]], steelDark, lower, [0, 0, 0], 44);
  kit.turned('y', [[-0.065, 0.068], [-0.05, 0.095], [0, 0.108], [0.05, 0.095], [0.065, 0.068]], brass, lower, [0, 0, 0], 32);
  for (const a of RODS) {
    kit.rod([Math.cos(a) * 0.24, -0.008, -Math.sin(a) * 0.24], [Math.cos(a) * OUT, 0, -Math.sin(a) * OUT], 0.022, steelDark, lower, 12);
    kit.ball(0.03, steel, lower, [Math.cos(a) * OUT, 0, -Math.sin(a) * OUT]);
  }
  const upper = piece('taumelscheibe', [0, 1.6, 0]);
  kit.turned('y', [[0.02, 0.112], [0.02, 0.235], [0.03, 0.25], [0.05, 0.25], [0.062, 0.235], [0.062, 0.112], [0.02, 0.112]], yellow, upper, [0, 0, 0], 44);
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * 2 * Math.PI + HORN.ahead;
    kit.rod([Math.cos(a) * 0.22, RING, -Math.sin(a) * 0.22], [Math.cos(a) * HORN.out, RING, -Math.sin(a) * HORN.out], 0.022, yellow, upper, 12);
    kit.ball(0.03, steel, upper, [Math.cos(a) * HORN.out, RING, -Math.sin(a) * HORN.out]);
  }
  /** Two hinged arms between carrier and ring, on the side away from the rods. */
  const [elbowA, elbowB] = [stick(0.013, steelDark, ship), stick(0.013, steelDark, ship)];
  for (const m of [elbowA, elbowB]) m.userData.part = 'taumelscheibe';

  // --- rotor ----------------------------------------------------------------------------------------------------------------------------------------------------------
  const head = piece('nabe', [0, 2.0, 0]);
  kit.bar('y', 0.085, 0.13, steelDark, head, [0, 0, 0], 32);
  kit.turned('y', [[0.065, 0.085], [0.1, 0.07], [0.13, 0.03], [0.135, 0]], yellow, head, [0, 0, 0], 28);
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * 2 * Math.PI;
    const arm = new Group();
    arm.rotation.y = a;
    head.add(arm);
    for (const s of [-1, 1]) kit.box([HINGE + 0.03, 0.026, 0.12], steel, arm, [(HINGE + 0.03) / 2, s * 0.045, 0], 0.012);
    kit.bar('z', 0.02, 0.15, chrome, arm, [HINGE, 0, 0], 16);
  }
  const NACA = [0, 0.02, 0.07, 0.16, 0.3, 0.5, 0.72, 1];
  const thick = (c: number): number => 0.6 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
  /** A wing along +x with its nose at -z. */
  const wing = (from: number, to: number, chord: number, fat: number, material: MeshPhysicalMaterial, parent: Object3D): void => {
    const row = (x: number, s: number, small = 1): P3[] => NACA.map((c): P3 => [x, s * thick(c) * chord * fat * small, (c - 0.25) * chord * small]);
    for (const s of [1, -1]) kit.loft([row(from, s), row(to, s)], material, parent, s < 0);
    for (const [x, turn] of [[to, false], [from, true]] as const) kit.loft([row(x, -1), row(x, 1)], material, parent, turn);
  };
  const blades = Array.from({ length: BLADES }, () => {
    const g = piece('rotorblatt', [0, 2.0, 0]);
    kit.bar('x', 0.045, 0.2, steelDark, g, [0.12, 0, 0], 20);
    kit.box([0.08, 0.06, 0.07], steelDark, g, [0.03, 0, 0], 0.02);
    kit.box([0.26, 0.05, 0.15], steel, g, [0.32, 0, 0.02], 0.015);
    for (const z of [-0.03, 0.06]) kit.bar('y', 0.018, 0.075, brass, g, [0.36, 0, z], 12);
    // The horn: it stands out to the front, and a rod pushes it up or down.
    kit.rod([0.1, 0, -0.03], [0.05, 0, -0.17], 0.02, yellow, g, 12);
    kit.rod([0.05, 0, -0.17], [0, 0, -HORN.arm], 0.02, yellow, g, 12);
    kit.ball(0.028, steel, g, [0, 0, -HORN.arm]);
    const end = RADIUS - HINGE;
    wing(0.4, end - 0.42, CHORD, 1, dark, g);
    wing(end - 0.42, end - 0.14, CHORD, 1, yellow, g);
    wing(end - 0.14, end, CHORD, 1, dark, g);
    return g;
  });
  const LINK = HUB - PLATE - RING;
  const links = blades.map(() => {
    const g = piece('stangen', [0, 1.8, 0]);
    kit.bar('y', 0.013, LINK, copper, g, [0, LINK / 2, 0], 12);
    for (const y of [0.05, LINK - 0.05]) kit.bar('y', 0.02, 0.06, steel, g, [0, y, 0], 6);
    return g;
  });

  // --- tail --------------------------------------------------------------------------------------------------------------------------------------------------------------
  const boom = piece('ausleger', [-0.5, 0.85, 1.2]);
  const boomNear = piece('ausleger', [-0.5, 0.85, -2.6]);
  const tube: P2[] = [[-1.55, 0.19], [-1.55, 0.215], [-2.2, 0.175], [-5.78, 0.088], [-5.78, 0.068], [-2.2, 0.152]];
  kit.halves(tube, cream, boom, boomNear, cut, 36);
  for (const [s, group] of [[1, boom], [-1, boomNear]] as const) {
    kit.turned('x', [[-5.3, 0.103], [-5.05, 0.109]], paint, group, [0, 0, 0], 30, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    kit.turned('x', [[-2.6, 0.17], [-2.3, 0.177]], paint, group, [0, 0, 0], 30, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    // The small wing that keeps the nose level.
    const flat = new Group();
    flat.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    flat.position.set(-4.55, 0, 0);
    group.add(flat);
    wing(0.1, 0.72, s > 0 ? 0.34 : 0.34, 1, solidPaint, flat);
  }
  for (const x of [-1.35, -2.5, -3.65, -4.8]) kit.turned('x', [[x - 0.09, 0.034], [x - 0.09, 0.05], [x - 0.055, 0.05], [x - 0.055, 0.034], [x - 0.09, 0.034]], brass, boom, [0, 0, 0], 22);
  const fin = shape([[-5.5, 1.74 - SHAFT, 0.02], [-5.86, 2.62 - SHAFT, 0.08], [-6.2, 2.62 - SHAFT, 0.05], [-6.02, 1.74 - SHAFT, 0.05], [-6.0, 1.6 - SHAFT, 0.05], [-6.12, 0.98 - SHAFT, 0.05], [-5.9, 0.98 - SHAFT, 0.08], [-5.5, 1.58 - SHAFT, 0.02]]);
  kit.plate(fin, 0.045, solidPaint, boom, 0.115, 0.016);
  kit.plate(shape([[-5.74, 2.3 - SHAFT, 0.01], [-5.83, 2.52 - SHAFT, 0.01], [-6.155, 2.52 - SHAFT, 0.01], [-6.13, 2.3 - SHAFT, 0.01]]), 0.049, solidCream, boom, 0.115, 0.004);
  edge([[-5.9, 1.05 - SHAFT, 0.115], [-6.05, 0.9 - SHAFT, 0.115], [-6.35, 0.86 - SHAFT, 0.115]], 0.016, steelDark, boom);
  const [knee, kneeNear] = [piece('getriebe', [-1.2, 0.85, 0.4]), piece('getriebe', [-1.2, 0.85, -3.4])];
  kit.halves([[-0.1, 0], [-0.1, 0.07], [-0.07, 0.1], [0.08, 0.1], [0.13, 0.085], [0.13, 0.068], [0.075, 0.08], [-0.06, 0.08], [-0.082, 0.06], [-0.082, 0]], alloy, knee, kneeNear, cut, 30);

  const small = piece('heckrotor', [-1.2, 0.85, -1.6]);
  const smallCone = new Group();
  smallCone.rotation.x = -Math.PI / 2;
  small.add(smallCone);
  bevel(TEETH.tailSmall, TEETH.tailBig, (TAIL_GEAR * TEETH.tailSmall) / TEETH.tailBig, 0.014, brass, smallCone, 0.02);
  kit.bar('z', 0.02, -TAIL_Z, steel, small, [0, 0, TAIL_Z / 2 - 0.03], 18);
  kit.bar('z', 0.045, 0.09, steelDark, small, [0, 0, TAIL_Z], 24);
  kit.ball(0.035, yellow, small, [0, 0, TAIL_Z - 0.05], [1, 1, 0.7]);
  const paddles = Array.from({ length: TAIL.blades }, (_, i) => {
    const turn = new Group();
    turn.rotation.z = i * Math.PI;
    turn.position.z = TAIL_Z;
    small.add(turn);
    const g = new Group();
    g.userData.rigid = true;
    turn.add(g);
    kit.bar('x', 0.022, 0.14, steel, g, [0.09, 0, 0], 14);
    const flat = new Group();
    // Its nose looks where it runs: to +y.
    flat.rotation.x = Math.PI / 2;
    g.add(flat);
    wing(0.14, TAIL.radius - 0.16, TAIL.chord, 1.1, dark, flat);
    wing(TAIL.radius - 0.16, TAIL.radius - 0.06, TAIL.chord, 1.1, yellow, flat);
    wing(TAIL.radius - 0.06, TAIL.radius, TAIL.chord, 1.1, dark, flat);
    return g;
  });

  for (const g of [cabinNear, collarNear]) kit.lid(g, [0, 0, -1.4]);
  for (const g of [boxNear, boomNear, kneeNear]) kit.lid(g, [0, 0, -0.8]);
  kit.bake();
  for (const g of skins) g.traverse((o) => (o.castShadow = false));

  // --- air ----------------------------------------------------------------------------------------------------------------------------------------------------------------
  const COUNT = 170;
  const wash = kit.piece(null);
  const streaks = new InstancedMesh(new SphereGeometry(1, 6, 5), palette.solid('#8CCBE6', 0.5, 0, { emissive: '#7CC4E4', emissiveIntensity: 0.22, transparent: true, opacity: 0.85 }), COUNT);
  streaks.userData.moves = true;
  streaks.castShadow = false;
  streaks.receiveShadow = false;
  streaks.raycast = () => {};
  streaks.frustumCulled = false;
  wash.add(streaks);

  // --- state --------------------------------------------------------------------------------------------------------------------------------------------------------------
  let heli = new Heli();
  let mine = heli;
  const air = new Air(COUNT);
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let drawn = '';
  const [q, q2, m, p, v, w, size] = [new Quaternion(), new Quaternion(), new Matrix4(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const [ex, ez] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)];
  const [level, tilted, dir] = [new Quaternion(), new Quaternion(), new Vector3()];

  const stretch = (mesh: Mesh, a: Vector3, b: Vector3): void => {
    dir.subVectors(b, a);
    const l = dir.length();
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(l || 1));
    mesh.scale.set(1, Math.max(0.001, l), 1);
  };
  /** A point of the turning ring, or of the still one, in the ship. */
  const onPlate = (angle: number, r: number, y: number, target: Vector3): Vector3 => target.set(Math.cos(angle) * r, y, -Math.sin(angle) * r).applyQuaternion(tilted).setY(target.y + PLATE + heli.plate.up);

  function arrange(): void {
    const { turn, cabin: hang, lean, plate, lift } = heli;
    const { apart } = phases;
    // The cabin hangs from the rotor.
    ship.quaternion.setFromAxisAngle(UP, heli.yaw).multiply(q.setFromAxisAngle(ez, -hang[0])).multiply(q.setFromAxisAngle(ex, hang[1]));
    ship.position.set(0, -PIVOT, 0).applyQuaternion(ship.quaternion).add(v.set(heli.x, heli.y + PIVOT, heli.z));

    for (const g of [cabin, cabinNear, pilot, mounts, skids, engine, belt, tank, collar, collarNear]) kit.put(g, 0, 0);
    kit.put(belt, PULLEY, 0);
    for (const g of [boom, boomNear]) kit.put(g, 0, SHAFT);
    for (const g of [knee, kneeNear]) kit.put(g, TAIL_X, SHAFT);
    for (const g of [box, boxNear]) kit.put(g, 0, SHAFT);

    kit.put(mast, 0, SHAFT);
    mast.rotation.y = turn;
    const drive = (TEETH.crown / TEETH.pinion) * turn;
    kit.put(shaft, 0, SHAFT);
    shaft.rotation.x = drive;
    kit.put(lowPulley, PULLEY, EY);
    lowPulley.rotation.x = (drive * HIGH) / LOW;

    const lifted = Math.asin(clamp(plate.up / CRANK, -1, 1));
    kit.put(lever, LEVER[0], LEVER[1], LEVER[2], lifted);
    kit.put(cyclic, STICK[0], STICK[1], STICK[2], -lean[0] * 1.6);
    cyclic.rotation.x = lean[1] * 1.6;

    // The plate: its highest side points to `at`.
    const steep = Math.atan(plate.tilt / HORN.out);
    tilted.setFromAxisAngle(v.set(Math.sin(plate.at), 0, Math.cos(plate.at)), steep);
    kit.put(lower, 0, PLATE + plate.up);
    lower.quaternion.copy(tilted);
    kit.put(upper, 0, PLATE + plate.up);
    upper.quaternion.copy(tilted).multiply(q.setFromAxisAngle(UP, turn));
    cranks.forEach(({ g, angle, at }, i) => {
      onPlate(angle, OUT, 0, p);
      const by = Math.asin(clamp((p.y - PLATE) / CRANK, -1, 1));
      kit.put(g, at[0], at[1], at[2], by);
      kit.put(pushers[i], at[0] + CRANK * Math.cos(by), at[1] + CRANK * Math.sin(by), at[2]);
      v.set(at[0] + CRANK * Math.cos(by), at[1] + CRANK * Math.sin(by), at[2]);
      pushers[i].quaternion.setFromUnitVectors(UP, dir.subVectors(p, v).normalize());
      if (i) return;
      stretch(floorRod, w.set(at[0] + CRANK * Math.sin(by), at[1] - CRANK * Math.cos(by), at[2]), v.set(LEVER[0] + CRANK * Math.sin(lifted), LEVER[1] - CRANK * Math.cos(lifted), LEVER[2]));
    });
    kit.put(head, 0, HUB);
    head.rotation.y = turn;
    blades.forEach((g, i) => {
      const a = turn + (i / BLADES) * 2 * Math.PI;
      const pitch = bladePitch(plate, a);
      kit.put(g, Math.cos(a) * HINGE, HUB, -Math.sin(a) * HINGE);
      g.quaternion.setFromAxisAngle(UP, a).multiply(q.setFromAxisAngle(ez, flap(a, lean, lift))).multiply(q.setFromAxisAngle(ex, pitch));
      // From the ring to the horn.
      onPlate(a + HORN.ahead, HORN.out, RING, p);
      v.set(0, 0, -HORN.arm).applyQuaternion(g.quaternion).add(w.set(Math.cos(a) * HINGE, HUB, -Math.sin(a) * HINGE));
      kit.put(links[i], p.x, p.y, p.z);
      links[i].quaternion.setFromUnitVectors(UP, dir.subVectors(v, p).normalize());
    });
    // The hinged arms that take the ring along.
    const back = turn + HORN.ahead + Math.PI / 3;
    elbowA.visible = elbowB.visible = apart < 0.02;
    const [a, b] = [new Vector3(Math.cos(back) * 0.06, 2.86, -Math.sin(back) * 0.06), onPlate(back, 0.2, RING + 0.01, new Vector3())];
    const [flatA, flatB] = [Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)];
    const [ha, hb] = [a.y - b.y, flatB - flatA];
    const d = Math.hypot(ha, hb);
    const bulge = Math.sqrt(Math.max(0, 0.27 ** 2 - (d / 2) ** 2));
    const knuckle = new Vector3(Math.cos(back) * ((flatA + flatB) / 2 + (bulge * ha) / d), (a.y + b.y) / 2 + (bulge * hb) / d, -Math.sin(back) * ((flatA + flatB) / 2 + (bulge * ha) / d));
    stretch(elbowA, a, knuckle);
    stretch(elbowB, knuckle, b);

    // Hands on the levers.
    ship.updateMatrix();
    v.set(GRIP - 0.05, 0.1, 0).applyAxisAngle(ez, lifted).add(w.set(...LEVER));
    stretch(hands[0], new Vector3(...LEFT), v);
    v.set(-0.11, 0.53, 0).applyQuaternion(q.copy(cyclic.quaternion)).add(w.set(...STICK));
    stretch(hands[1], new Vector3(...RIGHT), v);
    hands.forEach((h) => (h.visible = apart < 0.4));
    floorRod.visible = apart < 0.02;

    // The tail rotor on its shaft, or lying beside the helicopter's place.
    const spin = (TEETH.tailBig / TEETH.tailSmall) * drive + (16.5 * Math.PI) / TEETH.tailSmall;
    const off = smooth(0, 1, heli.gone);
    p.set(TAIL_X, SHAFT, 0);
    level.setFromAxisAngle(ez, spin);
    if (off > 0) {
      // Out of its housing first, then down to the ground.
      const [pull, fall] = [smooth(0, 0.35, off), smooth(0.25, 1, off)];
      p.z -= 0.55 * pull;
      w.set(-3.4, 0.36, -2.6);
      v.copy(w).sub(ship.position).applyQuaternion(q.copy(ship.quaternion).invert());
      p.lerp(v, fall);
      p.y += 0.5 * Math.sin(Math.PI * fall);
      q2.copy(q).multiply(new Quaternion().setFromAxisAngle(ex, -Math.PI / 2));
      level.slerp(q2, fall);
    }
    kit.put(small, p.x, p.y, p.z);
    small.quaternion.copy(level);
    const paddle = SHOWN * tailPitch(heli.tail);
    // The push goes to +z: there the front edge points.
    for (const g of paddles) g.rotation.x = paddle;

    kit.setPhases(phases);
    blow();
  }

  function blow(): void {
    const { speed } = heli;
    // On the ride the air comes when the drop goes over into it.
    const shown = (1 - smooth(0.02, 0.3, phases.apart)) * (riding === null ? 1 : smooth(0.5, 0.62, riding));
    const hub = heli.y + HUB;
    const fast = wind(heli.lift, heli.vy) * speed;
    streaks.visible = shown > 0.01 && fast > 0.5;
    if (!streaks.visible) return;
    air.puffs.forEach((puff, i) => {
      const at = Air.place(puff, hub);
      const ends = puff.fade * shown;
      const [c, s] = [Math.cos(puff.angle), Math.sin(puff.angle)];
      p.set(heli.x + c * at.r, at.y, heli.z + s * at.r);
      // Nothing blows through the cabin.
      v.copy(p).sub(ship.position).applyQuaternion(q.copy(ship.quaternion).invert());
      const inside = v.y > 0.35 && v.y < 2.1 && Math.abs(v.z) < 0.72 && v.x > -1.8 && v.x < 2.2;
      const flat = Math.sqrt(1 - at.down ** 2);
      dir.set(c * flat, -at.down, s * flat);
      const long = 0.03 + 0.022 * fast * (puff.y > hub ? 0.7 : 1.15);
      m.compose(p, q.setFromUnitVectors(ex, dir), size.set(long, 0.026, 0.026).multiplyScalar(inside ? 1e-4 : ends + 1e-4));
      streaks.setMatrixAt(i, m);
    });
    streaks.instanceMatrix.needsUpdate = true;
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    heli.step(dt);
    if (heli.lift > 1) air.step(dt, heli.y + HUB, wind(heli.lift, heli.vy) * heli.speed);
    const { x, y, z, yaw, speed, turn, pitch, gone, cabin: hang } = heli;
    const now = [x, y, z, yaw, speed, turn, pitch, gone, hang].join('|');
    if (now === drawn) return !heli.calm;
    drawn = now;
    arrange();
    return true;
  }
  arrange();

  // --- the ride -----------------------------------------------------------------------------------------------------------------------------------------------------------
  const along = (points: Vector3[], t: number, target: Vector3): Vector3 => {
    const lengths = points.slice(1).map((b, i) => b.distanceTo(points[i]));
    let rest = clamp(t) * lengths.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lengths.length; i++) {
      if (rest <= lengths[i] || i === lengths.length - 1) return target.lerpVectors(points[i], points[i + 1], clamp(rest / (lengths[i] || 1)));
      rest -= lengths[i];
    }
    return target.copy(points[points.length - 1]);
  };
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const near = new Vector3(0, 0, -0.035);
    const { plate, turn } = heli;
    const lifted = Math.asin(clamp(plate.up / CRANK, -1, 1));
    if (s < RIDE.plate) {
      const by = Math.asin(clamp(plateAt(plate, 0) / CRANK, -1, 1));
      const grip = new Vector3(GRIP - 0.02, 0.1, 0).applyAxisAngle(ez, lifted).add(new Vector3(...LEVER));
      const pivot = new Vector3(...LEVER);
      const arm = new Vector3(CRANK * Math.sin(lifted), -CRANK * Math.cos(lifted), 0).add(pivot);
      const at = cranks[0].at;
      const [under, corner, out] = [new Vector3(at[0] + CRANK * Math.sin(by), at[1] - CRANK * Math.cos(by), at[2]), new Vector3(...at), new Vector3(at[0] + CRANK * Math.cos(by), at[1] + CRANK * Math.sin(by), at[2])];
      along([grip, pivot, arm, under, corner, out, new Vector3(OUT, PLATE + plate.up, 0)], s / RIDE.plate, target);
      return target.add(near).setY(target.y + heli.y);
    }
    const a = turn;
    const arm = new Vector3(Math.cos(a), Math.sin(flap(a, [0, 0], heli.lift)), -Math.sin(a));
    const hinge = new Vector3(Math.cos(a) * HINGE, HUB, -Math.sin(a) * HINGE);
    if (s < RIDE.blade) {
      const link = onPlate(a + HORN.ahead, HORN.out, RING, new Vector3());
      const horn = new Vector3(0, 0, -HORN.arm).applyQuaternion(blades[0].quaternion).add(hinge);
      const edgeOn = onPlate(a + HORN.ahead, HORN.out, 0, new Vector3());
      along([new Vector3(OUT, PLATE + plate.up, 0), onPlate((a + HORN.ahead) / 2, 0.32, 0.02, new Vector3()), edgeOn, link, horn, hinge.clone().addScaledVector(arm, 0.25)], (s - RIDE.plate) / (RIDE.blade - RIDE.plate), target);
      return target.add(near).setY(target.y + heli.y);
    }
    const goal = LANE * RADIUS * 0.97;
    if (s < RIDE.tip) {
      const t = (s - RIDE.blade) / (RIDE.tip - RIDE.blade);
      target.copy(hinge).addScaledVector(arm, mix(0.25, goal - HINGE, t));
      return target.setY(target.y + heli.y + 0.035 * smooth(0, 0.2, t));
    }
    // From here on it is air: down, and away over the ground.
    const angle = rideTurn(RIDE.tip);
    const hub = HUB + rideState(s).y;
    const bow = ((BEND - 0.12 - 0.5 * LANE) * Math.PI) / 2;
    const t = (s - RIDE.tip) / (RIDE.ground - RIDE.tip);
    const first = hub + (goal - HINGE) * arm.y;
    const fall = first - BEND;
    const gone = t * (fall + bow);
    const puff = { lane: LANE, angle, y: Math.max(BEND, first - gone), out: Math.max(0, gone - fall) + 0, fade: 1 };
    if (s > RIDE.ground) puff.out = bow + (2.4 * (s - RIDE.ground)) / (1 - RIDE.ground);
    const at = Air.place(puff, hub);
    return target.set(Math.cos(angle) * at.r, at.y, -Math.sin(angle) * at.r);
  };

  return {
    root,
    home: { direction: [2.4, 2.6, -9], target: [-0.55 * SCALE, 1.75 * SCALE, 0], size: [12.2 * SCALE, 5.6 * SCALE], apartZoom: 0.12, apartShift: [0, 0.42, 0], cutZoom: -0.3, cutShift: [0.35, 0.05, 0] },
    footprint: [2.2 * SCALE, 1.3 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      heli.on = on;
      heli.hand = { up: 0, go: 0, turn: 0 };
      if (on) heli.want = Math.max(heli.want, WAIT);
    },
    input(control, value) {
      const by = Number.isNaN(value) ? 0 : clamp(value, -1, 1);
      if (control === 'hoch') heli.hand.up = by;
      if (control === 'vor') heli.hand.go = by;
      if (control === 'drehen') heli.hand.turn = by;
    },
    value: () => 0,
    step,
    setExperiment(on) {
      heli.without = on;
    },
    around: () => ({ rise: 0.45 * heli.y * SCALE, dark: 0 }),
    keepInView: () =>
      ([[-6.3, 1.7, 0], [2.1, 1, 0], [0, HUB, 0], [3.6, HUB, 3.6], [3.6, HUB, -3.6]] as P3[]).map((a) => {
        v.set(...a).applyQuaternion(ship.quaternion).add(ship.position);
        return [v.x, v.y, v.z];
      }),
    pathAt: (s, target) => dropPlace(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) heli = mine;
      } else {
        if (riding === null) mine = heli;
        const by = s - (riding ?? s);
        heli = rideState(s);
        air.step(clamp(by, -0.05, 0.05) * 13, heli.y + HUB, wind(heli.lift));
      }
      riding = s;
      drawn = '';
      arrange();
    },
  };
}
