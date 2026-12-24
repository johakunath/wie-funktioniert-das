import { BoxGeometry, CatmullRomCurve3, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, Track, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { DIRECTIONS, HOUSES, POLES, RATED, SECOND, TEETH, TURN, calm, drive, fresh, lamp, power, slideAt, step as advance, train, wake, windAt, wish, type Mill, type Wish } from './motion';

const SCALE = 0.2; // one metre of the head
const HUB = 10.4; // height of the big shaft. Tower and blades are far too short, so that the inside can be seen
const BLADE = 8.2;
const NOSE = 4.7; // the rotor sits in front of the head
const FAST = 0.8; // the quick shaft runs this much higher
const FOOT = -1.95; // the head stands here on the tower
const MODULE = 0.048;

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const white = palette.shell('#EEF0EC', 0.4, 0, { clearcoat: 0.5 });
  const inner = palette.shell('#D9DDD8', 0.7);
  const spinner = palette.early(palette.shell('#EEF0EC', 0.35, 0, { clearcoat: 0.5 }));
  const wing = palette.solid('#F1F2EE', 0.35, 0, { side: 2, clearcoat: 0.5 });
  const cast = palette.solid('#4F6B74', 0.6, 0.2);
  const green = palette.solid('#3F7D74', 0.5, 0.1, { clearcoat: 0.4 });
  const brass = palette.solid('#C99A3F', 0.35, 0.8);
  const amber = palette.solid('#E9A92F', 0.45, 0.2);
  const copper = palette.solid('#C27540', 0.4, 0.6, { emissive: '#FFB640', emissiveIntensity: 0 });
  const [north, south] = [palette.solid('#F3EFE2', 0.4, 0.1), palette.solid('#2E4A66', 0.4, 0.1)];
  const rubber = palette.solid('#2B2F31', 0.8);
  const meadow = palette.solid('#86A65C', 0.95);
  const soil = palette.solid('#8F7657', 0.95);
  const wall = palette.solid('#EADFC8', 0.8);
  const tiles = palette.solid('#A65F43', 0.8);
  const leaf = palette.solid('#5E8A4A', 0.95);
  const bark = palette.solid('#75583C', 0.9);

  // --- shapes in the plane across the shaft: [z, y] becomes a plate whose axis is x ------------------------------------------------------------
  const across = (outline: Corner[], deep: number, material: MeshPhysicalMaterial, parent: Object3D, at: P3, ...gaps: Corner[][]): void => {
    kit.add(new ExtrudeGeometry(shape(outline, ...gaps), { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2).rotateY(-Math.PI / 2), material, parent, at);
  };
  /** Points round a circle, anticlockwise, `from` and `to` as angles in that plane. */
  const arc = (r: number, n: number, from = 0, to = 2 * Math.PI): Corner[] => Array.from({ length: n }, (_, i): Corner => {
    const a = from + (i / (to - from > 6.28 ? n : n - 1)) * (to - from);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  /** A toothed outline with a tooth at angle 0. */
  const teeth = (n: number, r: number, tall: number, from = 0, to = 2 * Math.PI): Corner[] => {
    const count = Math.round(((to - from) / (2 * Math.PI)) * n * 6);
    return Array.from({ length: count + (to - from > 6.28 ? 0 : 1) }, (_, i): Corner => {
      const a = from + (i / count) * (to - from);
      const q = r + tall * (smooth(0.15, 0.85, 0.5 + 0.5 * Math.cos(n * a)) * 2 - 1);
      return [q * Math.cos(a), q * Math.sin(a)];
    });
  };
  const holes = (n: number, at: number, r: number): Corner[][] => Array.from({ length: n }, (_, i) => arc(r, 16).map(([x, y]): Corner => [x + at * Math.cos((i / n) * 2 * Math.PI), y + at * Math.sin((i / n) * 2 * Math.PI)]).reverse());
  const radius = (n: number): number => (n * MODULE) / 2;

  // --- meadow, houses, cable ----------------------------------------------------------------------------------------------------------------------
  const ground = kit.piece('wiese');
  kit.turned('y', [[0.36, 10.5], [0.46, 10.44], [0.5, 10.3], [0.5, 0]], meadow, ground, [0, 0, 0], 90);
  kit.turned('y', [[0, 0], [0, 10.3], [0.36, 10.5]], soil, ground, [0, 0, 0], 90);
  for (const [x, z, s] of [[1.2, 8.2, 1.1], [-0.4, 8.9, 0.8], [-5.4, -6.6, 0.75]]) {
    kit.bar('y', 0.1 * s, 0.9 * s, bark, ground, [x, 0.5 + 0.4 * s, z], 10);
    for (const [a, b, c, r] of [[0, 1.4, 0, 0.62], [0.32, 1.1, 0.1, 0.44], [-0.3, 1.15, -0.1, 0.45]]) kit.add(new IcosahedronGeometry(r * s, 2), leaf, ground, [x + a * s, 0.5 + b * s, z + c * s]);
  }
  const places = Array.from({ length: HOUSES }, (_, i): [number, number] => {
    const [a, r] = [Math.PI * (1.12 - 0.17 * (i >> 1)) - 0.09 * (i % 2), i % 2 ? 9 : 6.9];
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const windows = places.map(([x, z], i) => {
    const house = kit.piece('haus');
    const pane = palette.solid('#3A4A50', 0.25, 0, { emissive: '#FFB53A', emissiveIntensity: 0, clearcoat: 1 });
    kit.box([1.3, 0.9, 1], wall, house, [0, 0.45, 0], 0.01);
    kit.add(new ExtrudeGeometry(shape([[-0.64, 0], [0.64, 0], [0, 0.6]]), { depth: 1.46, bevelEnabled: false }).translate(0, 0, -0.73).rotateY(Math.PI / 2), tiles, house, [0, 0.88, 0]);
    for (const dx of [-0.36, 0.36]) kit.box([0.34, 0.38, 0.05], pane, house, [dx, 0.5, -0.5], 0.01);
    for (const s of [-1, 1]) kit.box([0.05, 0.38, 0.4], pane, house, [s * 0.65, 0.5, 0], 0.01);
    kit.box([0.17, 0.4, 0.17], tiles, house, [0.35, 1.35, 0.2], 0.01);
    kit.put(house, x, 0.5, z);
    // The front looks at the viewer, a little different each time.
    house.rotation.y = -0.25 + 0.17 * (i % 3);
    return pane;
  });

  // --- tower --------------------------------------------------------------------------------------------------------------------------------------------
  const [tower, towerNear] = [kit.piece('turm', [0, 1.4, 0]), kit.piece('turm', [-3.4, 0.6, -4])];
  const TOP = HUB + FOOT;
  const wide = (y: number): number => mix(1.75, 1.22, (y - 0.5) / (TOP - 0.5));
  kit.halves([[0.5, 1.75], [TOP, 1.22], [TOP, 1.1], [0.5, 1.63]], white, tower, towerNear, cut, 48, 'y');
  for (const y of [3.1, 5.8]) {
    kit.halves([[y, wide(y) + 0.02], [y + 0.1, wide(y) + 0.02], [y + 0.1, wide(y) - 0.02], [y, wide(y) - 0.02]], inner, tower, towerNear, null, 48, 'y');
    kit.add(new ExtrudeGeometry(shape([[-wide(y) + 0.12, 0], ...arc(wide(y) - 0.12, 24, 0, Math.PI)], arc(0.24, 16).map(([a, b]): Corner => [a, b + 0.42]).reverse()), { depth: 0.07, bevelEnabled: false }).rotateX(Math.PI / 2), steelDark, tower, [0, y, 0]);
  }
  for (const x of [-0.95, -0.55]) kit.bar('y', 0.03, TOP - 1.2, steel, tower, [x, (TOP + 0.9) / 2, 0.62], 8);
  for (let y = 0.8; y < TOP - 0.3; y += 0.32) kit.bar('x', 0.022, 0.4, steel, tower, [-0.75, y, 0.62], 6);
  // A door on the side of the viewer, with steps.
  const door = new Group();
  door.rotation.y = 0.35;
  towerNear.add(door);
  kit.box([0.8, 1.5, 0.12], green, door, [0, 1.45, -1.68], 0.03);
  for (let i = 0; i < 3; i++) kit.box([0.9, 0.1, 0.28], steelDark, door, [0, 0.55 + 0.1 * i, -2.45 + 0.24 * i], 0.01);
  kit.lid(towerNear, [0, 0, -2.4]);
  const trafo = kit.piece('trafo', [2.6, 0, -2.4]);
  kit.box([0.85, 1.05, 0.7], green, trafo, [0.62, 1.05, 0.55], 0.03);
  for (let i = 0; i < 6; i++) kit.box([0.06, 0.8, 0.12], steelDark, trafo, [0.32 + 0.12 * i, 1.02, 0.16], 0);

  // --- the turning seat of the head --------------------------------------------------------------------------------------------------------------------------
  const crown = kit.piece('drehkranz', [0, 2.2, 0]);
  const CROWN = 1.24;
  const crownTeeth = teeth(TEETH.crown, CROWN, 0.03).map(([a, b]): Corner => [a, b]);
  kit.add(new ExtrudeGeometry(shape(crownTeeth, arc(1.02, 48).reverse()), { depth: 0.16, bevelEnabled: false }).rotateX(-Math.PI / 2), steelDark, crown, [0, TOP, 0]);

  // --- head: everything in here turns into the wind ---------------------------------------------------------------------------------------------------------------
  const head = kit.piece(null, [0, 3, 0]);
  kit.put(head, 0, HUB, 0);
  const [FRONT, REAR] = [3.75, -5.3];
  const outline = (x: number): [number, number, number] => {
    // top, bottom, half width
    const [f, r] = [smooth(FRONT, FRONT - 1, x), smooth(REAR, REAR + 1, x)];
    return [mix(1.05, 2.05, f) * mix(0.8, 1, r), -mix(1.05, 2.12, f) * mix(0.6, 1, r), mix(1.05, 1.8, f) * mix(0.78, 1, r)];
  };
  const SKIN = 0.1;
  const xs = [FRONT, 3.5, 3.2, 2.8, 2.4, 1.6, 0.8, 0, -1.2, -2.4, -3.4, -4, -4.5, -4.9, -5.15, REAR];
  /** Half a skin round the x axis, on the far (1) or near (-1) side. */
  const skin = (side: number, by: number, material: MeshPhysicalMaterial, parent: Object3D): void => {
    const rows = xs.map((x) => {
      const [t, b, w] = outline(x);
      return Array.from({ length: 17 }, (_, i): P3 => {
        const a = (i / 16) * Math.PI;
        const [c, s] = [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.42, Math.abs(Math.sin(a)) ** 0.42];
        return [x, (t + b) / 2 + c * ((t - b) / 2 - by), side * s * (w - by)];
      });
    });
    kit.loft(rows, material, parent, side > 0 === by > 0);
    // Rear wall and front wall with a round opening for the shaft.
    for (const [i, hole, looks] of [[0, 0.5, 1], [xs.length - 1, 0, -1]] as const) {
      const rim = rows[i].map(([, y, z]): Corner => [z, y]);
      const gap = arc(Math.max(0.001, hole), 17, -Math.PI / 2, Math.PI / 2).map(([a, b]): Corner => [side * a, b]).reverse();
      const flat = shape([...rim, ...gap.reverse()]);
      kit.add(new ExtrudeGeometry(flat, { depth: 0.02, bevelEnabled: false }).rotateY(-Math.PI / 2), material, parent, [xs[i] - looks * by, 0, 0]);
    }
  };
  const [shellFar, shellNear] = [kit.piece('kopf', [-0.5, 4.6, 1.5], head), kit.piece('kopf', [-6.5, 2.2, -4], head)];
  for (const [s, g] of [[1, shellFar], [-1, shellNear]] as const) {
    skin(s, 0, white, g);
    skin(s, SKIN, inner, g);
  }
  // The cut edge: from the shaft over the roof and the tail to the tower, and a short piece in front below.
  const edge = (list: number[], top: boolean, by: number): Corner[] => list.map((x): Corner => [x, outline(x)[top ? 0 : 1] + (top ? -by : by)]);
  const below = xs.filter((x) => x <= -1.2);
  const [roofX, tail] = [xs, [...below].reverse()];
  const strip = (outer: Corner[], inside: Corner[]): void => void kit.face(shape([...outer, ...inside.reverse()]), cut, shellFar, -0.012);
  strip([[FRONT, 0.5], ...edge(roofX, true, 0), ...edge(tail, false, 0), [-1.35, outline(-1.3)[1]]], [[FRONT - SKIN, 0.5], ...edge(roofX, true, SKIN).map(([x, y]): Corner => [clamp(x, REAR + SKIN, FRONT - SKIN), y]), ...edge(tail, false, SKIN).map(([x, y]): Corner => [Math.max(x, REAR + SKIN), y]), [-1.35, outline(-1.3)[1] + SKIN]]);
  const chin = xs.filter((x) => x >= 1.5);
  strip([[FRONT, -0.5], ...edge(chin, false, 0), [1.35, outline(1.4)[1]]], [[FRONT - SKIN, -0.5], ...edge(chin, false, SKIN).map(([x, y]): Corner => [Math.min(x, FRONT - SKIN), y]), [1.35, outline(1.4)[1] + SKIN]]);
  kit.lid(shellNear, [0, 0.6, -2.6]);

  const frame = kit.piece('rahmen', [0, -0.2, 0], head);
  for (const s of [-1, 1]) kit.box([7.3, 0.3, 0.24], cast, frame, [-0.75, -1.5, s * 0.95], 0.03);
  for (const x of [2.7, 1.9, -1.9, -4.2]) kit.box([0.3, 0.26, 2.1], cast, frame, [x, -1.5, 0], 0.03);
  kit.add(new ExtrudeGeometry(shape(arc(1.42, 48), arc(0.8, 40).reverse()), { depth: 0.12, bevelEnabled: false }).rotateX(-Math.PI / 2), cast, frame, [0, -1.72, 0]);
  // Feet under gearbox and generator.
  for (const s of [-1, 1]) {
    kit.box([0.5, 0.8, 0.22], cast, frame, [0.55, -0.98, s * 0.95], 0.03);
    for (const x of [-2.35, -3.65]) kit.box([0.3, 1.05, 0.22], cast, frame, [x, -0.85, s * 0.72], 0.03);
  }
  const DRIVES = [0.32, Math.PI - 0.32, Math.PI + 0.32, -0.32];
  const REACH = CROWN * (1 + TEETH.drive / TEETH.crown);
  const drives = DRIVES.map((a) => {
    const motor = kit.piece('drehmotor', [0, 0.7, a > 0 && a < Math.PI ? 2 : -2.4], head);
    const [x, z] = [REACH * Math.cos(a), -REACH * Math.sin(a)];
    kit.bar('y', 0.2, 0.7, amber, motor, [x, -1.2, z], 24);
    kit.bar('y', 0.23, 0.1, steelDark, motor, [x, -0.82, z], 24);
    kit.bar('y', 0.25, 0.1, steelDark, motor, [x, -1.58, z], 24);
    const wheel = kit.piece('drehmotor', [0, 0.7, a > 0 && a < Math.PI ? 2 : -2.4], head);
    kit.add(new ExtrudeGeometry(shape(teeth(TEETH.drive, (CROWN * TEETH.drive) / TEETH.crown, 0.03)), { depth: 0.2, bevelEnabled: false }).rotateX(-Math.PI / 2), brass, wheel, [0, 0, 0]);
    kit.put(wheel, x, FOOT - 0.02, z);
    return { wheel, a };
  });

  // --- rotor ---------------------------------------------------------------------------------------------------------------------------------------------------------
  const rotor = kit.piece('nabe', [2.4, 0, 0], head);
  kit.put(rotor, NOSE, 0, 0);
  kit.ball(0.62, cast, rotor);
  kit.bar('x', 0.62, 0.2, cast, rotor, [-0.62, 0, 0], 40);
  const cap = kit.piece('nabe', [2.2, 0, 0], rotor);
  kit.turned('x', [[-0.72, 0.98], [-0.3, 1.02], [0.2, 0.98], [0.65, 0.82], [1, 0.56], [1.2, 0.28], [1.27, 0.001]], spinner, cap, [0, 0, 0], 48);
  const SECTION = 22;
  /** Cross-section of a blade: from the trailing edge over the back of the curve, round the nose and back. */
  const airfoil = (fat: number): P2[] => Array.from({ length: SECTION + 1 }, (_, i): P2 => {
    const a = (i / SECTION) * 2 * Math.PI;
    const c = 0.5 + 0.5 * Math.cos(a);
    const half = 5 * fat * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c ** 2 + 0.2843 * c ** 3 - 0.1036 * c ** 4);
    return [c, (a < Math.PI ? 1 : -1) * half + 0.16 * fat * Math.sin(Math.PI * c)];
  });
  const blades = [0, 1, 2].map((k) => {
    const arm = new Group();
    arm.rotation.x = (k * 2 * Math.PI) / 3;
    rotor.add(arm);
    const blade = kit.piece('fluegel', [0, 1.3, 0], arm);
    const rows = Array.from({ length: 30 }, (_, i): P3[] => {
      const t = (i / 29) ** 1.15;
      const y = 0.75 + t * BLADE;
      const round = 1 - smooth(0.03, 0.2, t);
      const long = mix(mix(0.62, 1.25, smooth(0.02, 0.2, t)), 0.3, smooth(0.16, 1, t) ** 0.85) * (1 - 0.75 * smooth(0.965, 1, t));
      const twist = 0.26 * (1 - smooth(0, 0.85, t)) ** 1.4;
      return airfoil(mix(0.36, 0.14, smooth(0.15, 0.8, t))).map(([c, h], j): P3 => {
        // Nose of the section towards -z, its round back away from the wind.
        const a = (j / SECTION) * 2 * Math.PI;
        const [z0, x0] = [mix((c - 0.3) * long, 0.31 * Math.cos(a), round), mix(-h * long, -0.31 * Math.sin(a), round)];
        return [x0 * Math.cos(twist) - z0 * Math.sin(twist), y, z0 * Math.cos(twist) + x0 * Math.sin(twist)];
      });
    });
    kit.loft(rows, wing, blade);
    kit.bar('y', 0.36, 0.16, steelDark, blade, [0, 0.72, 0], 36);
    kit.bar('y', 0.12, 0.3, amber, arm, [0.42, 0.42, 0.18], 16);
    return blade;
  });

  // --- big shaft with the arm for the three planets --------------------------------------------------------------------------------------------------------------------
  const SUN_X = 0.6;
  const shaft = kit.piece('welle', [1.7, 0, 0], head);
  kit.turned('x', [[NOSE - 0.7, 0], [NOSE - 0.7, 0.55], [NOSE - 0.85, 0.55], [NOSE - 0.95, 0.4], [1.5, 0.32], [1.35, 0.36], [1.2, 0.36], [1.2, 0]].reverse() as P2[], steel, shaft, [0, 0, 0], 40);
  // One stripe, so that one sees it turn.
  kit.box([1.2, 0.05, 0.1], amber, shaft, [2.2, 0.35, 0], 0);
  const ORBIT = radius(TEETH.sun) + radius(TEETH.planet);
  const armPlate: Corner[] = Array.from({ length: 72 }, (_, i): Corner => {
    const a = (i / 72) * 2 * Math.PI;
    const r = mix(0.5, 0.92, smooth(0.35, 0.95, 0.5 + 0.5 * Math.cos(3 * a)));
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  across(armPlate, 0.14, steelDark, shaft, [1.1, 0, 0]);
  const bearing = kit.piece('lager', [1.2, 0, 0], head);
  const bearingNear = kit.piece('lager', [1.2, 0, -1.6], head);
  kit.halves([[2.55, 0.74], [3.15, 0.74], [3.15, 0.62], [2.55, 0.62]], cast, bearing, bearingNear, cut, 40);
  kit.lid(bearingNear, [0, 0, -1.6]);
  kit.box([0.6, 0.8, 1.7], cast, bearing, [2.85, -1.05, 0], 0.04);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * Math.PI;
    for (const x of [2.7, 3]) kit.bar('x', 0.11, 0.24, steel, bearing, [x, 0.49 * Math.sin(a), 0.49 * Math.cos(a)], 12);
  }

  // --- gearbox -------------------------------------------------------------------------------------------------------------------------------------------------------------
  const DEEP = 0.5;
  const TALL = 0.036;
  const RING = radius(TEETH.ring);
  const [box, boxNear] = [kit.piece('getriebe', [0.2, 0, 0.9], head), kit.piece('getriebe', [0.2, 0, -2.4], head)];
  for (const [g, from] of [[box, -Math.PI / 2], [boxNear, Math.PI / 2]] as const) {
    // The ring stands still, its teeth look inwards.
    across([...arc(RING + 0.17, 40, from, from + Math.PI), ...teeth(TEETH.ring, RING, TALL, from, from + Math.PI).reverse()], DEEP, steel, g, [SUN_X, 0, 0]);
  }
  for (const s of [-1, 1]) kit.face(shape([[SUN_X - DEEP / 2, s * (RING + 0.05)], [SUN_X + DEEP / 2, s * (RING + 0.05)], [SUN_X + DEEP / 2, s * (RING + 0.17)], [SUN_X - DEEP / 2, s * (RING + 0.17)]]), cut, box, -0.012);
  kit.halves([[-0.9, RING + 0.3], [1, RING + 0.3], [1, RING + 0.17], [-0.9, RING + 0.17]], green, box, boxNear, cut, 48);
  kit.lid(boxNear, [0, 0, -2]);
  const back = kit.piece('getriebe', [-0.5, 0, 0.9], head);
  across([[0, -RING - 0.3], ...arc(RING + 0.3, 40, -Math.PI / 2, Math.PI / 2), [0, 0.2]], 0.08, green, back, [-0.9, 0, 0]);

  const planets = [0, 1, 2].map(() => {
    const wheel = kit.piece('planet', [1, 0, 0], head);
    across(teeth(TEETH.planet, radius(TEETH.planet), TALL), DEEP - 0.04, brass, wheel, [0, 0, 0], ...holes(6, 0.25, 0.07), arc(0.13, 20).reverse());
    kit.bar('x', 0.13, DEEP + 0.3, steelDark, wheel, [0.08, 0, 0], 20);
    // One tooth is marked.
    kit.box([DEEP - 0.02, 0.05, 0.08], black, wheel, [0, 0, 0.34], 0);
    return wheel;
  });
  const middle = kit.piece('sonne', [-0.1, 0, 0], head);
  across(teeth(TEETH.sun, radius(TEETH.sun), TALL), DEEP + 0.06, amber, middle, [SUN_X, 0, 0]);
  kit.bar('x', 0.15, 1.3, steel, middle, [0, 0, 0], 24);
  const WHEEL_X = -0.4;
  const BIG = 0.64;
  across(teeth(TEETH.wheel, BIG, 0.024), 0.34, brass, middle, [WHEEL_X, 0, 0], ...holes(6, 0.4, 0.12));
  const quick = kit.piece('bremse', [-1.1, 0.5, 0], head);
  kit.put(quick, 0, FAST, 0);
  across(teeth(TEETH.pinion, BIG / SECOND, 0.024), 0.4, amber, quick, [WHEEL_X, 0, 0]);
  kit.bar('x', 0.1, 4.6, steel, quick, [-2.4, 0, 0], 20);
  across(arc(0.44, 48), 0.07, steelDark, quick, [-1.35, 0, 0], ...holes(9, 0.3, 0.055));
  kit.bar('x', 0.2, 0.3, amber, quick, [-1.62, 0, 0], 8);
  const caliper = kit.piece('bremse', [-1.1, 1.3, 0], head);
  kit.box([0.34, 0.26, 0.36], amber, caliper, [-1.35, FAST + 0.46, 0], 0.03);

  // --- generator: magnets turn inside, coils stand around --------------------------------------------------------------------------------------------------------------------------------
  const [GX, GL] = [-3, 1.7];
  const [coilFar, coilNear] = [kit.piece('generator', [-1.4, 0, 1.6], head), kit.piece('generator', [-1.4, 0, -3.2], head)];
  for (const g of [coilFar, coilNear]) kit.put(g, GX, FAST, 0);
  kit.halves([[-GL / 2, 1], [GL / 2, 1], [GL / 2, 0.88], [-GL / 2, 0.88]], green, coilFar, coilNear, cut, 48);
  const COILS = 12;
  for (let i = 0; i < COILS; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / COILS) * 2 * Math.PI;
    const g = i < COILS / 2 ? coilFar : coilNear;
    const holder = new Group();
    holder.rotation.x = -a;
    g.add(holder);
    kit.box([GL - 0.34, 0.1, 0.16], steelDark, holder, [0, 0, 0.82], 0.01);
    for (const s of [-1, 1]) kit.box([GL - 0.2, 0.085, 0.13], copper, holder, [0, s * 0.1, 0.8], 0.04);
    for (const s of [-1, 1]) kit.box([0.12, 0.28, 0.13], copper, holder, [s * (GL / 2 - 0.1), 0, 0.8], 0.04);
  }
  kit.lid(coilNear, [0, 0, -2.2]);
  const core = kit.piece('magnet', [-2.2, 0.5, 0], head);
  kit.put(core, GX, FAST, 0);
  kit.bar('x', 0.5, GL - 0.3, steelDark, core, [0, 0, 0], 40);
  const magnets = kit.piece('magnet', [0, 0, 0], core);
  for (let i = 0; i < POLES; i++) {
    const [from, to] = [((i + 0.08) / POLES) * 2 * Math.PI, ((i + 0.92) / POLES) * 2 * Math.PI];
    across([...arc(0.68, 9, from, to), ...arc(0.5, 9, from, to).reverse()], GL - 0.36, i % 2 ? south : north, magnets, [0, 0, 0]);
  }

  // --- vane on the roof, box for the electronics, cable ------------------------------------------------------------------------------------------------------------------------------------------
  const mast = kit.piece('fahne', [0, 3.4, 0], head);
  kit.bar('y', 0.045, 0.9, steelDark, mast, [-3.9, outline(-3.9)[0] + 0.4, 0], 12);
  const vane = kit.piece('fahne', [0, 3.4, 0], head);
  kit.put(vane, -3.9, outline(-3.9)[0] + 0.86, 0);
  kit.bar('x', 0.035, 1.5, steelDark, vane, [0, 0, 0], 10);
  kit.turned('x', [[0.7, 0.09], [1.0, 0.001]], amber, vane, [0, 0, 0], 16);
  kit.box([0.62, 0.52, 0.04], amber, vane, [-0.62, 0.05, 0], 0.01);
  const CABLE = 0.055;
  const cableHead: P3[] = [[GX + 0.5, -0.3, 0.45], [GX + 0.5, -1.15, 0.4], [-1.4, -1.25, 0.3], [-0.3, -1.3, 0.12], [0, -1.6, 0], [0, FOOT, 0]];
  const cableTower: P3[] = [[0, TOP, 0], [0, 2, 0], [0.1, 1.7, 0.3], [0.45, 1.6, 0.55]];
  const wire = (points: P3[], parent: Object3D): void => {
    const c = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.2).getPoints(points.length * 5);
    for (let i = 1; i < c.length; i++) kit.rod(c[i - 1].toArray(), c[i].toArray(), CABLE, rubber, parent, 8);
  };
  const [cableA, cableB, cableC] = [kit.piece('kabel', [-0.6, -0.2, 0], head), kit.piece('kabel', [0, 1.4, 0]), kit.piece('kabel')];
  wire(cableHead, cableA);
  wire(cableTower, cableB);
  const target = places[0];
  const street: P3[] = [[0.2, 0.62, 0.9], [-1, 0.55, 1.95], [-3.2, 0.55, 1.9], [-5.1, 0.55, 0.3], [target[0] + 0.95, 0.55, target[1] - 0.35]];
  wire(street, cableC);
  for (let i = 1; i < HOUSES; i++) {
    const [x, z] = places[i];
    const start = street[2];
    wire([start, [mix(start[0], x, 0.5), 0.55, mix(start[2], z, 0.55)], [x + 0.2, 0.55, z - 0.1]], cableC);
  }

  kit.bake();

  // --- rows: dashes of wind, sparks in the cable, light of the lamps ----------------------------------------------------------------------------------------------------------------------------------------
  const windPiece = kit.piece('wind');
  const DASHES = 80;
  const air = palette.solid('#6FA3BC', 0.6, 0, { transparent: true, opacity: 0.5, depthWrite: false });
  const row = (geometry: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent: Object3D): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const dashes = row(new BoxGeometry(1, 0.05, 0.05), air, DASHES, windPiece);
  dashes.renderOrder = 5;
  const SPARKS = 64;
  const sparks = new Specks(SPARKS, '#FFE08A', '#FFB321', 0.35);
  const shine = new Specks(HOUSES, '#FFD27A', '#FFB53A', 1);
  root.add(sparks.points, shine.points);
  const chance = (i: number): number => {
    const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };

  // --- state --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let now: Mill = fresh();
  let want: Wish = wish();
  let slide = slideAt(9);
  let place = 0;
  let riding: number | null = null;
  const [m, q, one, v, up] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Vector3(0, 1, 0)];
  const whole = (points: P3[]): CatmullRomCurve3 => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.2);
  const inHead = whole(cableHead);
  const outside = whole([...cableTower, ...street]);
  const [LA, LB] = [inHead.getLength(), outside.getLength()];

  const arrange = (): void => {
    const t = train(now.angle);
    // Seen from the front the rotor turns clockwise: that is backwards round x.
    head.rotation.y = now.yaw;
    rotor.rotation.x = shaft.rotation.x = -now.angle;
    for (const blade of blades) blade.rotation.y = -now.pitch;
    // In the plane [z, y] angles run the same way as a turn round -x.
    planets.forEach((wheel, k) => {
      const { at, turn } = t.planets[k];
      kit.put(wheel, SUN_X, ORBIT * Math.sin(at), ORBIT * Math.cos(at));
      wheel.rotation.x = -turn;
    });
    middle.rotation.x = -t.sun;
    quick.rotation.x = core.rotation.x = -t.pinion;
    for (const { wheel, a } of drives) wheel.rotation.y = drive(now.yaw, a);
    vane.rotation.y = now.from - now.yaw;
    magnets.scale.setScalar(Math.max(0.001, 1 - smooth(0, 1, now.gone)));
    magnets.visible = now.gone < 1;

    const kw = power(now);
    copper.emissiveIntensity = 0.9 * Math.sqrt(kw / RATED);
    windows.forEach((pane, i) => {
      // On the ride the village waits for the drop.
      const light = riding === null ? lamp(kw, i) : smooth(0.95 + 0.004 * i, 1, riding);
      pane.emissiveIntensity = 1.6 * light;
      const [x, z] = places[i];
      shine.put(i, x, 1.05, z - 0.62, 2.6, 0.55 * light * (1 - phases.apart));
    });
    shine.done();

    // Wind: long dashes when it blows hard, slower behind the rotor.
    const strong = clamp(now.wind / 3) * (1 - phases.apart);
    const long = 0.35 + 0.075 * now.wind;
    const slow = wake(now);
    q.setFromAxisAngle(up, now.from);
    const [c, s] = [Math.cos(now.from), Math.sin(now.from)];
    for (let i = 0; i < DASHES; i++) {
      const [a, r] = [chance(i) * 2 * Math.PI, 8.8 * Math.sqrt(chance(i + 100))];
      const total = 11 + 13;
      const way = (chance(i + 200) * total + now.blown * 0.55) % total;
      const x = way < 8 ? 13 - way : 5 - (way - 8) * slow;
      const [y, z] = [HUB + r * Math.sin(a), r * Math.cos(a)];
      // Not through the head or the tower.
      const clear = Math.max(smooth(5.6, 7.4, Math.hypot(x, z)), smooth(2.2, 2.7, y - HUB), y < HUB - 2.2 ? smooth(1.9, 2.6, Math.abs(z)) : 0);
      const fade = smooth(0, 1.5, way) * (1 - smooth(total - 3, total, way)) * clear;
      one.set(Math.max(0.001, long * fade * strong), strong > 0 ? fade : 0.001, strong > 0 ? fade : 0.001);
      dashes.setMatrixAt(i, m.compose(v.set(x * c + z * s, y, -x * s + z * c), q, one));
    }
    dashes.visible = strong > 0;
    dashes.instanceMatrix.needsUpdate = true;

    const flow = kw > 0 ? 1 : 0;
    const seen = clamp(phases.cut * 4) * flow * (1 - phases.apart);
    const crowd = (kw / RATED) ** 0.6;
    for (let i = 0; i < SPARKS; i++) {
      const s = (((i + 0.5) / SPARKS) * (LA + LB) + now.sent * 3) % (LA + LB);
      if (s < LA) {
        inHead.getPointAt(s / LA, v).applyAxisAngle(up, now.yaw);
        v.y += HUB;
      } else outside.getPointAt((s - LA) / LB, v);
      const inTower = s >= LA && v.y > 0.7;
      const open = s < LA || inTower ? seen : flow * (1 - phases.apart);
      sparks.put(i, v.x, v.y + (inTower || s < LA ? 0 : 0.06), v.z - 0.1, 0.24, chance(i + 400) < crowd + 0.12 ? open : 0);
    }
    sparks.done();
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    if (calm(now, want)) return false;
    now = advance(now, want, dt);
    arrange();
    return true;
  };

  // --- ride: with the wind to the blade, through the gears to the magnets, down the tower into a lamp --------------------------------------------------------------------------------------------------------
  const smoothly = (points: P3[]): ((s: number, out: Vector3) => Vector3) => {
    const c = whole(points);
    return (s, out) => c.getPointAt(clamp(s), out);
  };
  const near = -1.25;
  const track = new Track()
    .run(0.16, smoothly([[13, HUB + 2.4, -2.2], [9, HUB + 2.1, -1.6], [5.25, HUB + 1.7, -0.6]]))
    .run(0.3, smoothly([[5.25, HUB + 1.7, -0.6], [5.1, HUB + 0.9, -1.1], [4, HUB + 0.2, -0.95], [2.2, HUB, -0.75], [1.2, HUB, near]]))
    .run(0.52, smoothly([[1.2, HUB, near], [0.6, HUB + 0.2, near], [-0.3, HUB + 0.5, -0.95], [-1.4, HUB + FAST, -0.7], [GX + 0.7, HUB + FAST, -0.85], [GX, HUB + FAST, -0.85]]))
    .run(0.68, smoothly([[GX, HUB + FAST, -0.85], [GX + 0.3, HUB - 0.5, -0.6], [-1.6, HUB - 1.25, -0.2], [0, HUB - 1.6, -0.2], [0, TOP - 0.4, -0.2]]))
    .run(0.86, smoothly([[0, TOP - 0.4, -0.2], [0, 5, -0.2], [0, 1.2, -0.2], [-0.3, 0.75, 0.6]]))
    .run(1, smoothly([[-0.3, 0.75, 0.6], [-1, 0.7, 1.9], [-3.2, 0.7, 1.85], [-5.1, 0.7, 0.2], [target[0] + 0.8, 0.85, target[1] - 0.9], [target[0] + 0.36, 1, target[1] - 0.62]]));

  arrange();
  return {
    root,
    home: { direction: [5.4, 1.9, -8], target: [0, 10 * SCALE, 0], size: [19 * SCALE, 21.5 * SCALE], apartZoom: 0.25, apartShift: [0, 1.6 * SCALE, 0], cutZoom: -0.3, cutShift: [0, -1.4 * SCALE, 0] },
    footprint: [10.5 * SCALE, 10.5 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      want = { ...want, wind: next ? windAt(slide) : 0 };
    },
    input(control, value) {
      if (control === 'wind') {
        slide = clamp(value);
        want = { ...want, wind: windAt(slide) };
      }
      if (control === 'dreht' && value > 0.5) {
        place = (place + 1) % DIRECTIONS.length;
        want = { ...want, from: DIRECTIONS[place] };
      }
      // The knob is the head seen from above.
      if (control === 'kopf') want = { ...want, yaw: Number.isNaN(value) ? now.yaw : clamp(-value * 2 * Math.PI, TURN.least, TURN.most) };
    },
    value: (control) => (control === 'wind' ? slide : control === 'kopf' ? -now.yaw / (2 * Math.PI) : 0),
    step,
    setExperiment(next) {
      want = { ...want, gone: next };
    },
    pathAt: (t, out) => track.at(t, out).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        [now, want, place] = [fresh(), wish(), 0];
        arrange();
        return;
      }
      riding = t;
      const time = t * 20;
      now = { ...fresh(), wind: 12, speed: 1.78, pitch: 0, angle: time * 1.2, blown: time * 9, sent: time };
      arrange();
    },
  };
}
