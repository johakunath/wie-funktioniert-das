import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, Track, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import {
  AWAY, BEND, BIRTH, BORE, FILTER, GROUNDS, HOT, JUG, JUG_X, LONG, PIPE_Y, POUR, TANK, VALVE, brimful, calm, dripOpen, filterLevel, filterRadius, fresh, heating, jugLevel, levelOf,
  pipeAt, pointAt, rideAt, step as advance, strength, warmth, wish, type Brew,
} from './motion';

const SCALE = 0.105; // one centimetre
const [RIGHT, LEFT, DEEP] = [-14.6, 12.6, 7.2];
const [FLOOR, DECK] = [1, 5.15];
const [WALL, COLUMN, FRONT, ROOF, HEAD] = [0.35, -4.4, 10.4, 31.8, 27];
const TOWER = 6.7;
const HINGE = -4.9;
/** Drip stop: how far the jug lifts it. */
const LIFT = 0.5;
const THIN = new Color('#C98A3B');
const DARK = new Color('#3B1A0A');

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const body = palette.shell('#EADFC8', 0.38, 0, { clearcoat: 0.5 });
  const foot = palette.shell('#3A4245', 0.5, 0, { clearcoat: 0.3 });
  const smoke = palette.shell('#AEBBBE', 0.25, 0, { clearcoat: 0.8 });
  const dark = palette.solid('#2B3134', 0.55);
  const orange = palette.solid('#E9822B', 0.4, 0, { clearcoat: 0.5 });
  const lamp = palette.solid('#E9822B', 0.35, 0, { clearcoat: 0.8, emissive: '#FF8A1E', emissiveIntensity: 0 });
  const hose = palette.shell('#D9D3C4', 0.5);
  const alu = palette.solid('#C6CBCD', 0.38, 0.75);
  const powder = palette.solid('#F1EEE6', 0.9);
  const ember = palette.solid('#8A5A3A', 0.45, 0.4, { emissive: '#FF5A10', emissiveIntensity: 0 });
  const paper = palette.solid('#F6F1E4', 0.9, 0, { side: 2 });
  const brass = palette.solid('#C99A3C', 0.35, 0.85);
  const copper = palette.solid('#C46F3A', 0.4, 0.6);
  const enamel = palette.solid('#F3EFE4', 0.22, 0, { clearcoat: 1, side: 2 });
  const wood = palette.solid('#B98D5C', 0.75);
  const glass = palette.solid('#DDE9EA', 0.06, 0, { transparent: true, opacity: 0.15, clearcoat: 1, side: 2, depthWrite: false });
  const pane = palette.solid('#DDE9EA', 0.06, 0, { transparent: true, opacity: 0.3, clearcoat: 1, depthWrite: false });
  const wet = palette.solid('#4FA9D8', 0.08, 0, { transparent: true, opacity: 0.68, clearcoat: 1, side: 2, depthWrite: false });
  const stream = palette.solid('#FFFFFF', 0.12, 0, { clearcoat: 1, emissive: '#6FB6D6', emissiveIntensity: 0.12 });
  const vapour = palette.solid('#F4F8F8', 0.6, 0, { transparent: true, opacity: 0.55, depthWrite: false });
  const bean = palette.solid('#6B4528', 0.95, 0, { side: 2 });
  const brown = palette.solid('#5A3015', 0.1, 0, { transparent: true, opacity: 0.9, clearcoat: 1, side: 2 });
  const brew = palette.solid('#3A2013', 0.1, 0, { transparent: true, opacity: 0.94, clearcoat: 1, side: 2 });

  // --- helpers -----------------------------------------------------------------------------------------------------------------------------
  /** Plate that lies flat: outline in x and z, its top at `top`. */
  const slab = (corners: Corner[], top: number, thick: number, material: MeshPhysicalMaterial, parent: Object3D): Mesh =>
    kit.add(new ExtrudeGeometry(shape(corners), { depth: thick, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, top, 0), material, parent);
  /** Plate that stands: outline in x and y, from z0 to z1. */
  const stand = (corners: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh =>
    kit.add(new ExtrudeGeometry(shape(corners, ...holes), { depth: z1 - z0, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, z0), material, parent);
  const red = (corners: Corner[], parent: Object3D): void => void kit.face(shape(corners), cut, parent, -0.012);
  const strip = (x0: number, x1: number, y0: number, y1: number): Corner[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  // --- worktop -----------------------------------------------------------------------------------------------------------------------------
  const board = kit.piece('arbeitsplatte', [0, -1.5, 0]);
  kit.box([57, 1.1, 25], wood, board, [1, -0.55, 1.5], 0.25);

  // --- housing -----------------------------------------------------------------------------------------------------------------------------
  const [far, near] = [kit.piece('gehaeuse', [0, 0, 16]), kit.piece('gehaeuse', [36, 0, 2])];
  slab([[LEFT - 0.4, -DEEP + 0.4, 1.7], [LEFT - 0.4, DEEP - 0.4, 1.7], [RIGHT + 0.4, DEEP - 0.4, 1.7], [RIGHT + 0.4, -DEEP + 0.4, 1.7]], FLOOR + 0.35, 0.35, dark, far);
  for (const x of [LEFT - 2.2, RIGHT + 2.2]) for (const z of [-DEEP + 2.2, DEEP - 2.2]) kit.bar('y', 0.9, FLOOR, black, far, [x, FLOOR / 2, z], 20);
  const HOLE = 6.55;
  const round = (s: number): Corner[] => Array.from({ length: 33 }, (_, i): Corner => [JUG_X - HOLE * Math.cos((Math.PI * i) / 32), s * HOLE * Math.sin((Math.PI * i) / 32)]);
  for (const [g, s] of [[far, 1], [near, -1]] as const) {
    // Wall of the foot and its top with a round hole for the hot plate.
    slab([[LEFT, 0], [LEFT, s * DEEP, 2], [RIGHT, s * DEEP, 2], [RIGHT, 0], [RIGHT + WALL, 0], [RIGHT + WALL, s * (DEEP - WALL), 1.65], [LEFT - WALL, s * (DEEP - WALL), 1.65], [LEFT - WALL, 0]], DECK - WALL, DECK - WALL - FLOOR - 0.35, foot, g);
    slab([[LEFT, 0], [LEFT, s * DEEP, 2], [RIGHT, s * DEEP, 2], [RIGHT, 0], ...round(s)], DECK, WALL, foot, g);
    // Column and head.
    kit.box([WALL, ROOF - DECK, TOWER], body, g, [RIGHT + WALL / 2, (ROOF + DECK) / 2, (s * TOWER) / 2], 0);
    kit.box([WALL, HEAD - DECK, TOWER], body, g, [COLUMN - WALL / 2, (HEAD + DECK) / 2, (s * TOWER) / 2], 0);
  }
  const cap: Corner[] = [[HINGE, ROOF], [FRONT, ROOF, 1.3], [FRONT, HEAD], [FRONT - WALL, HEAD], [FRONT - WALL, ROOF - WALL, 0.95], [HINGE, ROOF - WALL]];
  stand(cap, 0, TOWER, body, far);
  stand(cap, -TOWER, 0, body, near);
  const gamma: Corner[] = [[RIGHT, DECK], [RIGHT, ROOF], [FRONT, ROOF, 1.3], [FRONT, HEAD], [COLUMN, HEAD, 0.7], [COLUMN, DECK]];
  stand(gamma, TOWER - WALL, TOWER, body, far);
  const [EYE, LOOK]: [number, P2] = [VALVE.x, [TANK.floor - 0.3, levelOf(TANK.most) + 1.6]];
  const slot: Corner[] = [[EYE - 0.95, LOOK[0], 0.9], [EYE + 0.95, LOOK[0], 0.9], [EYE + 0.95, LOOK[1], 0.9], [EYE - 0.95, LOOK[1], 0.9]];
  stand(gamma, -TOWER, -TOWER + WALL, body, near, [...slot].reverse());
  red(strip(LEFT - WALL, LEFT, FLOOR + 0.35, DECK), far);
  red(strip(RIGHT, RIGHT + WALL, FLOOR + 0.35, DECK), far);
  red(strip(RIGHT + WALL, VALVE.x - 1.35, DECK - WALL, DECK), far);
  red(strip(VALVE.x + 1.35, -6.95, DECK - WALL, DECK), far);
  red(strip(-5.65, JUG_X - HOLE, DECK - WALL, DECK), far);
  red(strip(JUG_X + HOLE, LEFT - WALL, DECK - WALL, DECK), far);
  red(strip(RIGHT, RIGHT + WALL, DECK, ROOF), far);
  red(strip(COLUMN - WALL, COLUMN, DECK, HEAD), far);
  red(cap, far);

  // Lid above the tank, hinged on the side of the filter. Its near half comes off with the housing.
  const [flap, flapNear] = [kit.piece('deckel', [0, 11, 0]), kit.piece('deckel', [36, 11, 2])];
  const flat: Corner[] = [[0, 0], [RIGHT - HINGE, 0, 0.35], [RIGHT - HINGE, -0.42], [0, -0.42]];
  stand(flat, 0, TOWER, foot, flap);
  stand(flat, -TOWER, 0, foot, flapNear);
  red(flat, flap);
  for (const [g, z] of [[flap, TOWER / 2], [flapNear, -TOWER / 2]] as const) kit.box([0.5, 0.5, 2.4], foot, g, [RIGHT - HINGE + 0.7, 0.2, z], 0.15);

  // --- tank -----------------------------------------------------------------------------------------------------------------------------------
  const [tankFar, tankNear] = [kit.piece('tank', [-15, 0, -9]), kit.piece('tank', [-15, 0, -17])];
  const [T0, T1, SKIN, RIM] = [TANK.x[0], TANK.x[1], 0.25, 29.4];
  for (const [g, s] of [[tankFar, 1], [tankNear, -1]] as const) {
    for (const x of [T0 - SKIN / 2, T1 + SKIN / 2]) kit.box([SKIN, RIM - TANK.floor + SKIN, TANK.z + SKIN], smoke, g, [x, (RIM + TANK.floor - SKIN) / 2, (s * (TANK.z + SKIN)) / 2], 0);
    kit.box([T1 - T0 + 2 * SKIN, RIM - TANK.floor + SKIN, SKIN], smoke, g, [(T0 + T1) / 2, (RIM + TANK.floor - SKIN) / 2, s * (TANK.z + SKIN / 2)], 0);
    const out: Corner[] = [[T1, 0], [T1, s * TANK.z], [T0, s * TANK.z], [T0, 0], ...Array.from({ length: 17 }, (_, i): Corner => [VALVE.x - 0.5 * Math.cos((Math.PI * i) / 16), s * 0.5 * Math.sin((Math.PI * i) / 16)])];
    slab(out, TANK.floor, SKIN, smoke, g);
    // Two arms hold it in the housing.
    for (const y of [12, 26]) kit.box([1.2, 0.6, TOWER - WALL - TANK.z - SKIN], foot, g, [(T0 + T1) / 2 - 1.6, y, s * (TOWER - WALL + TANK.z + SKIN) * 0.5], 0.05);
  }
  red(strip(T0 - SKIN, T0, TANK.floor - SKIN, RIM), tankFar);
  red(strip(T1, T1 + SKIN, TANK.floor - SKIN, RIM), tankFar);
  red(strip(T0, VALVE.x - 0.5, TANK.floor - SKIN, TANK.floor), tankFar);
  red(strip(VALVE.x + 0.5, T1, TANK.floor - SKIN, TANK.floor), tankFar);
  /** A block of water whose height follows its volume. */
  const pool = (parent: Object3D, x0: number, x1: number, z0: number, z1: number): Mesh => {
    const mesh = kit.box([x1 - x0, 1, z1 - z0], wet, parent, [(x0 + x1) / 2, 0, (z0 + z1) / 2], 0);
    mesh.userData.moves = true;
    mesh.castShadow = false;
    mesh.renderOrder = 2;
    return mesh;
  };
  const lake = kit.piece('wasser');
  const sea = pool(lake, T0 + 0.02, T1 - 0.02, 0.01, TANK.z - 0.02);

  // Window with a line for every cup.
  const eye = kit.piece('fenster', [36, 0, -3]);
  const view = kit.add(new ExtrudeGeometry(shape(slot), { depth: 0.16, bevelEnabled: false }).translate(0, 0, -TOWER + 0.06), pane, eye);
  view.userData.moves = true;
  view.castShadow = false;
  view.renderOrder = 4;
  kit.box([2.3, LOOK[1] - LOOK[0] + 0.6, 0.2], foot, eye, [EYE, (LOOK[0] + LOOK[1]) / 2, -TOWER + 1.7], 0);
  const gauge = pool(eye, EYE - 1.05, EYE + 1.05, -TOWER + 0.5, -TOWER + 1.5);
  for (let i = 1; i <= 3; i++) {
    kit.box([0.8, 0.14, 0.06], dark, eye, [EYE + 1.55, levelOf(i * 120), -TOWER - 0.02], 0);
    // A small cup beside the last line.
    if (i === 3) {
      kit.box([0.8, 0.6, 0.06], dark, eye, [EYE + 2.75, levelOf(360) + 0.05, -TOWER - 0.02], 0.02);
      kit.box([0.3, 0.3, 0.06], dark, eye, [EYE + 3.25, levelOf(360) + 0.1, -TOWER - 0.02], 0.02);
    }
  }

  // --- valve: a ball below a ring ------------------------------------------------------------------------------------------------------
  const [chamber, chamberNear] = [kit.piece('ventil', [-6, 0, -17]), kit.piece('ventil', [-2.5, 0, -17])];
  kit.halves([[8.25, 0.45], [8.25, 0.85], [7.9, 1.2], [5.6, 1.2], [5.2, 0.7], [5.2, 0.45], [5.75, 0.95], [7.05, 0.95], [7.5, 0.45]], hose, chamber, chamberNear, cut, 24, 'y');
  for (const a of [0.35, 1.2, 1.95, 2.8]) kit.rod([0.95 * Math.cos(a), 5.86, 0.95 * Math.sin(a)], [0.36 * Math.cos(a), 5.86, 0.36 * Math.sin(a)], 0.07, dark, chamber, 8);
  const ball = kit.piece('kugel', [-6, -4, -18]);
  kit.ball(0.62, orange, ball);

  // --- the pipe ---------------------------------------------------------------------------------------------------------------------------------
  /** Direction in which the pipe is open for the viewer. */
  const OPEN = new Vector3(-0.15, 0.55, -0.82).normalize();
  const frame = (at: (s: number) => P3, s: number, long: number): { p: Vector3; o: Vector3; q: Vector3; t: Vector3 } => {
    const [a, b] = [new Vector3(...at(Math.max(0, s - 0.05))), new Vector3(...at(Math.min(long, s + 0.05)))];
    const t = b.clone().sub(a).normalize();
    const o = OPEN.clone().addScaledVector(t, -OPEN.dot(t)).normalize();
    return { p: new Vector3(...at(s)), o, q: t.clone().cross(o), t };
  };
  const GAP = 1.15;
  /** A pipe that is open along its whole length. What closes it belongs to the near half. */
  const pipe = (at: (s: number) => P3, long: number, s0: number, s1: number, r0: number, r1: number, material: MeshPhysicalMaterial, farSide: Object3D, nearSide: Object3D | null, face: MeshPhysicalMaterial = cut): void => {
    const n = Math.max(2, Math.ceil((s1 - s0) / 0.45));
    const rows = Array.from({ length: n + 1 }, (_, i) => frame(at, mix(s0, s1, i / n), long));
    const skin = (parent: Object3D, m: MeshPhysicalMaterial, from: P2, to: P2, steps: number, outward: number): void => {
      const grid = rows.map(({ p, o, q }) =>
        Array.from({ length: steps + 1 }, (_, k): P3 => {
          const [r, a] = [mix(from[0], to[0], k / steps), mix(from[1], to[1], k / steps)];
          return p.clone().addScaledVector(o, r * Math.cos(a)).addScaledVector(q, r * Math.sin(a)).toArray() as P3;
        }),
      );
      const [a, b, c] = [grid[0][0], grid[0][1], grid[1][0]].map((v) => new Vector3(...v));
      const seen = b.sub(a).cross(c.sub(a));
      const radial = a.clone().sub(rows[0].p);
      kit.loft(grid, m, parent, outward ? seen.dot(radial) * outward < 0 : seen.dot(rows[0].o) < 0);
    };
    skin(farSide, material, [r1, GAP], [r1, 2 * Math.PI - GAP], 14, 1);
    skin(farSide, material, [r0, GAP], [r0, 2 * Math.PI - GAP], 12, -1);
    for (const a of [GAP, 2 * Math.PI - GAP]) skin(farSide, face, [r0, a], [r1, a], 1, 0);
    if (nearSide) skin(nearSide, material, [r1, -GAP], [r1, GAP], 8, 1);
  };
  const [tube, tubeNear] = [kit.piece('heizrohr', [0, 3, -15]), kit.piece('heizrohr', [0, 6, -15])];
  const [cold, coldNear] = [kit.piece('schlauch', [-4, 3, -15]), kit.piece('schlauch', [-4, 6, -15])];
  const [riser, riserNear] = [kit.piece('steigrohr', [0, 5, -6]), kit.piece('steigrohr', [0, 5, -9])];
  pipe(pointAt, LONG, 3.1, HOT[0] - 0.3, BORE, 0.62, hose, cold, coldNear);
  pipe(pointAt, LONG, HOT[0] - 1, HOT[1] + 1, BORE, 0.54, alu, tube, tubeNear);
  pipe(pointAt, LONG, HOT[1] + 0.3, LONG, BORE, 0.62, hose, riser, riserNear);
  for (const s of [HOT[0] - 0.7, HOT[1] + 0.7]) {
    // Clip that holds the hose on the pipe.
    const { p, t } = frame(pointAt, s, LONG);
    kit.rod(p.clone().addScaledVector(t, -0.12).toArray() as P3, p.clone().addScaledVector(t, 0.12).toArray() as P3, 0.72, steelDark, s < BIRTH ? coldNear : riserNear, 24);
  }

  // Heating rod: a wire in white powder in a pipe of its own, on the inside of the water pipe.
  const INNER = BEND - 1.14;
  const legs = JUG_X + 2.9;
  const bow = Math.PI * INNER;
  const ROD = 2 * legs + bow;
  const rodAt = (s: number): P3 => {
    if (s < legs) return [JUG_X - legs + s, PIPE_Y, INNER];
    if (s > legs + bow) return [JUG_X - (s - legs - bow), PIPE_Y, -INNER];
    const a = (s - legs) / INNER;
    return [JUG_X + INNER * Math.sin(a), PIPE_Y, INNER * Math.cos(a)];
  };
  const [stick, stickNear] = [kit.piece('heizdraht', [0, -1, -17]), kit.piece('heizdraht', [0, 1, -17])];
  pipe(rodAt, ROD, 0, ROD, 0.4, 0.52, alu, stick, stickNear);
  kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => new Vector3(...rodAt(mix(0.05, ROD - 0.05, i / 59))))), 90, 0.27, 10), powder, stick);
  const coil: Vector3[] = [];
  for (let i = 0, n = 78 * 9; i <= n; i++) {
    const { p, o, q } = frame(rodAt, mix(0.7, ROD - 0.7, i / n), ROD);
    const a = (i / 9) * 2 * Math.PI;
    coil.push(p.addScaledVector(o, 0.3 * Math.cos(a)).addScaledVector(q, 0.3 * Math.sin(a)));
  }
  kit.add(new TubeGeometry(new CatmullRomCurve3(coil), coil.length - 1, 0.055, 5), ember, stick);
  for (const s of [0, ROD]) {
    const [x, y, z] = rodAt(s);
    kit.bar('x', 0.42, 0.7, powder, stick, [x - 0.3, y, z], 20);
    kit.bar('x', 0.13, 1.5, steel, stick, [x - 1.1, y, z], 12);
  }
  // Saddle of aluminium that hands the heat on to the plate.
  const arc = (r: number, s: number): Corner[] => Array.from({ length: 25 }, (_, i): Corner => [JUG_X + r * Math.sin((Math.PI * i) / 48), s * r * Math.cos((Math.PI * i) / 48)]);
  for (const [g, s] of [[tube, 1], [tubeNear, -1]] as const) slab([[-1.4, s * (BEND + 0.6)], ...arc(BEND + 0.6, s), ...arc(INNER - 0.6, s).reverse(), [-1.4, s * (INNER - 0.6)]], 4.95, 0.3, alu, g);
  for (let i = 0; i < 6; i++) {
    const [x, , z] = rodAt(legs + bow * (0.08 + 0.168 * i));
    if (z < -1) continue;
    kit.box([0.9, 0.4, 0.9], alu, tube, [mix(x, JUG_X, -0.17), PIPE_Y + 0.35, z * 1.17], 0.08);
  }

  const [hotFar, hotNear] = [kit.piece('warmhalteplatte', [0, 3.6, 0]), kit.piece('warmhalteplatte', [0, 3.6, -15])];
  kit.halves([[4.95, 0], [4.95, 6.2], [5.2, 6.75], [5.38, 6.6], [5.38, 5.95], [5.24, 5.85], [5.24, 0]], steel, hotFar, hotNear, cut, 48, 'y');

  // --- electricity ----------------------------------------------------------------------------------------------------------------------------
  const stat = kit.piece('thermostat', [-5, 6, -17]);
  const [SX, SY] = [-3.2, PIPE_Y - 0.1];
  kit.bar('z', 0.95, 0.55, steel, stat, [SX, SY, -0.5], 28);
  kit.bar('z', 1.15, 0.12, steel, stat, [SX, SY, -0.2], 28);
  kit.box([0.5, 0.5, 6], alu, stat, [SX + 0.5, PIPE_Y + 0.45, 0], 0.05);
  for (const s of [-1, 1]) kit.box([0.34, 0.1, 0.9], brass, stat, [SX + s * 0.48, SY + 0.35, -1.1], 0.02);
  const arm = kit.piece('thermostat', [-5, 6, -17]);
  kit.box([1.2, 0.14, 0.4], orange, arm, [0.6, 0, 0], 0.03);
  const fuse = kit.piece('sicherung', [-9, 9, -17]);
  kit.bar('x', 0.36, 1.3, powder, fuse, [-6.3, 2.1, -4.4], 20);
  for (const s of [-1, 1]) kit.bar('x', 0.4, 0.2, steel, fuse, [-6.3 + s * 0.62, 2.1, -4.4], 20);

  const socketTop = kit.piece('schalter', [10, 3, -10]);
  const [KX, KZ] = [11, -5.4];
  kit.box([2.1, 1.9, 2.5], black, socketTop, [KX, DECK - 0.85, KZ + 0.35], 0.1);
  kit.box([2.4, 0.16, 2.8], dark, socketTop, [KX, DECK + 0.06, KZ + 0.35], 0.06);
  kit.box([0.5, DECK - 1.2 - FLOOR, 0.5], dark, socketTop, [KX + 0.4, 2.6, KZ + 0.8], 0);
  const rocker = kit.piece('schalter', [10, 3, -10]);
  kit.box([1.6, 0.62, 1.8], lamp, rocker, [0, 0, 0], 0.18);

  const [OUTLET, HIGH, BACK] = [-22.5, 17, 13];
  const socket = kit.piece('steckdose', [-3, 0, 3]);
  const tile = palette.solid('#E4E2D8', 0.35, 0, { clearcoat: 0.6 });
  for (const x of [-2.85, 2.85]) for (const y of [2.8, 8.5, 14.2, 19.9]) kit.box([5.5, 5.5, 0.8], tile, socket, [OUTLET + x, y, BACK + 0.8], 0.12);
  kit.box([7.2, 7.2, 0.7], enamel, socket, [OUTLET, HIGH, BACK + 0.15], 0.3);
  kit.turned('z', [[-0.24, 2.6], [-0.24, 2.25], [0.2, 2.15], [0.2, 0]], palette.solid('#D9D6CC', 0.5, 0, { side: 2 }), socket, [OUTLET, HIGH, BACK], 40);
  const cord = kit.piece('kabel');
  kit.bar('z', 1.95, 2.4, dark, cord, [OUTLET, HIGH, BACK - 1.3], 36, 1.5);
  const wire = (points: P3[], r: number, material: MeshPhysicalMaterial, n = 40): void => void kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal'), n, r, 8), material, cord);
  wire([[OUTLET, HIGH, BACK - 2.4], [OUTLET + 0.1, HIGH - 0.6, BACK - 4], [OUTLET + 0.2, 10, BACK - 4], [OUTLET + 0.8, 2, BACK - 4.4], [OUTLET + 2.4, 0.4, BACK - 5.4], [-17.4, 0.4, 6.4], [-15.6, 1.2, 5.2], [-14.7, 2.3, 4.6], [-13.4, 2.4, 4.2]], 0.32, black, 90);
  // Inside: to the switch, over the fuse and the thermostat to the heating rod, and back.
  wire([[-13.4, 2.4, 4.2], [-10, 1.75, 2], [-7, 1.7, -4], [0, 1.7, -6.2], [8, 1.7, -6.2], [KX, 2, KZ + 0.4], [KX, 3.6, KZ + 0.4]], 0.13, copper, 60);
  wire([[KX - 0.6, 3.6, KZ + 0.4], [KX - 1.2, 1.9, KZ + 0.6], [4, 1.9, -5.4], [-3, 1.9, -5], [-5.5, 2.1, -4.4]], 0.13, copper, 50);
  wire([[-7.1, 2.1, -4.4], [-7.8, 2.4, -3.8], [-6, 3, -2.4], [SX - 0.48, SY + 0.35, -1.5]], 0.13, copper, 30);
  wire([[SX + 0.48, SY + 0.35, -1.5], [SX + 0.6, SY - 0.2, -2.4], [JUG_X - legs - 1.8, PIPE_Y, -INNER]], 0.13, copper, 24);
  wire([[JUG_X - legs - 1.8, PIPE_Y, INNER], [-4, 2.8, 3.4], [-8, 2.2, 4], [-13.4, 2.4, 4.4]], 0.13, dark, 30);

  // --- shower, filter, drip stop ----------------------------------------------------------------------------------------------------
  const shower = kit.piece('brause', [0, 4, -7]);
  const holes: P2[] = [[0, 0], ...Array.from({ length: 6 }, (_, i): P2 => [1.7 * Math.cos((i * Math.PI) / 3 + 0.3), 1.7 * Math.sin((i * Math.PI) / 3 + 0.3)])];
  kit.turned('y', [[28.5, 0], [28.5, 0.62], [28.35, 1.2], [28.1, 2.5], [27.95, 2.5], [27.95, 0]], dark, shower, [JUG_X, 0, 0], 36);
  for (const [x, z] of holes) kit.bar('y', 0.16, 0.22, steel, shower, [JUG_X + x, 27.9, z], 10);

  const [cup, cupNear] = [kit.piece('filterhalter', [0, 2, 0]), kit.piece('filterhalter', [16, 2, -8])];
  const wallOut = (y: number): number => filterRadius(y) + 0.6;
  const L = FILTER.low;
  kit.halves([[L - 0.55, 0.75], [L - 0.55, wallOut(L) - 0.1], [L, wallOut(L)], [FILTER.high - 0.3, wallOut(FILTER.high - 0.3)], [FILTER.high - 0.3, wallOut(FILTER.high) + 0.35], [FILTER.high + 0.25, wallOut(FILTER.high) + 0.35], [FILTER.high + 0.25, wallOut(FILTER.high) - 0.4], [L + 0.1, wallOut(L) - 0.38], [L - 0.15, wallOut(L) - 0.6], [L - 0.15, 0.75]], foot, cup, cupNear, cut, 44, 'y');
  kit.halves([[L - 1.6, 0.75], [L - 1.6, 1.05], [L - 0.5, 1.05], [L - 0.5, 0.75]], foot, cup, cupNear, cut, 28, 'y');
  // Grip on the front of the holder.
  kit.box([1.7, 2.6, 2.6], foot, cupNear, [wallOut(25) + 0.7, 25.6, -1.32], 0.3);
  kit.box([1.7, 2.6, 2.6], foot, cup, [wallOut(25) + 0.7, 25.6, 1.32], 0.3);

  const bag = kit.piece('filtertuete', [0, 12, -3]);
  const sheet = (y: number): number => filterRadius(y) + 0.1;
  kit.turned('y', [[L - 0.06, 0], [L - 0.06, sheet(L)], [FILTER.high + 0.5, sheet(FILTER.high + 0.5)]], paper, bag, [0, 0, 0], 40, -Math.PI / 2, Math.PI);
  const bagNear = kit.piece('filtertuete', [0, 12, -9]);
  kit.turned('y', [[L - 0.06, 0], [L - 0.06, sheet(L)], [FILTER.high + 0.5, sheet(FILTER.high + 0.5)]], paper, bagNear, [0, 0, 0], 40, Math.PI / 2, Math.PI);
  for (const s of [-1, 1]) kit.rod([s * sheet(L), L, -0.02], [s * sheet(FILTER.high + 0.5), FILTER.high + 0.5, -0.02], 0.07, paper, bag, 6);

  const mud = kit.piece('kaffeepulver', [0, 12, -3]);
  const heap = new Fill((y) => filterRadius(y) - 0.02, false);
  const heapMesh = kit.add(heap.geometry, bean, mud);
  const soak = new Fill((y) => filterRadius(y) - 0.03, false);
  const soakMesh = kit.add(soak.geometry, brown, mud);
  for (const m of [heapMesh, soakMesh]) m.userData.moves = true;
  soakMesh.castShadow = false;
  soakMesh.renderOrder = 2;

  const stopper = kit.piece('tropfstopp', [0, -1, -5]);
  kit.bar('y', 0.98, 0.3, orange, stopper, [0, L - 0.0, 0], 28);
  kit.bar('y', 0.26, 2.1, orange, stopper, [0, L - 1.1, 0], 16);
  for (let i = 0; i < 3; i++) kit.box([0.16, 0.9, 1.3], orange, stopper, [0, L - 1.55, 0], 0.03, [0, (i * Math.PI) / 3, 0]);
  kit.bar('y', 0.7, 0.22, orange, stopper, [0, L - 2.12, 0], 24);

  // --- jug -----------------------------------------------------------------------------------------------------------------------------------------
  const jug = kit.piece('kanne', [0, -0.4, 0]);
  const wallJug = kit.turned('y', [[5.42, 0], [5.42, 5.3], [5.55, 5.6], [5.9, 5.75], [14.2, 5.75], [15.2, 5.45], [15.9, 4.9], [16.5, 5]], glass, jug, [0, 0, 0], 56);
  wallJug.userData.moves = true;
  wallJug.castShadow = false;
  wallJug.renderOrder = 5;
  kit.turned('y', [[14.9, 5.62], [15.3, 5.55], [15.9, 5.05], [16.45, 5.15]].map(([y, r]): P2 => [y, r + 0.04]), palette.solid('#D3D7D8', 0.25, 0.85, { side: 2 }), jug, [0, 0, 0], 56);
  kit.turned('y', [[16.35, 5.2], [16.6, 5.25], [16.95, 4.6], [17, 1.5], [16.6, 1.4], [16.35, 1.4]], dark, jug, [0, 0, 0], 48);
  // Loop of the handle.
  const loop: Corner[] = [[4.9, 16.4, 0.4], [8.6, 16.5, 1.6], [9.6, 14.5, 1.5], [8.2, 7.2, 1.2], [7, 7.2, 0.5], [8.1, 13.9, 1], [7.4, 15.2, 0.8], [4.9, 15.1]];
  kit.plate(shape(loop), 1.6, dark, jug, 0, 0.16);
  kit.box([1.4, 0.8, 1.2], dark, jug, [6.4, 7.6, 0], 0.15);
  for (let i = 1; i <= 3; i++) for (const a of [-0.1, 0, 0.1]) kit.box([0.62, 0.1, 0.05], enamel, jug, [5.8 * Math.sin(a - 0.5), jugLevel(i * 120), -5.8 * Math.cos(a - 0.5)], 0, [0, 0.5 - a, 0]);
  const drink = kit.piece('kaffee', [0, -0.4, 0]);
  const full = new Fill(() => JUG.r, true);
  const fullMesh = kit.add(full.geometry, brew, drink);
  fullMesh.userData.moves = true;
  fullMesh.castShadow = false;
  fullMesh.renderOrder = 3;

  // --- can with fresh water ---------------------------------------------------------------------------------------------------------------------
  const can = kit.piece('krug', [-18, 0, 5]);
  kit.turned('y', [[0, 0], [0, 3.6], [0.25, 3.9], [6, 4.1], [10, 3.5], [12, 3.2], [13.2, 3.7], [13.3, 3.55], [12, 3], [10, 3.3], [6, 3.9], [0.4, 3.7], [0.4, 0]], enamel, can, [0, 0, 0], 44);
  kit.turned('y', [[13.15, 3.78], [13.38, 3.72], [13.38, 3.5], [13.15, 3.5]], dark, can, [0, 0, 0], 44);
  // Lip on the left, handle on the right.
  kit.loft([[[2.7, 11.4, -1.6], [3.4, 11.4, 0], [2.7, 11.4, 1.6]], [[2.9, 12.4, -1.8], [4.3, 12.5, 0], [2.9, 12.4, 1.8]], [[3.1, 13.3, -1.9], [5.3, 13.6, 0], [3.1, 13.3, 1.9]]], enamel, can);
  kit.add(new TubeGeometry(new CatmullRomCurve3([[-3.3, 11.6, 0], [-5.6, 12, 0], [-7, 9.6, 0], [-6.2, 5.6, 0], [-3.9, 4, 0]].map((p) => new Vector3(...(p as P3)))), 40, 0.42, 10), enamel, can);

  for (const g of [near, flapNear, tankNear, eye, chamberNear, coldNear, tubeNear, riserNear, stickNear, hotNear, cupNear, bagNear]) kit.lid(g, [0, 0, -2.5]);
  kit.bake();

  // --- water in the pipe ---------------------------------------------------------------------------------------------------------------------------
  const flowing = kit.piece('wasser');
  const PITCH = 0.42;
  const COUNT = Math.ceil(LONG / PITCH);
  const spots = Array.from({ length: COUNT }, (_, i) => {
    const { p, o, q, t } = frame(pointAt, (i + 0.5) * PITCH, LONG);
    return { p, o, q, t, turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), t) };
  });
  const row = (geometry: BufferGeometry, material: MeshPhysicalMaterial, n: number, parent: Object3D = flowing): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, n);
    mesh.userData.moves = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    parent.add(mesh);
    return mesh;
  };
  const column = row(new CylinderGeometry(BORE - 0.015, BORE - 0.015, 1, 14), stream, COUNT);
  const steam = row(new CylinderGeometry(BORE - 0.03, BORE - 0.03, 1, 14, 1, true), vapour, COUNT);
  steam.renderOrder = 3;
  column.setColorAt(0, new Color());
  const BUBBLES = 46;
  const fizz = row(new SphereGeometry(1, 10, 8), palette.solid('#FFFFFF', 0.15, 0, { clearcoat: 1, emissive: '#FFFFFF', emissiveIntensity: 0.15 }), BUBBLES);
  const RAIN = 14;
  const rain = row(new SphereGeometry(1, 10, 8), palette.solid('#A9D3E4', 0.1, 0, { clearcoat: 1 }), RAIN);
  const falling = kit.piece('kaffee');
  const jet = kit.bar('y', 1, 1, brew, falling, [JUG_X, 0, 0], 14);
  const pearl = kit.ball(0.3, brew, falling);
  const pour = kit.bar('y', 0.42, 1, wet, lake, [0, 0, 0], 14);
  for (const m of [jet, pearl, pour]) {
    m.userData.moves = true;
    m.castShadow = false;
    m.raycast = () => {};
  }

  const mist = new Specks(60, '#FFFFFF', '#E9EEF0', 1);
  root.add(mist.points);

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------
  let now: Brew = fresh();
  const want = wish();
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let [lost, thirsty] = [false, false];
  let riding: number | null = null;
  let [drift, cloud, ember01] = [0, 0, 0];
  const [matrix, size, at, tint, still] = [new Matrix4(), new Vector3(), new Vector3(), new Color(), new Quaternion()];
  const [COLD, WARM] = [new Color('#4FA6D3'), new Color('#D3E7EA')];

  const fillPipe = (): void => {
    const show = phases.apart < 0.02;
    for (const m of [column, steam, fizz, rain]) m.visible = show;
    if (!show) return;
    const parts: [P2, P2] = [[now.tail, now.low], now.plug ?? [0, 0]];
    spots.forEach(({ p, turn, t }, i) => {
      const [a, b] = [i * PITCH, (i + 1) * PITCH];
      let [from, to] = [0, 0];
      for (const [x, y] of parts) if (Math.min(b, y) - Math.max(a, x) > to - from) [from, to] = [Math.max(a, x), Math.min(b, y)];
      // In the wide chamber of the valve the ball has to be seen.
      if (a > 0.9 && b < 3.2) to = from;
      const long = to - from;
      at.copy(p).addScaledVector(t, (from + to) / 2 - (a + b) / 2);
      column.setMatrixAt(i, long > 0.01 ? matrix.compose(at, turn, size.set(1, long * 1.12, 1)) : matrix.makeScale(0, 0, 0));
      column.setColorAt(i, tint.lerpColors(COLD, WARM, warmth(now, a)));
      const gap = now.plug && now.push && a >= now.low - 0.2 && b <= now.plug[0] + 0.2;
      steam.setMatrixAt(i, gap ? matrix.compose(p, turn, size.set(1, PITCH, 1)) : matrix.makeScale(0, 0, 0));
    });
    column.instanceMatrix.needsUpdate = steam.instanceMatrix.needsUpdate = column.instanceColor!.needsUpdate = true;

    // Small bubbles: born on the hot wall, they grow on their way.
    const hot = warmth(now, BIRTH);
    for (let i = 0; i < BUBBLES; i++) {
      const u = (i * 0.618 + drift * 0.22) % 1;
      const s = mix(HOT[0] + 5, now.plug ? BIRTH : Math.min(now.low, BIRTH + 14), u);
      const wetHere = s > now.tail && s < now.low - 0.2;
      const spot = spots[Math.min(COUNT - 1, Math.floor(s / PITCH))];
      const big = wetHere ? (0.05 + 0.13 * u) * smooth(0.45, 1, hot * (0.55 + 0.6 * u)) * (0.7 + 0.5 * Math.sin(i * 5.1)) : 0;
      const a = 0.85 * Math.sin(i * 12.9);
      at.copy(spot.p).addScaledVector(spot.o, (BORE - 0.03) * Math.cos(a)).addScaledVector(spot.q, (BORE - 0.03) * Math.sin(a)).addScaledVector(spot.t, s - (Math.floor(s / PITCH) + 0.5) * PITCH);
      // Without the ball they come up in the tank.
      if (lost && riding === null && now.burp > 0 && i % 2 === 0) {
        const v = (i * 0.37 + 1 - now.burp) % 1;
        at.set(VALVE.x + Math.sin(i * 9.1) * 1.7 * v, mix(TANK.floor, levelOf(now.tank), v), 0.3 + Math.abs(Math.cos(i * 4.3)) * 1.6 * v - 0.4);
        fizz.setMatrixAt(i, matrix.compose(at, still, size.setScalar((0.16 + 0.3 * v) * Math.min(1, now.burp * 3))));
      } else fizz.setMatrixAt(i, big > 0.01 ? matrix.compose(at, still, size.setScalar(big)) : matrix.makeScale(0, 0, 0));
    }
    fizz.instanceMatrix.needsUpdate = true;

    // Drops from the shower onto the powder.
    const pours = now.plug !== null && now.plug[1] > LONG - 0.01;
    wash = pours ? 1 : Math.max(0, wash);
    const surface = Math.max(filterLevel(GROUNDS.dry), filterLevel(GROUNDS.solid + now.basket));
    for (let i = 0; i < RAIN; i++) {
      const u = (i / RAIN + drift * 2.2) % 1;
      const [x, z] = holes[i % holes.length];
      const y = mix(27.8, surface, u * u);
      rain.setMatrixAt(i, wash > 0.02 ? matrix.compose(at.set(JUG_X + x, y, z), still, size.set(0.17 * wash, 0.3 * wash, 0.17 * wash)) : matrix.makeScale(0, 0, 0));
    }
    rain.instanceMatrix.needsUpdate = true;
  };
  let wash = 0;

  const height = (mesh: Mesh, level: number): void => {
    mesh.visible = level > TANK.floor + 0.02;
    mesh.scale.y = Math.max(0.01, level - TANK.floor);
    mesh.position.y = (level + TANK.floor) / 2;
  };

  /** Where the jug stands: pulled off the plate, lifted a little, and put down on the worktop. */
  const jugAt = (): P2 => {
    const gone = 34 * smooth(0, 1, now.swap > 0 ? Math.min(1, 2.6 * Math.min(now.swap, 1 - now.swap)) : 0);
    const u = clamp(now.out / AWAY);
    return [JUG_X + Math.max(now.out, gone), 0.5 * smooth(0, 0.12, Math.max(u, gone / 12)) - 5.9 * smooth(0.86, 1, u) * (now.swap > 0 ? 0 : 1)];
  };
  /** New powder: the holder is pulled out to the front and comes back with a clean filter. */
  const holderOut = (): number => -19 * smooth(0, 1, now.swap > 0 ? clamp(2.8 * Math.min(now.swap, 1 - now.swap) - 0.35) : 0);
  const TILT = 1.16;
  const canAt = (): [number, number, number] => {
    const t = now.can;
    const rise = smooth(0.02, 0.24, t) * (1 - smooth(0.8, 1, t));
    const tilt = smooth(0.24, POUR[0], t) * (1 - smooth(POUR[1], 0.8, t));
    return [mix(-22, -24.4, rise), mix(0, 34, rise), -TILT * tilt];
  };

  const arrange = (): void => {
    const level = levelOf(now.tank);
    height(sea, level);
    height(gauge, level);
    wet.color.lerpColors(COLD, WARM, 0.6 * now.warm);
    const lift = dripOpen(now) ? LIFT : 0;
    kit.put(ball, VALVE.x, mix(6.55, 7.12, now.ball));
    ball.visible = !lost || riding !== null;
    for (const g of [chamber, chamberNear]) kit.put(g, VALVE.x, 0);
    for (const g of [flap, flapNear]) kit.put(g, HINGE, ROOF + 0.4, 0, -1.72 * smooth(0.02, 0.14, now.can) * (1 - smooth(0.86, 0.98, now.can)));
    const out = holderOut();
    for (const g of [cup, cupNear, bag, bagNear, mud]) kit.put(g, JUG_X, 0, out);
    kit.put(stopper, JUG_X, lift, out);
    const [jx, jy] = jugAt();
    kit.put(jug, jx, jy);
    kit.put(drink, jx, jy);
    kit.put(can, ...([canAt()[0], canAt()[1], -5] as P3), canAt()[2]);
    kit.put(rocker, KX, DECK + 0.3, KZ + 0.35, want.on ? 0.17 : -0.17);
    kit.put(arm, SX - 0.6, SY + 0.05, -0.95, now.stat ? 0 : 0.42);
    kit.setPhases(phases);

    lamp.emissiveIntensity = want.on || riding !== null ? 0.9 : 0;
    ember.emissiveIntensity = 1.5 * ember01;

    // Filter: powder below, water above and between it.
    const wetness = clamp(now.basket / GROUNDS.keeps);
    const top = filterLevel(mix(GROUNDS.dry, GROUNDS.wet, wetness));
    heap.set(FILTER.low, top);
    bean.color.lerpColors(new Color('#7A5232'), new Color('#3A2113'), wetness);
    const lake = filterLevel(GROUNDS.solid + now.basket);
    soakMesh.visible = lake > top + 0.02;
    if (soakMesh.visible) soak.set(top, lake);
    // Coffee: thin it is yellow, strong it is nearly black.
    const strong = clamp(strength(now) / 1.5);
    brew.color.lerpColors(THIN, DARK, smooth(0, 0.8, strong));
    brew.opacity = mix(0.62, 0.95, strong);
    brown.color.lerpColors(THIN, DARK, now.basket > 1 ? smooth(0, 0.8, clamp((100 * now.juice) / now.basket / 1.5)) * 0.75 : 0);
    const cupLevel = jugLevel(now.jug);
    fullMesh.visible = now.jug > 0.5;
    if (fullMesh.visible) full.set(JUG.floor - 0.2, cupLevel);

    // What falls out of the filter.
    const close = phases.apart < 0.02 && dripOpen(now);
    const [start, end] = [L - 2.2 + lift, cupLevel + jy];
    const thick = Math.sqrt(now.flow) * 0.1;
    jet.visible = close && now.flow > 1.6;
    jet.scale.set(thick, start - end, thick);
    jet.position.set(JUG_X, (start + end) / 2, 0);
    const drop = close && now.flow > 0 && now.flow <= 1.6 ? (drift * 0.9) % 1 : -1;
    pearl.visible = drop >= 0;
    if (pearl.visible) pearl.position.set(JUG_X, drop < 0.4 ? start : mix(start, end, ((drop - 0.4) / 0.6) ** 2), 0), pearl.scale.setScalar(drop < 0.4 ? 0.3 + 1.75 * drop : 1);

    const pouring = now.can > POUR[0] && now.can < POUR[1] + 0.02 && phases.apart < 0.02;
    pour.visible = pouring;
    if (pouring) {
      pour.position.set(-11, (35 + level) / 2, -1.8);
      pour.scale.set(1, 35 - level, 1);
    }
    fillPipe();

    // Steam above the filter, and above the tank when the ball is missing.
    mist.points.visible = cloud > 0.01 && phases.apart < 0.02;
    for (let i = 0; i < mist.count; i++) {
      const t = (drift * 0.3 + i / mist.count) % 1;
      const over = lost && riding === null;
      const [x, y, wide] = over ? [VALVE.x, levelOf(now.tank), 2] : [JUG_X + (i % 2 ? 5.9 : -2), 27.6, 1.2];
      const sway = Math.sin(i * 3.1 + t * 5) * 1.3 * t;
      mist.put(i, x + Math.sin(i * 7.3) * wide + sway + (over ? 0 : 1.6 * t), y + t * (over ? 9 : 11), Math.cos(i * 5.7) * 4.5 - (over ? 0 : 2.5), 3.4 * (0.5 + 1.2 * t), cloud * 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.05)));
    }
    mist.done();
  };

  const step = (dt: number): boolean => {
    if (riding !== null) {
      drift += dt;
      arrange();
      return true;
    }
    want.lost = lost;
    // A full jug has to be emptied before new water fits in.
    if (thirsty && now.swap === 0 && now.can === 0 && !now.plug) {
      if (brimful(now)) want.powder = true;
      else [want.water, thirsty] = [true, false];
    }
    const before = now;
    const wasGlow = ember01;
    const resting = calm(now, want);
    now = advance(now, want, dt);
    if (now.can > 0) want.water = false;
    else if (want.water && !thirsty) want.water = false; // it is full already
    if (now.swap > 0) want.powder = false;
    const on = heating(now, want);
    ember01 += clamp((on ? 1 : 0) - ember01, -0.6 * dt, 0.9 * dt);
    const steaming = now.puff > 0 || now.burp > 0 ? 1 : 0;
    cloud = clamp(cloud + (steaming - cloud) * dt * (steaming ? 1.6 : 0.5));
    if (cloud < 0.01) cloud = 0;
    wash = now.plug && now.plug[1] > LONG - 0.01 ? 1 : Math.max(0, wash - dt * 2.5);
    const cooks = now.heat !== before.heat && (want.on || warmth(now, BIRTH) > 0.02);
    if (resting && calm(now, want) && !cooks && ember01 === wasGlow && cloud === 0 && wash === 0 && !thirsty) return false;
    drift += dt;
    arrange();
    return true;
  };

  // --- the ride --------------------------------------------------------------------------------------------------------------------------------------
  const track = new Track()
    .run(0.08, (t, out) => out.set(mix(-9.6, VALVE.x, t), mix(levelOf(260) - 0.6, TANK.floor, t * t), mix(-0.6, 0, t)))
    .run(0.62, (t, out) => {
      const s = pipeAt(mix(0.08, 0.62, t));
      const { p, o } = frame(pointAt, s, LONG);
      return out.copy(p).addScaledVector(o, 0.25);
    })
    .run(0.67, (t, out) => out.set(JUG_X, mix(28, filterLevel(GROUNDS.solid + 140), t * t), -0.3 * t))
    .run(0.82, (t, out) => out.set(JUG_X - 1.6 * Math.sin(Math.PI * t), mix(filterLevel(GROUNDS.solid + 140), FILTER.low + 0.2, t), -0.3))
    .run(0.87, (t, out) => out.set(JUG_X + 0.9 * Math.sin(Math.PI * t), mix(FILTER.low + 0.2, L - 2, t), -0.5 * Math.sin(Math.PI * t) - 0.2))
    .run(0.91, (t, out) => out.set(JUG_X, mix(L - 2, jugLevel(122), t * t), -0.2))
    .run(1, (t, out) => out.set(JUG_X - 2.4 * t, jugLevel(122) - 0.7 * Math.sin(Math.PI * t) + 0.1 * t, -0.2 - 3.6 * t));

  arrange();

  return {
    root,
    home: { direction: [-2.2, 3.1, -8], target: [-6.5 * SCALE, 15.5 * SCALE, 0], size: [44 * SCALE, 37 * SCALE], apartZoom: 0.75, apartShift: [7 * SCALE, 3 * SCALE, 0] },
    footprint: [30 * SCALE, 15 * SCALE],
    keepInView: () => {
      const list: P3[] = [];
      if (now.can > 0) list.push([-20, 50, 0]);
      if (now.out > 1) list.push([jugAt()[0] + 9, 4, 0]);
      return list;
    },
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      want.on = next;
      if (!next) Object.assign(want, { jug: 0, water: false, powder: false }), (thirsty = false);
      arrange();
    },
    input(control, value) {
      if (control === 'kanne') want.jug = clamp(value);
      if (control === 'wasser' && value) thirsty = true;
      if (control === 'pulver' && value) want.powder = true;
      arrange();
    },
    value: (control) => (control === 'kanne' ? want.jug : 0),
    step,
    setExperiment(next) {
      lost = next;
      arrange();
    },
    sound: () => ({ tones: [], hiss: riding === null ? 0.1 * cloud : 0, knock: { count: now.clicks, hz: 1900, power: riding === null ? 0.25 : 0 } }),
    pathAt: (t, v) => track.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        now = { ...fresh(), clicks: now.clicks };
        [ember01, cloud, wash] = [0, 0, 0];
      } else {
        riding = t;
        now = { ...rideAt(t), clicks: now.clicks };
        [ember01, cloud, wash] = [1, 0.5 * smooth(0.55, 0.62, t), 0];
      }
      arrange();
    },
  };
}

/** A body of water or powder in a round vessel. Its height can change. `whole` false is the far half with a flat front. */
class Fill {
  readonly geometry = new BufferGeometry();
  private readonly at: BufferAttribute;
  private readonly out: BufferAttribute;
  private readonly rows = 6;
  private readonly wide = 40;
  constructor(private readonly radius: (y: number) => number, private readonly whole: boolean) {
    const { rows, wide } = this;
    const n = (rows + 1) * (wide + 1) + (wide + 2) + (whole ? 0 : 2 * (rows + 1));
    this.at = new BufferAttribute(new Float32Array(n * 3), 3);
    this.out = new BufferAttribute(new Float32Array(n * 3), 3);
    const index: number[] = [];
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < wide; j++) {
        const [a, b, c, d] = [i * (wide + 1) + j, i * (wide + 1) + j + 1, (i + 1) * (wide + 1) + j, (i + 1) * (wide + 1) + j + 1];
        index.push(a, c, b, b, c, d);
      }
    const top = (rows + 1) * (wide + 1);
    for (let j = 0; j < wide; j++) index.push(top, top + j + 2, top + j + 1);
    if (!whole) {
      const front = top + wide + 2;
      for (let i = 0; i < rows; i++) index.push(front + 2 * i, front + 2 * i + 1, front + 2 * i + 2, front + 2 * i + 1, front + 2 * i + 3, front + 2 * i + 2);
    }
    this.geometry.setAttribute('position', this.at);
    this.geometry.setAttribute('normal', this.out);
    this.geometry.setIndex(index);
  }
  set(low: number, high: number): void {
    const { rows, wide, at, out, whole } = this;
    const turn = whole ? 2 * Math.PI : Math.PI;
    let k = 0;
    const point = (x: number, y: number, z: number, nx: number, ny: number, nz: number): void => {
      at.setXYZ(k, x, y, z);
      out.setXYZ(k++, nx, ny, nz);
    };
    for (let i = 0; i <= rows; i++) {
      const y = mix(low, high, i / rows);
      const r = this.radius(y);
      for (let j = 0; j <= wide; j++) {
        const a = (turn * j) / wide;
        point(r * Math.cos(a), y, r * Math.sin(a), Math.cos(a), 0, Math.sin(a));
      }
    }
    const r = this.radius(high);
    point(0, high, 0, 0, 1, 0);
    for (let j = 0; j <= wide; j++) point(r * Math.cos((turn * j) / wide), high, r * Math.sin((turn * j) / wide), 0, 1, 0);
    if (!whole)
      for (let i = 0; i <= rows; i++) {
        const y = mix(low, high, i / rows);
        point(this.radius(y), y, 0, 0, 0, -1);
        point(-this.radius(y), y, 0, 0, 0, -1);
      }
    at.needsUpdate = out.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}
