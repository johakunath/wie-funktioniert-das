import { DoubleSide, Group, InstancedMesh, Matrix4, SphereGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import { teddy } from '../../engine/teddy';
import { meshed, toothed } from '../../engine/teeth';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { BELL, Crossing, FOIL, GATE, GEAR, JOINT, LEAD, RAIL, ROAD, TRAIN, WAYS, along, circle, lengthOf } from './motion';

const SCALE = 0.05;
/** Piece of land: half its width, front, back, underside. The cut goes through at `cut`, `room` is the hollow behind it. */
const LAND = { x: 36, front: -17, back: 13, floor: -12, cut: -9.5, room: -4.4, roof: -1.6, sill: -10.8 };
/** Pivot of the near barrier; the far one stands across. */
const PIVOT: P3 = [8.5, 4.2, -8.9];
const BOOM = 15;
const LAMPS: P3 = [-8.6, 8.2, -8.6];
/** Arm of the relay: pivot, length, how far it falls. */
const ARM = { x: -24.4, y: -7.05, long: 9.6, falls: 0.2 };
const GAP = 2.3;

/** A level crossing. The land is cut open so that one sees the battery, the magnet and the wires. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -LAND.floor * SCALE;
  const start = new Crossing();
  const grass = palette.shell('#8AA468', 0.95);
  const earth = palette.shell('#A58B6C', 0.95);
  const gravel = palette.shell('#9A9690', 0.95);
  const asphalt = palette.shell('#565E62', 0.95);
  const white = palette.solid('#F4F2EA', 0.6);
  // Barriers are red and white by law. A softer red, because the strong one means "cut open".
  const soft = palette.solid('#F2705C', 0.6);
  const wood = palette.solid('#8A6A4C', 0.85);
  const copper = palette.solid('#B8713F', 0.35, 0.8);
  const brass = palette.solid('#D3A64B', 0.35, 0.6);
  const orange = palette.solid('#E9782E', 0.5);
  const box = palette.shell('#C9CFCB', 0.5);
  const plate = palette.solid('#E0CFA8', 0.7);
  const piece = kit.piece.bind(kit);

  // --- land ----------------------------------------------------------------------------------------------------------------------------------------
  const { x: X, front, back, floor, cut: C, room, roof, sill } = LAND;
  const [land, landNear] = [piece('boden', [0, -4, 0]), piece('boden')];
  const slab = (m: MeshPhysicalMaterial, g: Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => void kit.box([x1 - x0, y1 - y0, z1 - z0], m, g, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], 0);
  slab(earth, landNear, -X, X, floor, -0.6, front, C);
  slab(earth, land, -X, X, roof, -0.6, C, -4);
  slab(earth, land, -X, X, floor, sill, C, -4);
  for (const s of [-1, 1]) slab(earth, land, Math.min(s * (X - 2), s * X), Math.max(s * (X - 2), s * X), sill, roof, C, -4);
  slab(earth, land, -X + 2, X - 2, sill, roof, room, -4);
  slab(earth, land, -X, X, floor, -1.4, -4, 4);
  slab(gravel, land, -X, X, -1.4, -1.05, -4, 4);
  slab(earth, land, -X, X, floor, -0.6, 4, back);
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [ROAD, X] : [-X, -ROAD];
    slab(grass, landNear, a, b, -0.6, 0, front, C);
    slab(grass, land, a, b, -0.6, 0, C, -4);
    slab(grass, land, a, b, -0.6, 0, 4, back);
  }
  const cutFace = shape([[-X, floor], [X, floor], [X, 0], [-X, 0]], [[-X + 2, sill], [X - 2, sill], [X - 2, roof], [-X + 2, roof]]);
  kit.face(cutFace, cut, land, C - 0.03);
  kit.lid(landNear, [0, 0, -10]);
  const [road, roadNear] = [piece('strasse', [0, -4, 0]), piece('strasse')];
  slab(asphalt, roadNear, -ROAD, ROAD, -0.6, 0.03, front, C);
  slab(asphalt, road, -ROAD, ROAD, -0.6, 0.03, C, -4);
  slab(asphalt, road, -ROAD, ROAD, -0.6, 0.03, 4, back);
  for (const [a, b] of [[-4, -RAIL.z - 0.4], [-RAIL.z + 0.55, RAIL.z - 0.55], [RAIL.z + 0.4, 4]]) slab(asphalt, road, -ROAD, ROAD, -1.05, 0.08, a, b);
  for (const [g, z] of [[roadNear, -11.6], [road, 9.4]] as const) slab(white, g, -ROAD + 0.4, ROAD - 0.4, 0.03, 0.07, z, z + 0.7);
  kit.lid(roadNear, [0, 0, -10]);

  // --- track ------------------------------------------------------------------------------------------------------------------------------------------
  const sleepers = piece('schwelle', [0, 0, 0]);
  for (let i = 0; i < 40; i++) kit.box([0.9, 0.35, 5.6], wood, sleepers, [-X + 1.1 + i * 1.733, -0.95, 0], 0);
  const rails = piece('schiene', [0, 3, 0]);
  const joints = piece('stoss', [0, 3, 0]);
  for (const s of [-1, 1]) {
    for (const [a, b] of [[-X, -JOINT - 0.12], [-JOINT + 0.12, JOINT - 0.12], [JOINT + 0.12, X]]) {
      const [mid, long] = [(a + b) / 2, b - a];
      kit.box([long, 0.14, 1], steelDark, rails, [mid, -0.7, s * RAIL.z], 0);
      kit.box([long, 0.6, 0.16], steelDark, rails, [mid, -0.35, s * RAIL.z], 0);
      kit.box([long, 0.26, 0.4], chrome, rails, [mid, RAIL.top - 0.13, s * RAIL.z], 0.04);
    }
    for (const e of [-1, 1]) kit.box([0.26, 1.05, 0.95], orange, joints, [e * JOINT, -0.27, s * RAIL.z], 0.03);
  }

  // --- battery, plug, wires --------------------------------------------------------------------------------------------------------------------
  const cell = (g: Object3D, x: number, y: number, w: number, h: number): void => {
    kit.box([w, h, 3.4], steelDark, g, [x, y - h / 2, -7], 0.2);
    kit.box([w + 0.06, h * 0.36, 3.46], orange, g, [x, y - h * 0.3, -7], 0.1);
  };
  const battery = piece('batterie', [0, 0, -3]);
  cell(battery, 22, -5.9, 5.8, 4.8);
  for (const x of [20, 24]) kit.bar('y', 0.45, 0.8, brass, battery, [x, -5.6, -7], 18);
  const second = piece('batterie', [0, 0, -3]);
  cell(second, -30, -7.6, 4.4, 3.1);
  for (const x of [-31.3, -28.7]) kit.bar('y', 0.35, 0.6, brass, second, [x, -7.4, -7], 18);
  const plug = piece('stecker', [0, 1.2, -3]);
  kit.turned('y', [[-0.5, 0], [-0.5, 0.75], [0.35, 0.75], [0.8, 0.45], [1.1, 0.3], [1.1, 0]], soft, plug, [0, 0, 0], 24);
  const wires = piece('kabel', [0, 0, 0]);
  const wire = (line: P3[], m: MeshPhysicalMaterial, r = 0.16): void => {
    line.forEach((p, i) => {
      if (!i) return;
      kit.rod(line[i - 1], p, r, m, wires, 10);
      if (i < line.length - 1) kit.ball(r, m, wires, p, [1, 1, 1], 10);
    });
  };
  const teal = palette.solid('#3E8C8A', 0.6);
  wire(WAYS.out, orange);
  wire(WAYS.toCoil, orange);
  wire(WAYS.fromCoil, black);
  wire(WAYS.back, black);

  // --- the relay: magnet, arm, two contacts ----------------------------------------------------------------------------------------------------
  const magnet = piece('magnet', [0, 1.2, -3]);
  kit.box([13, 8.4, 0.4], plate, magnet, [-20, -6.3, room - 0.3], 0.15);
  kit.bar('y', 0.9, 4, steel, magnet, [-20.2, -4.75, -7], 28);
  for (const y of [-3.35, -6.2]) kit.bar('y', 2.4, 0.3, black, magnet, [-20.2, y, -7], 36);
  // Winding: many turns of copper wire.
  const turns: P2[] = [[-6.05, 0.9]];
  for (let i = 0; i < 12; i++) turns.push([-6.05 + i * 0.213, 2], [-6.05 + (i + 0.5) * 0.213, 2.15]);
  turns.push([-3.5, 2], [-3.5, 0.9]);
  kit.turned('y', turns, copper, magnet, [-20.2, 0, -7], 40);
  kit.box([1.6, 1, 2.4], steelDark, magnet, [-20.2, -2.65, -5.9], 0.1);
  kit.box([0.9, 2.6, 0.9], steelDark, magnet, [ARM.x, -7.6, -5.6], 0.1);
  const arm = piece('arm', [0, -0.6, -3]);
  kit.box([ARM.long, 0.42, 2], steel, arm, [ARM.long / 2, 0, 0], 0.06);
  kit.bar('z', 0.42, 2.2, chrome, arm, [0, 0, 0.4], 20);
  kit.box([0.9, 0.7, 1.4], brass, arm, [ARM.long - 0.3, 0, 0], 0.1);
  const contacts = piece('kontakt', [0, -0.6, -3]);
  const tip = ARM.x + ARM.long - 0.3;
  const low = ARM.y - 0.35 - Math.sin(ARM.falls) * (ARM.long - 0.3);
  for (const [y, s] of [[ARM.y + 0.35, 1], [low, -1]]) {
    kit.bar('y', 0.42, 0.24, brass, contacts, [tip, y + s * 0.12, -7], 20);
    kit.box([1, 0.3, 2.6], brass, contacts, [tip, y + s * 0.35, -5.9], 0.05);
  }
  // From the second battery through the arm to one contact or the other, and on to the motor.
  const pinion: P3 = [PIVOT[0] + (GEAR.r + (GEAR.r * GEAR.small) / GEAR.big) * Math.cos(GEAR.at), PIVOT[1] + (GEAR.r + (GEAR.r * GEAR.small) / GEAR.big) * Math.sin(GEAR.at), PIVOT[2]];
  const feed: P3[] = [[-28.7, -7.2, -7], [-28.7, -6.4, -6.6], [-26.4, -6.4, -6], [ARM.x, ARM.y, -5.8]];
  const shutWay: P3[] = [[tip, low - 0.35, -5], [tip + 1, low - 0.7, -5], [pinion[0] - 0.4, low - 0.7, -5], [pinion[0] - 0.4, -1, -6.4], [pinion[0] - 0.4, pinion[1] - 0.3, -6.8]];
  const openWay: P3[] = [[tip, ARM.y + 0.7, -5], [tip + 1, ARM.y + 0.9, -5], [pinion[0] + 0.4, ARM.y + 0.9, -5], [pinion[0] + 0.4, -1, -6.4], [pinion[0] + 0.4, pinion[1] + 0.3, -6.8]];
  wire(feed, black);
  wire(shutWay, teal);
  wire(openWay, white);

  // --- barriers with their drive -----------------------------------------------------------------------------------------------------------------
  const H = 7.2;
  const [case1, caseNear] = [piece('antrieb', [0, 0, 0]), piece('antrieb', [-1, 10, -4])];
  const [xl, xr, zf, zb] = [5.6, 12.2, -11.6, -6.3];
  slab(box, case1, xl, xr, 0, H, zb - 0.35, zb);
  slab(box, caseNear, xl, xr, 0, H, zf, zf + 0.35);
  for (const [g, z0, z1] of [[case1, C, zb - 0.35], [caseNear, zf + 0.35, C]] as const) {
    slab(box, g, xl, xl + 0.35, 0, H, z0, z1);
    slab(box, g, xr - 0.35, xr, 0, H, z0, z1);
    slab(box, g, xl, xr, H, H + 0.4, z0 - (g === caseNear ? 0.6 : 0), z1 + (g === case1 ? 0.6 : 0));
    slab(box, g, xl + 0.35, xr - 0.35, 0, 0.3, z0, z1);
  }
  kit.face(shape([[xl, 0], [xr, 0], [xr, H + 0.4], [xl, H + 0.4]], [[xl + 0.35, 0.3], [xr - 0.35, 0.3], [xr - 0.35, H], [xl + 0.35, H]]), cut, case1, C - 0.03);
  kit.lid(caseNear, [0, 0, -10]);
  const wheel = piece('zahnrad', [0, 1.5, -4]);
  const ring = (r: number, x = 0, y = 0, n = 24): Corner[] => Array.from({ length: n }, (_, i): Corner => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
  kit.plate(shape(toothed(GEAR.big, GEAR.r, GEAR.tall), ...[0, 1, 2, 3, 4].map((i) => ring(0.46, 1.25 * Math.cos((i / 5) * 2 * Math.PI), 1.25 * Math.sin((i / 5) * 2 * Math.PI)))), 0.5, brass, wheel, 0, 0.03);
  kit.bar('z', 0.42, 3.6, chrome, wheel, [0, 0, 1.6], 20);
  const small = piece('zahnrad', [0, 1.5, -4]);
  kit.plate(shape(toothed(GEAR.small, (GEAR.r * GEAR.small) / GEAR.big, GEAR.tall)), 0.6, orange, small, 0, 0.02);
  kit.bar('z', 0.16, 1.2, chrome, small, [0, 0, 0.5], 12);
  const motor = piece('motor', [0, 0, -2]);
  kit.turned('z', [[0.45, 0], [0.45, 0.9], [0.6, 1.15], [2.05, 1.15], [2.2, 1], [2.2, 0]], steelDark, motor, pinion, 32);
  kit.box([1.6, 0.6, 1.4], steelDark, motor, [pinion[0], pinion[1] - 1.3, pinion[2] + 1.3], 0.05);

  const pole = (g: Object3D, s: number): void => {
    const n = 8;
    for (let i = 0; i < n; i++) kit.box([BOOM / n, 0.75, 0.4], i % 2 ? white : soft, g, [s * (0.9 + ((i + 0.5) * BOOM) / n), 0, 0], 0.04);
  };
  const weight = (g: Object3D, s: number): void => {
    kit.box([3.4, 0.5, 0.35], steelDark, g, [-s * 1.2, 0, 0], 0.05);
    kit.box([1.3, 1.7, 0.9], steelDark, g, [-s * 2.7, 0, 0], 0.12);
  };
  const [boom, boomFar] = [piece('schranke', [0, 0, 0]), piece('schranke', [0, 0, 0])];
  pole(boom, -1);
  pole(boomFar, 1);
  for (const g of [boom, boomFar]) kit.bar('z', 0.62, 0.7, chrome, g, [0, 0, 0], 24);
  const [load, loadFar] = [piece('gewicht', [0, 0, 0]), piece('gewicht', [0, 0, 0])];
  weight(load, -1);
  weight(loadFar, 1);
  const house = piece('antrieb', [0, 0, 0]);
  slab(box, house, -12.2, -5.6, 0, H, 6.3, 11.6);
  slab(box, house, -12.5, -5.3, H, H + 0.4, 6, 11.9);

  // --- light, cross and bell at the road ---------------------------------------------------------------------------------------------------------------
  const post = piece('lichter', [0, 0, 0]);
  const [lx, ly, lz] = LAMPS;
  kit.bar('y', 0.3, 13, steel, post, [lx, 6.5, lz + 0.5], 20);
  kit.box([2.2, 4.2, 0.9], black, post, [lx, ly, lz], 0.25);
  const lens = (color: string): MeshPhysicalMaterial => palette.solid(color, 0.3, 0, { clearcoat: 1, emissive: color, emissiveIntensity: 0 });
  const [red, yellow] = [lens('#F2705C'), lens('#D9A03A')];
  const shines = [glow(5, '#FF6A50'), glow(5, '#FFC24A')];
  [red, yellow].forEach((m, i) => {
    const y = ly + (i ? -1 : 1);
    kit.turned('z', [[-0.45, 0.85], [-1.15, 0.9], [-1.15, 0.98], [-0.45, 0.98], [-0.45, 0.85]], black, post, [lx, y, lz], 28);
    const disc = kit.turned('z', [[-0.65, 0], [-0.6, 0.45], [-0.45, 0.82], [-0.45, 0]], m, post, [lx, y, lz], 28);
    disc.userData.moves = true;
    shines[i].mesh.position.set(lx, y, lz - 0.9);
    post.add(shines[i].mesh);
  });
  const cross = piece('kreuz', [0, 1.5, 0]);
  for (const s of [-1, 1]) {
    const turn = new Group();
    turn.position.set(lx, 12.6, lz + 0.1 - (s + 1) * 0.08);
    turn.rotation.z = s * 0.62;
    cross.add(turn);
    kit.box([3.6, 0.95, 0.14], white, turn, [0, 0, 0], 0.02);
    for (const e of [-1, 1]) kit.box([1.5, 0.95, 0.14], soft, turn, [e * 2.55, 0, 0], 0.02);
  }
  const bell = piece('glocke', [0, 0, -1.5]);
  kit.turned('z', [[-0.15, 1], [-0.5, 0.95], [-0.85, 0.65], [-1, 0], [-0.9, 0], [-0.77, 0.58], [-0.46, 0.85], [-0.15, 0.9], [-0.15, 1]], brass, bell, [lx, 4.3, lz], 32);
  kit.box([0.9, 0.9, 0.6], steelDark, bell, [lx, 4.3, lz + 0.05], 0.08);
  const clapper = piece('glocke', [0, 0, -1.5]);
  kit.box([0.14, 1.1, 0.14], steelDark, clapper, [0, 0.55, 0], 0);
  kit.ball(0.25, steel, clapper, [0, 1.1, 0], [1, 1, 1], 14);

  // --- railbus ----------------------------------------------------------------------------------------------------------------------------------------------
  const train = piece('zug', [0, 5, 0]);
  const green = palette.early(palette.shell('#2F7F7A', 0.35, 0.05, { clearcoat: 0.6 }));
  const cream = palette.early(palette.shell('#F0E4C4', 0.35, 0, { clearcoat: 0.6 }));
  const pane = palette.early(palette.shell('#2B3B42', 0.12, 0.1));
  const L = TRAIN.half;
  const nose = (y0: number, y1: number, m: MeshPhysicalMaterial, w: number, l = L): void => void kit.box([2 * l, y1 - y0, w], m, train, [0, (y0 + y1) / 2, 0], 0.35);
  nose(2, 4.3, green, 4.2);
  nose(3.9, 6.5, cream, 4.1, L - 0.06);
  nose(6.3, 7, green, 3.9, L - 0.25);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) kit.box([1.3, 1.25, 0.1], pane, train, [-4.1 + i * 1.64, 5.25, s * 2.05], 0.1);
    kit.box([0.1, 1.4, 3], pane, train, [s * (L - 0.05), 5.2, 0], 0.12);
    for (const e of [-1, 1]) {
      kit.bar('x', 0.32, 0.2, brass, train, [s * L, 3.2, e * 1.4], 18);
      kit.bar('x', 0.4, 0.2, steelDark, train, [s * (L + 0.5), 2.3, e * 1.25], 18);
      kit.bar('x', 0.14, 0.6, steelDark, train, [s * (L + 0.2), 2.3, e * 1.25], 10);
    }
  }
  const frame = piece('zug', [0, 5, 0]);
  for (const s of [-1, 1]) for (const e of [-1, 1]) kit.box([1.3, 0.9, 0.35], steelDark, frame, [s * TRAIN.axle, 1.7, e * 2.05], 0.1);
  const bolt = [0, 1].map(() => palette.solid('#C27A44', 0.35, 0.7, { emissive: '#FFB04A', emissiveIntensity: 0 }));
  const axles = bolt.map((m) => {
    const g = piece('achse', [0, 2, 0]);
    kit.bar('z', 0.2, 3.9, m, g, [0, 0, 0], 18);
    for (const s of [-1, 1]) {
      kit.plate(shape(ring(TRAIN.wheel, 0, 0, 44), ...[0, 1, 2, 3, 4].map((i) => ring(0.2, 0.58 * Math.cos((i / 5) * 2 * Math.PI), 0.58 * Math.sin((i / 5) * 2 * Math.PI), 14))), 0.42, steel, g, s * RAIL.z, 0.03);
      kit.plate(shape(ring(TRAIN.wheel + 0.16, 0, 0, 44), ring(0.8, 0, 0, 30)), 0.12, steelDark, g, s * (RAIL.z - 0.28), 0.02);
    }
    return g;
  });

  // --- tin foil, bench with the teddy, trees ---------------------------------------------------------------------------------------------------------
  const foil = piece('folie', [0, 6, 0]);
  const crumple = (i: number, j: number): number => 0.1 * Math.sin(i * 2.7 + j * 1.9) * Math.cos(i * 1.3 - j * 3.1);
  const sheet = kit.loft(
    Array.from({ length: 27 }, (_, j) => {
      const z = -2.6 + (j / 26) * 5.2;
      const near = Math.min(1, Math.max(0, Math.abs(Math.abs(z) - RAIL.z) - 0.2) / 0.55);
      const y = mix(RAIL.top + 0.05, -0.45, smooth(0, 1, near));
      return Array.from({ length: 12 }, (_, i): P3 => [-1.1 + i * 0.2, y + crumple(i, j) * (0.25 + near), z]);
    }),
    palette.solid('#E6EAEC', 0.22, 0.85, { side: DoubleSide }),
    foil,
  );
  sheet.castShadow = true;
  const bench = piece('bank', [0, 0, 0]);
  const bx = -20;
  kit.box([7, 0.35, 2.2], wood, bench, [bx, 1.6, 9.2], 0.08);
  kit.box([7, 1.2, 0.3], wood, bench, [bx, 3, 10.4], 0.08);
  for (const s of [-1, 1]) kit.box([0.4, 1.6, 2], steelDark, bench, [bx + s * 2.7, 0.8, 9.2], 0.05);
  const bear = piece('teddy', [0, 0, 0]);
  bear.scale.setScalar(0.26);
  teddy(kit, bear, undefined, 16);
  const tree = piece('baum', [0, 0, 0]);
  const leaves = palette.solid('#6E9156', 0.95);
  for (const [x, z, h] of [[17, 9, 1], [27, 8.2, 0.8], [-30.5, 9, 0.9]]) {
    kit.bar('y', 0.45 * h, 5 * h, wood, tree, [x, 2.5 * h, z], 14);
    for (const [dx, dy, dz, r] of [[0, 7, 0, 2.7], [1.5, 5.8, -0.5, 1.9], [-1.5, 5.9, 0.3, 2]]) kit.ball(r * h, leaves, tree, [x + dx * h, dy * h, z + dz * h], [1, 0.95, 1], 18);
  }

  kit.bake();

  // --- the current: beads that run -----------------------------------------------------------------------------------------------------------------------------
  const flow = piece('strom', [0, 0, 0]);
  const amber = palette.solid('#FFC14D', 0.35, 0, { emissive: '#FFB02E', emissiveIntensity: 0.9 });
  const COUNT = 110;
  const beads = new InstancedMesh(new SphereGeometry(0.34, 14, 10), amber, COUNT);
  beads.userData.moves = true;
  beads.frustumCulled = false;
  beads.castShadow = false;
  flow.add(beads);
  const m4 = new Matrix4();
  const all = circle(null);
  const armEnd = (a: number): P3 => {
    const w = -(1 - a) * ARM.falls;
    return [ARM.x + (ARM.long - 0.3) * Math.cos(w), ARM.y + (ARM.long - 0.3) * Math.sin(w), -7];
  };

  let state = start;
  let rider: Crossing | null = null;
  let riding: number | null = null;
  let running = false;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;
  let pulled = 0;

  function arrange(): void {
    for (const g of [land, road, sleepers, rails, joints, battery, second, wires, magnet, contacts, case1, caseNear, motor, house, post, cross, bell, bench, tree, flow]) kit.put(g, 0, 0);
    // Pulled apart, the front of the land lies down before the rest, so that one can look in.
    const { apart } = phases;
    for (const g of [landNear, roadNear]) {
      kit.put(g, 0, 5 * apart, -34 * apart);
      g.rotation.x = (-apart * Math.PI) / 2;
    }
    kit.put(plug, 24, -5.2 + pulled * 1.7, -7);
    kit.put(arm, ARM.x, ARM.y, -7, -(1 - state.arm) * ARM.falls);
    kit.put(wheel, ...PIVOT, -state.gate);
    kit.put(small, ...pinion, meshed(GEAR.at, GEAR.big, -state.gate, GEAR.small));
    kit.put(boom, PIVOT[0], PIVOT[1], -5.7, -state.gate);
    kit.put(load, PIVOT[0], PIVOT[1], -5.7, -state.gate);
    kit.put(boomFar, -PIVOT[0], PIVOT[1], 5.7, state.gate);
    kit.put(loadFar, -PIVOT[0], PIVOT[1], 5.7, state.gate);
    const swing = !state.held && !state.shut && state.arm <= 0 ? Math.abs(Math.sin((state.warned * Math.PI) / BELL.every)) : 0;
    kit.put(clapper, lx + 1.7, 3.6, lz - 0.6, 0.55 - 0.4 * swing);
    const { x, lies, light, short } = state;
    kit.put(train, x, 0);
    kit.put(frame, x, 0);
    axles.forEach((g, i) => {
      const at = x + (i ? -1 : 1) * TRAIN.axle;
      kit.put(g, at, RAIL.top + TRAIN.wheel, 0, -at / TRAIN.wheel);
      bolt[i].emissiveIntensity = state.plug && short === at ? 0.9 : 0;
    });
    foil.visible = lies > 0.01;
    kit.put(foil, FOIL, 9 * (1 - lies) ** 2, 0, 0.5 * (1 - lies));
    kit.put(bear, bx, 1.75, 9.4);
    red.emissiveIntensity = light === 2 ? 1.5 : 0;
    yellow.emissiveIntensity = light === 1 ? 1.5 : 0;
    shines[0].set(light === 2 && phases.apart < 0.05 ? 0.75 : 0);
    shines[1].set(light === 1 && phases.apart < 0.05 ? 0.75 : 0);

    // Beads: first the circle through the rails, then the one of the motor while it turns.
    const shows = (running || riding !== null) && phases.apart < 0.05;
    beads.visible = shows;
    if (shows) {
      let n = 0;
      const lay = (line: P3[], gone: number): void => {
        const long = lengthOf(line);
        for (let d = gone % GAP; d < long && n < COUNT; d += GAP) m4.makeTranslation(...along(line, d)), beads.setMatrixAt(n++, m4);
      };
      if (state.plug) lay(short === null ? all : circle(short), state.flow);
      if (state.motor) lay([...feed, armEnd(state.arm), ...(state.motor < 0 ? shutWay : openWay)], (state.motor < 0 ? GATE.open - state.gate : state.gate) * 12);
      beads.count = n;
      beads.instanceMatrix.needsUpdate = true;
    }
    kit.setPhases(phases);
    foil.visible = lies > 0.01;
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    state.step(dt);
    pulled = clamp(pulled + (state.plug ? -dt : dt) / 0.25);
    const still = state.calm && (!running || !state.plug) && pulled === (state.plug ? 0 : 1);
    if (still && rested) return false;
    rested = still;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride: with the current -----------------------------------------------------------------------------------------------------------------------------
  // Only the front axle is past the joint.
  const AXLE = 16.6;
  const top = RAIL.top + 0.3;
  const reversed = [...WAYS.fromCoil].reverse();
  const LEGS: [number, number, P3[]][] = [
    [0, 0.12, WAYS.out],
    [0.12, 0.28, [[LEAD, top, RAIL.z], [-LEAD, top, RAIL.z]]],
    [0.28, 0.36, WAYS.toCoil],
    [0.36, 0.4, [[-19.2, -3.4, -8.9], [-20.2, -5, -9]]],
    [0.4, 0.44, [[-20.2, -5, -9], [-20.2, -5, -9]]],
    [0.44, 0.5, [[-20.2, -5, -9], ...WAYS.fromCoil]],
    [0.5, 0.6, [[-LEAD, top, -RAIL.z], [AXLE, top, -RAIL.z]]],
    [0.6, 0.66, [[AXLE, top, -RAIL.z], [AXLE, RAIL.top + TRAIN.wheel, -RAIL.z - 0.4], [AXLE, RAIL.top + TRAIN.wheel, -RAIL.z - 0.4]]],
    [0.66, 0.74, [[AXLE, top, -RAIL.z], [-LEAD, top, -RAIL.z]]],
    [0.74, 0.8, [...reversed, [-20.2, -6.6, -8.4]]],
    [0.8, 0.84, [[-20.2, -6.6, -8.4], [-20.2, -6.9, -8.4]]],
    [0.84, 0.94, [[-20.2, -6.9, -8.4], [tip, low, -8.2], ...shutWay]],
    [0.94, 1, [[pinion[0], pinion[1], -9.8], [PIVOT[0], PIVOT[1], -9.8], [3, PIVOT[1] + 0.2, -6.4]]],
  ];
  function pathAt(s: number, target: Vector3): Vector3 {
    const [a, b, line] = LEGS.find(([, end]) => s <= end) ?? LEGS[LEGS.length - 1];
    const p = along(line, clamp((s - a) / (b - a)) * lengthOf(line));
    return target.set(...p).multiplyScalar(SCALE).add(root.position);
  }

  const S = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [2.2, 3.6, -8],
      target: [0, S(13), S(-2)],
      size: [S(74), S(36)],
      cutZoom: -0.06,
      cutShift: [0, S(-1), 0],
      apartZoom: 0.2,
      apartShift: [0, S(-1), S(-6)],
    },
    footprint: [S(39), S(17)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      running = value;
      if (!value) {
        state.goal = 0;
        state.plug = true;
      }
      rested = false;
    },
    input(control, value) {
      if (control === 'zug') state.goal = clamp(value);
      if (control === 'stecker' && value) state.plug = !state.plug;
      rested = false;
    },
    value: (control) => (control === 'zug' ? state.goal : 0),
    step,
    setExperiment(value) {
      state.foil = value;
      if (value) {
        state.goal = 0;
        state.plug = true;
      }
      rested = false;
    },
    sound(): Sound {
      return { tones: [], hiss: 0, bells: [{ hz: BELL.hz, count: riding === null ? state.hits : 0, power: riding === null ? 0.4 : 0, level: 1 }] };
    },
    pathAt: (s, target) => pathAt(clamp(s), target),
    ride(s) {
      if (s === null) state = start;
      else {
        state = rider ??= new Crossing();
        const come = smooth(0.48, 0.6, s);
        state.x = mix(TRAIN.start, AXLE + TRAIN.axle, come);
        state.arm = 1 - smooth(0.78, 0.82, s);
        state.held = s < 0.78;
        state.warned = s > 0.82 ? 1 : 0;
        state.gate = GATE.open * (1 - smooth(0.93, 1, s));
        state.flow = s * 60;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
