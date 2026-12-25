import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Mesh, TorusGeometry, Vector3, type MeshPhysicalMaterial } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BAG, BLADE, CUT, DECK, FLYING, LAWN, LEAVES, LYING, Mower, RIDE, ROOM, WAY, channel, heapAt, rideAt } from './motion';

const SCALE = 0.022;
/** Everything on the housing is drawn for this height of the cut. */
const BASE = 4.4;
const TOP = 15.6;
const WHEELS = [{ x: -31, r: 8.5 }, { x: 34, r: 10 }];
const DAISIES = 46;
const AIR = 130;
const GREENS = ['#6FA63A', '#7FB445', '#5E9634', '#8CBC52', '#6B9F33'];
const chance = (i: number, k: number): number => Math.abs((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1);
const fract = (x: number): number => ((x % 1) + 1) % 1;

/** A strip of grass, one high. Seen from both sides, and lit as if it looked up: that keeps the lawn soft. */
function strip(rows: [number, number, number][]): BufferGeometry {
  const at: number[] = [];
  const colour: number[] = [];
  for (const [y, wide, light] of rows)
    for (const s of [-1, 1]) {
      // It grows upright and only then bends over.
      at.push((s * wide) / 2, y, -(y - y * y));
      colour.push(light, light, light);
    }
  const order: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [a, b, c, d] = [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 3];
    order.push(a, b, c, a, c, b);
    if (rows[i + 1][1] > 0.02) order.push(b, d, c, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(at.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setIndex(order);
  return g;
}

/** A lawn mower on a piece of lawn. Centimetres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const start = new Mower();
  const paint = palette.shell('#EFA62C', 0.35, 0, { side: DoubleSide, clearcoat: 0.6 });
  const hood = palette.shell('#333C40', 0.5, 0, { side: DoubleSide });
  const cloth = palette.shell('#4C585C', 0.95, 0, { side: DoubleSide });
  const frame = palette.shell('#262E31', 0.6);
  const box = palette.early(palette.shell('#333C40', 0.4));
  const tyre = palette.shell('#23292B', 0.85);
  const rim = palette.shell('#EFA62C', 0.45);
  const copper = palette.solid('#C97B3C', 0.35, 0.6);
  const cell = palette.solid('#5FA37A', 0.4);
  const bladeSteel = palette.solid('#8E979B', 0.32, 0.85);
  const sharp = palette.solid('#F4F7F8', 0.12, 0.9);
  const wingSteel = palette.solid('#C9D0D3', 0.3, 0.8);
  const grip = palette.solid('#23292B', 0.8);
  const orange = palette.solid('#E2622B', 0.45);
  const soil = palette.solid('#6B4A32', 0.95);
  const turf = palette.solid('#4C6E2B', 0.95);
  const root2 = palette.solid('#D8C7A0', 0.9);
  const stone = palette.solid('#BDB8AC', 0.9);
  const blade = palette.solid('#FFFFFF', 0.75, 0, { vertexColors: true });
  const hay = palette.solid('#FFFFFF', 0.95, 0, { vertexColors: true, side: DoubleSide });
  const piece = kit.piece.bind(kit);
  const moving = <T extends Mesh>(mesh: T): T => {
    mesh.userData.moves = true;
    return mesh;
  };

  // --- ground ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [ground, groundNear] = [piece('wiese', [0, -14, 0]), piece('wiese', [0, -14, -12])];
  const [lx, lw] = [(LAWN.x0 + LAWN.x1) / 2, LAWN.x1 - LAWN.x0];
  const [paving, pavingNear] = [piece('pflaster', [0, -14, 0]), piece('pflaster', [0, -14, -12])];
  for (const [g, stones, a, b] of [[ground, paving, 0, LAWN.far + 1], [groundNear, pavingNear, LAWN.near - 1, 0]] as const) {
    kit.box([lw + 2, 9, b - a], soil, g, [lx, -5.4, (a + b) / 2], 0.3);
    kit.box([lw + 2, 1, b - a], turf, g, [lx, -0.5, (a + b) / 2], 0.3);
    const rows = a < 0 ? 1 : 2;
    const deep = (b - a) / rows;
    for (let i = 0; i < 3; i++) for (let k = 0; k < rows; k++) kit.box([26, 6, deep - 0.5], stone, stones, [LAWN.x1 + 15 + i * 26.6, -3.2, a + deep * (k + 0.5)], 0.6);
  }
  kit.face(shape([[LAWN.x0 - 1, -1], [LAWN.x1 + 1, -1], [LAWN.x1 + 1, 0], [LAWN.x0 - 1, 0]]), cut, ground, -0.06);
  for (let i = 0; i < 3; i++) kit.face(shape([[LAWN.x1 + 2.4 + i * 26.6, -1], [LAWN.x1 + 27.6 + i * 26.6, -1], [LAWN.x1 + 27.6 + i * 26.6, -0.1], [LAWN.x1 + 2.4 + i * 26.6, -0.1]]), cut, paving, -0.06);
  for (let i = 0; i < 70; i++) {
    // Roots, seen where the ground is cut.
    const [x, long, aside] = [mix(LAWN.x0 + 2, LAWN.x1 - 1, (i + chance(i, 1)) / 70), mix(3, 7.6, chance(i, 2)), 3 * (chance(i, 3) - 0.5)];
    kit.rod([x, -1, -0.02], [x + aside * 0.3, -1 - long * 0.5, -0.12], 0.13, root2, ground, 5);
    kit.rod([x + aside * 0.3, -1 - long * 0.5, -0.12], [x + aside, -1 - long, -0.02], 0.1, root2, ground, 5);
    kit.rod([x + aside * 0.3, -1 - long * 0.5, -0.12], [x - aside * 0.8, -1.4 - long * 0.8, -0.02], 0.08, root2, ground, 5);
  }
  kit.lid(groundNear, [0, 0, -26]);
  kit.lid(pavingNear, [0, 0, -26]);

  // --- housing: a snail shell round the blade, open towards the bag -----------------------------------------------------------------------------------------------------------------------------
  const mower = piece(null);
  const deck = piece(null, [0, 0, 0], mower);
  type Edge = { x: number; z: number; nx: number; nz: number };
  const arc = (from: number, to: number, r: number, cx = 0, cz = 0, n = 14): Edge[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
      return { x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), nx: Math.cos(a), nz: Math.sin(a) };
    });
  const R = DECK.r;
  const farEdge: Edge[] = [...arc(180, 90, R), { x: 14, z: R, nx: 0, nz: 1 }, { x: 25, z: R, nx: 0, nz: 1 }];
  const nearEdge: Edge[] = [...arc(180, 270, R), { x: 16, z: -R, nx: 0, nz: -1 }, ...arc(270, 360, 8, 17, -R + 8, 6), { x: 25, z: 2, nx: 1, nz: 0 }];
  const skin: P2[] = [[0, 3.4], [0, 12.4], [-1.6, 14.2], [-3, 14.4], [-3, 14.4], [-3, TOP], [-0.8, 15], [0.9, 13.4], [1.4, 11.4], [1.4, 3.4], [0, 3.4]];
  const [house, houseNear] = [piece('gehaeuse', [0, 16, 26], deck), piece('gehaeuse', [0, 16, -30], deck)];
  for (const [g, edge] of [[house, farEdge], [houseNear, nearEdge]] as const) {
    kit.loft(edge.map((e) => skin.slice(0, 4).map(([o, y]): P3 => [e.x + e.nx * o, y, e.z + e.nz * o])), paint, g);
    kit.loft(edge.map((e) => skin.slice(5).map(([o, y]): P3 => [e.x + e.nx * o, y, e.z + e.nz * o])), paint, g);
    // The top, closed towards the middle.
    for (const y of [14.4, TOP]) kit.loft(edge.map((e): P3[] => [[e.x - e.nx * 3, y, e.z - e.nz * 3], [clamp(e.x - e.nx * 3, -R + 3, 22), y, 0]]), paint, g);
  }
  const line = (parent: typeof house, points: P2[]): void => void kit.face(shape(points), cut, parent, -0.04);
  line(house, skin.slice(0, 4).map(([o, y]): P2 => [-R - o, y]).concat(skin.slice(5).map(([o, y]): P2 => [-R - o, y])));
  line(house, [[-R + 3, 14.4], [22, 14.4], [22, TOP], [-R + 3, TOP]]);
  kit.lid(houseNear, [0, 6, -34]);
  // The channel that leads up into the bag.
  const [duct, ductNear] = [piece('kanal', [8, 10, 26], deck), piece('kanal', [8, 10, -30], deck)];
  const bottom: P2[] = [[21, 3.6], [27, 5.4], [31, 9], [BAG.x0 + 1, 14]];
  const roof: P2[] = [[21, 14.4], [26, 18], [31, 25], [BAG.x0 + 1, 31]];
  for (const way of [bottom, roof]) kit.loft(way.map(([x, y]): P3[] => [[x, y, 2], [x, y, R + 0.6]]), paint, duct);
  kit.loft(bottom.map(([x, y], i): P3[] => [[x, y, R + 0.6], [roof[i][0], roof[i][1], R + 0.6]]), paint, duct);
  kit.loft(bottom.map(([x, y], i): P3[] => [[x, y, 2], [roof[i][0], roof[i][1], 2]]), paint, ductNear);
  for (const way of [bottom, roof]) for (let i = 0; i < 3; i++) kit.face(shape([way[i], way[i + 1], [way[i + 1][0], way[i + 1][1] + 0.9], [way[i][0], way[i][1] + 0.9]]), cut, duct, 1.95);
  kit.lid(ductNear, [0, 6, -34]);

  // --- motor, battery ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [cap, capNear] = [piece('haube', [0, 40, 12], deck), piece('haube', [0, 40, -26], deck)];
  kit.halves([[TOP, 13], [25, 13], [29, 11.6], [31, 8], [31.4, 0.01], [30.4, 0.01], [30, 7.6], [28.2, 10.8], [24.6, 12], [TOP, 12]], hood, cap, capNear, cut, 36, 'y');
  for (let i = 0; i < 6; i++) for (const [g, s] of [[cap, 1], [capNear, -1]] as const) kit.box([1.1, 6, 0.6], frame, g, [-8 + i * 3.2, 21.5, s * Math.sqrt(13.1 ** 2 - (-8 + i * 3.2) ** 2)], 0.2);
  kit.lid(capNear, [0, 6, -34]);
  const motor = piece('motor', [0, 26, 0], deck);
  kit.turned('y', [[TOP, 0.01], [TOP, 9], [TOP + 1, 9], [TOP + 1, 0.01]], steelDark, motor, [0, 0, 0], 32);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * Math.PI;
    kit.box([3.4, 6.4, 1.9], steelDark, motor, [Math.cos(a) * 7.4, 21, Math.sin(a) * 7.4], 0.3, [0, -a, 0]);
    kit.box([2, 7.6, 3.6], copper, motor, [Math.cos(a) * 7.6, 21, Math.sin(a) * 7.6], 0.8, [0, -a, 0]);
  }
  const rotor = piece('motor', [0, 26, 0], deck);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 2 * Math.PI;
    kit.box([1.4, 6.4, 3.2], i % 2 ? steel : black, rotor, [Math.cos(a) * 4.2, 21, Math.sin(a) * 4.2], 0.2, [0, -a, 0]);
  }
  kit.bar('y', 3.7, 6.2, steelDark, rotor, [0, 21, 0], 24);
  kit.bar('y', 1.1, 24, chrome, rotor, [0, 16, 0], 20);
  kit.box([3, 0.5, 0.9], orange, rotor, [0.8, 28, 0], 0.2);
  const battery = piece('akku', [-14, 26, 0], deck);
  kit.box([12, 9.5, 19], box, battery, [-19.4, 20.6, 0], 1.6);
  for (const x of [-22.2, -16.6]) for (let k = 0; k < 4; k++) {
    kit.bar('y', 1.9, 6.8, cell, battery, [x, 20.4, -6.6 + 4.4 * k], 18);
    kit.bar('y', 0.7, 0.5, chrome, battery, [x, 24, -6.6 + 4.4 * k], 12);
  }

  // --- blade --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const knife = piece('messer', [0, -2, 0], deck);
  kit.box([2 * BLADE.r - 0.4, 0.5, 4.6], bladeSteel, knife, [0, BASE, 0], 0.15);
  kit.bar('y', 2.4, 1.4, steelDark, knife, [0, BASE - 0.6, 0], 6);
  kit.bar('y', 3, 0.8, steelDark, knife, [0, BASE + 0.6, 0], 24);
  const wings = piece('fluegel', [0, -2, 0], deck);
  const flat = piece('messer', [0, -2, 0], deck);
  for (const s of [-1, 1]) {
    // It turns so that this side comes first.
    kit.loft([[s * BLADE.sharp, BASE + 0.26, s * -2.2], [s * (BLADE.r - 0.1), BASE + 0.26, s * -2.2]].map(([x, y, z]): P3[] => [[x, y, z], [x, BASE - 0.24, z + s * -1.5]]), sharp, knife);
    kit.loft([[s * BLADE.sharp, 0, 0], [s * (BLADE.r - 0.1), 0, 0]].map(([x]): P3[] => [[x, BASE - 0.24, s * -3.7], [x, BASE - 0.28, s * -2]]), sharp, knife);
    const wing = [[2.2, 0.1], [3.2, 0.5], [4.4, 1.6], [5.4, 3.2]];
    for (const up of [0, 0.35]) kit.loft([8, BLADE.r - 0.4].map((x): P3[] => wing.map(([z, y]): P3 => [s * x, BASE + y + up, s * (z - 0.4 * up)])), wingSteel, wings);
    kit.loft([[5.4, 3.2], [5.26, 3.55]].map(([z, y]): P3[] => [[s * 8, BASE + y, s * z], [s * (BLADE.r - 0.4), BASE + y, s * z]]), wingSteel, wings);
    for (const x of [8, BLADE.r - 0.4]) kit.loft(wing.map(([z, y]): P3[] => [[s * x, BASE + y, s * z], [s * x, BASE + y + 0.35, s * (z - 0.14)]]), wingSteel, wings);
  }
  wingSteel.side = sharp.side = DoubleSide;
  kit.bar('y', 1, 0.3, steel, flat, [0, BASE - 1.5, 0], 16);

  // --- bag ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const bag = piece(null, [0, 0, 0], deck);
  const [sack, sackNear] = [piece('korb', [40, 10, 26], bag), piece('korb', [40, 10, -26], bag)];
  const [mid, high] = [(BAG.y0 + BAG.y1) / 2, (BAG.y1 - BAG.y0) / 2];
  /** Half of a rounded square, from the bottom up. */
  const ring = (x: number, s: number, side: number, out = 0): P3[] => {
    const [h, w, c] = [high * s + out, BAG.z * s + out, 6 * s];
    const bend = (cy: number, from: number): P3[] => Array.from({ length: 5 }, (_, i) => {
      const a = from + ((Math.PI / 2) * i) / 4;
      return [x, cy + c * Math.sin(a), side * (w - c + c * Math.cos(a))];
    });
    return [[x, mid - h, 0], ...bend(mid - h + c, -Math.PI / 2), ...bend(mid + h - c, 0), [x, mid + h, 0]];
  };
  const along: P2[] = [[BAG.x0, 1], [BAG.x0 + 20, 1.02], [BAG.x1 - 6, 1], [BAG.x1 - 1.5, 0.95], [BAG.x1, 0.86], [BAG.x1 + 0.1, 0.01]];
  for (const [g, side] of [[sack, 1], [sackNear, -1]] as const) {
    kit.loft(along.map(([x, s]) => ring(x, s, side)), cloth, g);
    for (const x of [BAG.x0, BAG.x0 + 15, BAG.x0 + 30, BAG.x1 - 5]) {
      const [a, b] = [ring(x, 1.02, side, 0.3), ring(x + 1.6, 1.02, side, 0.3)];
      kit.loft([a, b], hood, g);
    }
  }
  const outline: P2[] = [...along.slice(0, 5).map(([x, s]): P2 => [x, mid - high * s]), ...along.slice(0, 5).reverse().map(([x, s]): P2 => [x, mid + high * s])];
  const inner: P2[] = outline.map(([x, y]): P2 => [x > BAG.x1 - 3 ? x - 0.9 : x, y > mid ? y - 0.8 : y + 0.8]);
  for (let i = 0; i < outline.length - 1; i++) kit.face(shape([outline[i], outline[i + 1], inner[i + 1], inner[i]]), cut, sack, -0.05);
  kit.lid(sackNear, [0, 6, -34]);

  // --- wheels, handle -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const wheels = WHEELS.flatMap(({ x, r }) => [1, -1].map((side) => {
    const g = piece('rad', [x < 0 ? -12 : 12, -2, side * 30], mower);
    kit.add(new TorusGeometry(r - 1.5, 1.5, 12, 36), tyre, g).scale.z = 1.5;
    kit.bar('z', r - 1.8, 2.6, rim, g, [0, 0, 0], 30);
    kit.bar('z', 1.6, 4.6, steelDark, g, [0, 0, 0], 16);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * Math.PI;
      kit.bar('z', (r - 1.8) * 0.2, 2.8, tyre, g, [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0], 12);
    }
    if (side < 0) kit.lid(g, [0, 0, -30]);
    return { g, x, r, z: side * 27 };
  }));
  const [handle, handleNear] = [piece('griff', [16, 26, 0], deck), piece('griff', [16, 26, 0], deck)];
  const [low, end]: P2[] = [[21, 15], [80, 84]];
  for (const s of [-1, 1]) {
    const g = s < 0 ? handleNear : handle;
    kit.rod([low[0], low[1], s * 24.6], [end[0], end[1], s * 21], 1.25, steelDark, g, 16);
    kit.bar('z', 2, 3, black, g, [low[0], low[1], s * 24.4], 16);
    kit.ball(1.25, steelDark, g, [end[0], end[1], s * 21]);
  }
  for (const [group, s] of [[handle, 1], [handleNear, -1]] as const) {
    kit.bar('z', 1.25, 21, steelDark, group, [end[0], end[1], s * 10.5], 16);
    kit.bar('z', 1.9, 17, grip, group, [end[0], end[1], s * 8.5], 20);
  }
  kit.box([7, 5, 6], grip, handle, [64, 66, 20.6], 1.4, [0, 0, 0.86]);
  kit.lid(handleNear, [0, 6, -34]);
  const bar = piece('buegel', [22, 34, 0], deck);
  kit.bar('z', 1.8, 0.2, palette.cut, handle, [end[0], end[1], 0], 20);
  kit.bar('z', 0.56, 0.2, palette.cut, bar, [15.4, 0, 0], 12);
  const barNear = piece('buegel', [22, 34, 0], deck);
  for (const [group, s] of [[bar, 1], [barNear, -1]] as const) {
    kit.rod([0, 0, s * 19.2], [15.4, 0, s * 18], 0.6, orange, group, 12);
    kit.bar('z', 0.6, 18, orange, group, [15.4, 0, s * 9], 12);
    kit.ball(0.6, orange, group, [15.4, 0, s * 18]);
  }
  kit.lid(barNear, [0, 6, -34]);

  kit.bake();

  // --- grass --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const lawn = piece('gras', [0, -14, 0]);
  const instanced = (g: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent = lawn): InstancedMesh => {
    const m = moving(new InstancedMesh(g, material, count));
    m.frustumCulled = m.castShadow = false;
    m.receiveShadow = true;
    m.raycast = () => {};
    parent.add(m);
    return m;
  };
  const tall = instanced(strip([[0, 0.9, 0.42], [0.55, 0.85, 0.85], [1, 0.01, 1.12]]), blade, LEAVES);
  const short = instanced(strip([[0, 0.9, 0.5], [1, 0.82, 1.18]]), blade, LEAVES);
  const loose = instanced(strip([[0, 0.8, 0.8], [0.6, 0.75, 1], [1, 0.05, 1.1]]), blade, LYING);
  const flying = instanced(strip([[0, 0.9, 0.9], [0.6, 0.85, 1.05], [1, 0.05, 1.15]]), blade, FLYING, deck);
  const tint = new Color();
  for (const [m, n] of [[tall, LEAVES], [short, LEAVES], [loose, LYING], [flying, FLYING]] as const)
    for (let i = 0; i < n; i++) m.setColorAt(i, tint.set(GREENS[Math.floor(chance(i, 7) * GREENS.length)]).multiplyScalar(mix(0.85, 1.15, chance(i, 8))));
  // Something to tap: the lawn itself is far too fine for a finger.
  const touch = moving(new Mesh(new BufferGeometry().setFromPoints([[LAWN.x0, LAWN.far], [LAWN.x1, LAWN.far], [LAWN.x0, 0], [LAWN.x1, 0]].map(([x, z]) => new Vector3(x, 1.5, z))).setIndex([0, 1, 2, 1, 3, 2]), turf));
  touch.geometry.computeVertexNormals();
  touch.castShadow = false;
  lawn.add(touch);

  const petals = shape(Array.from({ length: 24 }, (_, i): P2 => {
    const [a, r] = [(i / 24) * 2 * Math.PI, i % 2 ? 1.75 : 1.15];
    return [Math.cos(a) * r, Math.sin(a) * r];
  }));
  const flowers = piece('blume', [0, -14, 0]);
  const flowerWhite = palette.solid('#FBFAF3', 0.7, 0, { side: DoubleSide });
  const flowerGold = palette.solid('#F2B728', 0.7);
  const [white, gold] = [kit.face(petals, flowerWhite, flowers), kit.ball(0.62, flowerGold, flowers, [0, 0, 0], [1, 0.6, 1])].map((m, i) => {
    flowers.remove(m);
    const g = i ? m.geometry : m.geometry.rotateX(-Math.PI / 2);
    const all = moving(new InstancedMesh(g, m.material as MeshPhysicalMaterial, DAISIES));
    all.frustumCulled = all.castShadow = false;
    flowers.add(all);
    return all;
  });
  /** Leaves that carry a flower: well spread, long ones. */
  const stems = Array.from({ length: DAISIES }, (_, k) => {
    const first = Math.floor((k / DAISIES) * LEAVES + 40 * chance(k, 3));
    let best = first;
    for (let i = first; i < first + 60; i++) if (start.full[i % LEAVES] > start.full[best % LEAVES]) best = i;
    return best % LEAVES;
  });

  // --- what lies in the bag -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [NX, NZ, NY] = [26, 9, 7];
  const pile = piece('schnittgut', [40, 10, 0], bag);
  const mound = new BufferGeometry();
  const total = (NX + 1) * (NZ + 1) + (NX + 1) * (NY + 1);
  mound.setAttribute('position', new BufferAttribute(new Float32Array(total * 3), 3));
  mound.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: total }, (_, i) => {
    tint.set(GREENS[Math.floor(chance(i, 4) * GREENS.length)]).multiplyScalar(mix(0.5, 1.1, chance(i, 6)));
    return [tint.r, tint.g, tint.b];
  }).flat()), 3));
  const order: number[] = [];
  const grid = (from: number, rows: number, flip: boolean): void => {
    for (let k = 0; k < rows; k++)
      for (let i = 0; i < NX; i++) {
        const [a, b, c, d] = [from + k * (NX + 1) + i, from + k * (NX + 1) + i + 1, from + (k + 1) * (NX + 1) + i, from + (k + 1) * (NX + 1) + i + 1];
        order.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
      }
  };
  grid(0, NZ, false);
  grid((NX + 1) * (NZ + 1), NY, true);
  mound.setIndex(order);
  const hill = moving(new Mesh(mound, hay));
  hill.frustumCulled = false;
  pile.add(hill);
  function heapUp(litres: number): void {
    const at = mound.getAttribute('position') as BufferAttribute;
    const x = (i: number): number => mix(BAG.x0 + 0.6, BAG.x1 - 1.4, i / NX);
    const y = (i: number, z: number, k: number): number => heapAt(x(i), z, litres) + (litres > 0.2 ? 0.7 * (chance(i + 31 * k, 2) - 0.5) : 0);
    for (let k = 0; k <= NZ; k++) for (let i = 0; i <= NX; i++) at.setXYZ(k * (NX + 1) + i, x(i), y(i, mix(0, BAG.z - 0.8, k / NZ), k), mix(0, BAG.z - 0.8, k / NZ));
    for (let k = 0; k <= NY; k++) for (let i = 0; i <= NX; i++) at.setXYZ((NX + 1) * (NZ + 1) + k * (NX + 1) + i, x(i), mix(BAG.y0 + 0.8, y(i, 0, 0), k / NY), 0);
    at.needsUpdate = true;
    mound.computeVertexNormals();
    hill.visible = litres > 0.05;
  }
  const wind = new Specks(AIR, '#FFFFFF', '#BFE4F2', 0.4);
  const breeze = piece(null, [0, 0, 0], deck);
  breeze.add(wind.points);
  /** The leaf that is followed on the ride. */
  const chosen = instanced(strip([[0, 1.3, 0.8], [0.55, 1.25, 1.1], [1, 0.01, 1.3]]), palette.solid('#C8E86A', 0.6, 0, { vertexColors: true }), 1);

  let state = start;
  let rider: Mower | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let piled = -1;
  let barAt = 0;
  /** How much of the near half of the lawn stands right now. */
  let grown = 1;
  let rested = false;

  /** Writes one leaf straight into the list: where it stands, how long it is, how far it leans, to which side, how wide. */
  function write(m: InstancedMesh, i: number, x: number, y: number, z: number, long: number, lean: number, side: number, wide = 1): void {
    const a = m.instanceMatrix.array;
    const [dx, dz, up, over] = [Math.cos(side), Math.sin(side), Math.cos(lean), Math.sin(lean)];
    const bend = Math.max(0.02, 0.55 * lean) * long;
    const o = 16 * i;
    a[o] = -dz * wide;
    a[o + 1] = 0;
    a[o + 2] = dx * wide;
    a[o + 4] = long * over * dx;
    a[o + 5] = long * up;
    a[o + 6] = long * over * dz;
    a[o + 8] = bend * up * dx;
    a[o + 9] = -bend * over;
    a[o + 10] = bend * up * dz;
    a[o + 12] = x;
    a[o + 13] = y;
    a[o + 14] = z;
    a[o + 15] = 1;
  }
  const hide = (m: InstancedMesh, i: number): void => write(m, i, 0, -50, 0, 0.001, 0, 0, 0.001);

  function drawLawn(): void {
    const { x, z, full, long, lean, side } = state;
    // The near half of the lawn sinks away when everything is cut open.
    const near = clamp(1 - phases.cut * 1.6 + phases.apart * 2);
    for (let i = 0; i < LEAVES; i++) {
      // Whole leaves have a point, cut ones a blunt end.
      const whole = long[i] > full[i] - 0.01 && full[i] > 6;
      const size = z[i] > -0.4 ? 1 : near;
      if (size < 0.02) {
        hide(tall, i);
        hide(short, i);
        continue;
      }
      write(whole ? tall : short, i, x[i], 0, z[i], long[i] * size, lean[i], side[i]);
      hide(whole ? short : tall, i);
    }
    grown = near;
    stems.forEach((i, k) => {
      const size = clamp((long[i] / full[i] - 0.9) * 10) * (z[i] > -0.4 ? 1 : near);
      const [px, py, pz] = [x[i] + long[i] * Math.sin(lean[i]) * Math.cos(side[i]), long[i] * Math.cos(lean[i]) + 0.2, z[i] + long[i] * Math.sin(lean[i]) * Math.sin(side[i])];
      for (const [m, up] of [[white, 0], [gold, 0.25]] as const) {
        const a = m.instanceMatrix.array;
        a.fill(0, 16 * k, 16 * k + 16);
        a[16 * k] = a[16 * k + 5] = a[16 * k + 10] = Math.max(0.001, size);
        a.set([px, py + up, pz, 1], 16 * k + 12);
      }
    });
    for (const m of [tall, short, white, gold]) m.instanceMatrix.needsUpdate = true;
    state.touched = false;
  }

  function drawFlying(): void {
    state.bits.forEach((b, i) => {
      if (!b.state) return hide(flying, i);
      const tumble = state.time * 9 + b.seed * 40;
      write(flying, i, b.x, b.y + BASE - 4.4, b.z, b.long * 0.8, 1.2 + 0.5 * Math.sin(tumble), b.state === 1 ? b.a - Math.PI / 2 + 0.4 * Math.sin(tumble) : tumble, 1);
    });
    flying.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < LYING; i++) {
      const l = state.lying[i];
      if (!l || (l[1] < 0 && phases.cut > 0.5 && phases.apart < 0.3)) hide(loose, i);
      else write(loose, i, l[0], state.height * mix(0.55, 1.05, chance(Math.round(l[0] * 31), 3)), l[1], l[2] * 0.9, 1.45, l[0] * 7 + l[1] * 3, 1.1);
    }
    loose.instanceMatrix.needsUpdate = true;
    const strong = phases.cut > 0.2 && phases.apart < 0.02 ? state.lift : 0;
    const p = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < AIR; i++) {
      const t = fract((riding === null ? state.time * 0.34 : riding * 4) + chance(i, 1));
      const [r0, a0] = [mix(6, 21, Math.sqrt(chance(i, 2))), chance(i, 3) * 2 * Math.PI];
      const turns = DECK.exit - 2 * Math.PI;
      let alpha = 0.7;
      if (t < 0.55) {
        const u = t / 0.55;
        const a = mix(a0, turns, u);
        const r = mix(r0, R - 3 - 3 * chance(i, 4), smooth(0, 0.6, u));
        Object.assign(p, { x: r * Math.cos(a), z: r * Math.sin(a), y: mix(-3, mix(7, 13, chance(i, 5)), smooth(0, 0.4, u)) + 1 });
        alpha *= smooth(0, 0.12, u);
      } else if (t < 0.7) channel((t - 0.55) / 0.15, chance(i, 6) - 0.5, p);
      else {
        const u = (t - 0.7) / 0.3;
        // Air passes through the cloth, grass does not.
        channel(1, chance(i, 6) - 0.5, p);
        p.x += 34 * u * mix(0.4, 1.2, chance(i, 7));
        p.y += mix(-8, 26, chance(i, 8)) * u;
        p.z += 12 * u * (chance(i, 9) - 0.3);
        alpha *= 1 - u;
      }
      wind.put(i, p.x, p.y, p.z, 1.5, strong * alpha);
    }
    wind.done();
  }

  function arrange(): void {
    for (const g of [ground, groundNear, paving, pavingNear, lawn, flowers]) kit.put(g, 0, 0);
    kit.put(mower, state.at, 0);
    kit.put(deck, 0, state.height - BASE);
    for (const g of [house, houseNear, duct, ductNear, cap, capNear, motor, battery, handle, handleNear, sack, sackNear, pile, breeze]) kit.put(g, 0, 0);
    for (const g of [rotor, knife, wings, flat]) {
      kit.put(g, 0, 0);
      g.rotation.y = -state.angle;
    }
    wings.visible = state.wings;
    // While it is emptied, the bag goes up and tips backwards.
    const lift = state.emptying ? Math.sin(Math.PI * clamp(state.bag / Math.max(1, emptiedFrom))) : 0;
    kit.put(bag, 10 * lift, 9 * lift, 0, 0);
    for (const { g, x, r, z } of wheels) kit.put(g, x, r, z, (WAY.from - state.at) / r);
    for (const g of [bar, barNear]) kit.put(g, 67.6, 69.4, 0, mix(0.35, 0.865, barAt));
    kit.setPhases(phases);
    if (state.bag !== piled) {
      piled = state.bag;
      heapUp(piled);
    }
    if (state.touched || grown !== clamp(1 - phases.cut * 1.6 + phases.apart * 2)) drawLawn();
    drawFlying();
    chosen.visible = riding !== null;
  }
  let emptiedFrom = 1;

  function step(dt: number): boolean {
    if (riding !== null) return false;
    const want = state.on ? 1 : 0;
    barAt = Math.abs(want - barAt) < dt * 5 ? want : barAt + Math.sign(want - barAt) * dt * 5;
    state.step(dt);
    if (state.calm && barAt === want) {
      if (rested) return false;
      rested = true;
    } else rested = false;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const hit = Math.atan2(RIDE.leaf.z, -Math.sqrt(18 ** 2 - RIDE.leaf.z ** 2));
  const leanAt = (s: number): number => {
    // The housing pushes it over first, then the wind stands it up.
    const push = smooth(0.1, 0.17, s) * 0.35;
    return (RIDE.leaf.lean + push) * (1 - smooth(RIDE.stands, RIDE.stands + 0.09, s));
  };
  function leafAt(s: number, target: Vector3): Vector3 {
    const { leaf } = RIDE;
    if (s < RIDE.cut) {
      const lean = leanAt(s);
      return target.set(leaf.x - leaf.long * Math.sin(lean), leaf.long * Math.cos(lean), leaf.z);
    }
    const base = rideAt(s);
    if (s < RIDE.out) {
      const u = (s - RIDE.cut) / (RIDE.out - RIDE.cut);
      const a = mix(hit, DECK.exit - 2 * Math.PI, u);
      const r = mix(18, R * 0.86, smooth(0, 0.4, u));
      return target.set(base + r * Math.cos(a), mix(leaf.long, 8, smooth(0, 0.6, u)), r * Math.sin(a));
    }
    if (s < RIDE.bag) {
      channel((s - RIDE.out) / (RIDE.bag - RIDE.out), 0, target);
      target.x += base;
      return target;
    }
    const u = (s - RIDE.bag) / (1 - RIDE.bag);
    const x = mix(BAG.x0 + 1, BAG.x0 + 30, u);
    return target.set(base + x, mix(24, heapAt(x, 6, ROOM * 0.4) + 1.6, u * u) + 7 * u * (1 - u), mix(12, 5, u));
  }

  return {
    root,
    home: { direction: [-1.7, 3.1, -9], target: [16 * SCALE, 21 * SCALE, 0], size: [244 * SCALE, 104 * SCALE], apartZoom: 0.12, apartShift: [0, 0.1, 0], cutZoom: -0.42, cutShift: [41 * SCALE, -7 * SCALE, 0] },
    footprint: [112 * SCALE, 42 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      state.on = on;
      rested = false;
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'schieben') state.goal = mix(WAY.from, WAY.to, clamp(value));
      if (control === 'hoehe') state.wantHeight = mix(CUT.low, CUT.high, clamp(value));
      if (control === 'wachsen' && value) state.grow();
      if (control === 'korb' && value && state.bag > 0) {
        emptiedFrom = state.bag;
        state.empty();
      }
      rested = false;
    },
    value: (control) => (control === 'schieben' ? (WAY.from - state.at) / (WAY.from - WAY.to) : control === 'hoehe' ? (state.height - CUT.low) / (CUT.high - CUT.low) : 0),
    step,
    setExperiment(on) {
      state.trouble(on);
      rested = false;
    },
    // Cut open, the camera is close and goes along with the mower.
    around: () => ({ rise: 0, dark: 0, along: [riding === null ? (state.at - WAY.from) * SCALE * phases.cut * (1 - phases.apart) : 0, 0, 0] }),
    pathAt: (s, target) => leafAt(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) state = start;
      else {
        rider ??= new Mower();
        state = rider;
        state.settle(rideAt(s));
        state.angle = hit + (RIDE.cut - s) * 2 * Math.PI * 7;
        state.bag = ROOM * 0.4;
        state.time = s * 9;
        state.bits.forEach((b, i) => {
          b.state = 0;
          if (s < 0.2 || i > 70) return;
          if (i < 46) {
            const a = b.seed * 2 * Math.PI - s * 26;
            const r = R - 3 - 5 * chance(i, 3);
            Object.assign(b, { state: 1, a, r, y: mix(6, 13, chance(i, 4)), x: r * Math.cos(a), z: r * Math.sin(a), long: 6 });
          } else {
            b.state = 2;
            b.long = 6;
            channel(fract(b.seed + s * 7), chance(i, 5) - 0.5, b);
          }
        });
        const lean = leanAt(s);
        write(chosen, 0, RIDE.leaf.x, 0, RIDE.leaf.z, s < RIDE.cut ? RIDE.leaf.long : state.height, s < RIDE.cut ? lean : 0.05, Math.PI);
        chosen.instanceMatrix.needsUpdate = true;
      }
      state.touched = true;
      riding = s;
      rested = false;
      arrange();
    },
  };
}
