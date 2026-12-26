import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import { meshed, toothed } from '../../engine/teeth';
import type { Phases, ThingModel } from '../../engine/types';
import { Crane, DRUM, FAR, FOOT, MAST, NEAR, PACKS, RAIL, TIP, TOP, WEIGHT_AT, drumTurn, dropAt, even, sunk } from './motion';

const SCALE = 0.21;
/** The mast bends about this height. */
const ROOT = 0.6;
/** Inside the turning top, heights count from the end of the mast. */
const RUN = RAIL - MAST;
const HALF = 0.75;
/** The rope runs level at this height from the drum to the tip. */
const LEVEL = RUN + 0.79;
const WHEEL = 0.19;
const BLOCK = 0.23;
const DRUM_AT: P2 = [-4.1, LEVEL - DRUM];
/** Above the underside of the load: the pulley in the hook block, and the hook. */
const PULLEY = 3.35;
const EYE = 2.45;
const BOARD = 0.15;
const RING = 0.86;
const RING_TEETH = 60;
const PINION_TEETH = 11;
const PINION = (RING * PINION_TEETH) / RING_TEETH;
const PINION_AT = Math.PI * 1.2;
const GEAR = 0.33;
const GEAR_TEETH = 40;
const SMALL_TEETH = 10;
const SMALL = (GEAR * SMALL_TEETH) / GEAR_TEETH;

/** A tower crane. The jib points to +x (left), the counterweight hangs on the right. Metres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut, chrome } = palette;
  root.scale.setScalar(SCALE);
  const yellow = palette.solid('#F1B42B', 0.42, 0, { clearcoat: 0.45, clearcoatRoughness: 0.3 });
  const cover = palette.shell('#F1B42B', 0.42, 0, { clearcoat: 0.45, side: DoubleSide });
  const teal = palette.solid('#2F7F79', 0.45, 0, { clearcoat: 0.4 });
  const tealCover = palette.shell('#2F7F79', 0.45, 0, { clearcoat: 0.4, side: DoubleSide });
  const concrete = palette.solid('#BDB9AE', 0.95);
  const brass = palette.solid('#DDB053', 0.34, 0.55);
  const copper = palette.solid('#C9703A', 0.34, 0.55);
  const brick = palette.solid('#C98058', 0.9);
  const wood = palette.solid('#A97F55', 0.8);
  const cable = palette.solid('#3B4245', 0.5, 0.5);
  const white = palette.solid('#F0F1ED', 0.5, 0, { clearcoat: 0.3 });
  const skin = palette.solid('#D9B48F', 0.6);
  const cloth = palette.solid('#3F5F7A', 0.7);
  const pane = palette.solid('#D8EDF2', 0.05, 0, { transparent: true, opacity: 0.24, depthWrite: false, clearcoat: 1, side: DoubleSide });
  pane.userData.shell = true;
  const amber = palette.solid('#8C6A25', 0.3, 0, { emissive: '#FFB321', emissiveIntensity: 0, clearcoat: 0.6 });

  /** The whole crane can tip, the mast bends, the top turns. */
  const [whole, bent, top] = [new Group(), new Group(), new Group()];
  root.add(whole);
  whole.add(bent);
  bent.position.y = ROOT;
  bent.add(top);
  top.position.y = MAST - ROOT;

  const strut = (a: P3, b: P3, wide: number, material: MeshPhysicalMaterial, parent: Object3D, high = wide): Mesh => {
    const [from, to] = [new Vector3(...a), new Vector3(...b)];
    const mesh = kit.add(new BoxGeometry(wide, from.distanceTo(to), high), material, parent, from.clone().add(to).multiplyScalar(0.5).toArray() as P3);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.sub(from).normalize());
    return mesh;
  };

  // --- foot ---------------------------------------------------------------------------------------------------------------------------
  const foot = kit.piece('fuss', [0, 0, 0], whole);
  const E = FOOT.edge;
  kit.box([2 * E, 0.34, 0.42], yellow, foot, [0, 0.3, 0], 0.03);
  kit.box([0.42, 0.34, 2 * E], yellow, foot, [0, 0.3, 0], 0.03);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    kit.box([0.6, 0.12, 0.6], steelDark, foot, [x * (E - 0.3), 0.06, z * (E - 0.3)], 0.03);
    kit.box([x ? 0.72 : 0.62, 0.42, x ? 0.62 : 0.72], concrete, foot, [x * 1.42, 0.69, z * 1.42], 0.04);
  }
  kit.box([1.75, 0.16, 1.75], yellow, foot, [0, 0.52, 0], 0.03);

  // --- mast ----------------------------------------------------------------------------------------------------------------------------
  const mast = kit.piece('turm', [0, 0, 0], bent);
  const BAY = 1.63;
  const bays = Math.round((MAST - ROOT) / BAY);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) kit.box([0.15, MAST - ROOT, 0.15], yellow, mast, [x * HALF, (MAST - ROOT) / 2, z * HALF], 0.02);
  const long = (MAST - ROOT) / bays;
  for (let i = 0; i < bays; i++) {
    const [low, high] = [i * long, (i + 1) * long];
    for (const s of [-1, 1]) {
      const way = i % 2 ? 1 : -1;
      strut([-HALF * way, low, s * HALF], [HALF * way, high, s * HALF], 0.08, yellow, mast);
      strut([s * HALF, low, HALF * way], [s * HALF, high, -HALF * way], 0.08, yellow, mast);
      strut([-HALF, high, s * HALF], [HALF, high, s * HALF], 0.09, yellow, mast);
      strut([s * HALF, high, -HALF], [s * HALF, high, HALF], 0.09, yellow, mast);
    }
  }
  const ladder = kit.piece('leiter', [-2.4, 0, 0], bent);
  for (const z of [-0.2, 0.2]) kit.box([0.05, MAST - ROOT - 0.3, 0.05], steel, ladder, [-0.5, (MAST - ROOT) / 2, z], 0);
  for (let y = 0.3; y < MAST - ROOT - 0.2; y += 0.42) kit.box([0.035, 0.035, 0.4], steel, ladder, [-0.5, y, 0], 0);

  // --- slewing ring --------------------------------------------------------------------------------------------------------------------------
  const level = (g: Mesh): Mesh => (g.rotation.set(Math.PI / 2, 0, 0), g);
  const flat = (corners: Corner[], hole: Corner[], tall: number, material: MeshPhysicalMaterial, parent: Object3D, y: number): Mesh => {
    const mesh = level(kit.plate(shape(corners, hole), tall, material, parent, 0, 0.006));
    mesh.position.y = y;
    return mesh;
  };
  const circle = (r: number, n = 40): Corner[] => Array.from({ length: n }, (_, i): Corner => [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI)]);
  const ring = kit.piece('drehkranz', [0, 1, 0], bent);
  const seat = MAST - ROOT;
  flat(toothed(RING_TEETH, RING, 0.03), circle(0.7, 48), 0.2, copper, ring, seat + 0.16);
  kit.turned('y', [[seat, 0.55], [seat, 0.98], [seat + 0.05, 0.98], [seat + 0.05, 0.55], [seat, 0.55]], yellow, ring, [0, 0, 0], 48);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) kit.box([0.34, 0.06, 0.34], yellow, ring, [x * (HALF - 0.05), seat + 0.02, z * (HALF - 0.05)], 0.01);
  const race = kit.piece('kugeln', [0, 1.7, 0], top);
  for (let i = 0; i < 28; i++) kit.add(new SphereGeometry(0.052, 12, 8), chrome, race, [0.648 * Math.cos((i / 28) * 2 * Math.PI), 0.2, 0.648 * Math.sin((i / 28) * 2 * Math.PI)]);
  const inner = kit.piece('drehkranz', [0, 2.4, 0], top);
  kit.turned('y', [[0.09, 0.42], [0.09, 0.59], [0.3, 0.59], [0.3, 0.42], [0.09, 0.42]], steel, inner, [0, 0, 0], 48);

  // Turning platform: the near half comes off, so that one sees the balls.
  const [deck, deckNear] = [kit.piece('drehbuehne', [0, 3.2, 0], top), kit.piece('drehbuehne', [0, 3.2, -3], top)];
  kit.halves([[0.31, 0], [0.31, 1.12], [0.33, 1.14], [0.47, 1.14], [0.49, 1.12], [0.49, 0]], cover, deck, deckNear, cut, 48, 'y');
  const drive = kit.piece('drehmotor', [-1.4, 5.4, -1.6], top);
  const [PX, PZ] = [(RING + PINION) * Math.cos(PINION_AT), (RING + PINION) * Math.sin(PINION_AT)];
  kit.bar('y', 0.17, 0.5, teal, drive, [PX, 0.82, PZ], 24);
  for (let i = 0; i < 7; i++) kit.bar('y', 0.19, 0.025, teal, drive, [PX, 0.62 + i * 0.065, PZ], 24);
  kit.bar('y', 0.1, 0.06, black, drive, [PX, 1.1, PZ], 20);
  kit.bar('y', 0.045, 0.5, steel, drive, [PX, 0.33, PZ], 14);
  const pinion = kit.piece('drehmotor', [-1.4, 5.4, -1.6], top);
  flat(toothed(PINION_TEETH, PINION, 0.028), circle(0.03, 12), 0.2, brass, pinion, 0.16);

  // --- head of the tower, jib and tail ------------------------------------------------------------------------------------------------------------
  const head = kit.piece('turmspitze', [0, 5, 0], top);
  const H = 0.6;
  const PEAK = 3.1;
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) strut([x * H, 0.45, z * H], [x * H * 0.62, PEAK, z * H * 0.4], 0.13, yellow, head);
  for (const y of [RUN - 0.06, 2.2, PEAK]) {
    const k = (y - 0.45) / (PEAK - 0.45);
    const [a, b] = [H * mix(1, 0.62, k), H * mix(1, 0.4, k)];
    for (const s of [-1, 1]) {
      strut([-a, y, s * b], [a, y, s * b], 0.09, yellow, head);
      strut([s * a, y, -b], [s * a, y, b], 0.09, yellow, head);
    }
  }
  for (const s of [-1, 1]) strut([-H, 0.5, s * H], [H * 0.87, RUN - 0.06, s * H * 0.8], 0.07, yellow, head);
  const lamp = kit.piece('warnlampe', [0, 6.6, 0], top);
  kit.bar('y', 0.13, 0.1, black, lamp, [0, PEAK + 0.09, 0], 24);
  kit.turned('y', [[PEAK + 0.14, 0.15], [PEAK + 0.36, 0.14], [PEAK + 0.44, 0.09], [PEAK + 0.46, 0]], amber, lamp, [0, 0, 0], 24);
  const shine = glow(2.6, '#FFC24D');
  shine.mesh.position.set(0, PEAK + 0.3, 0);
  lamp.add(shine.mesh);

  const jib = kit.piece('ausleger', [3, 5, 0], top);
  const [W, UP] = [0.55, 1.35];
  const START = 0.62;
  const cells = 14;
  const cell = (TIP + 0.25 - START) / cells;
  for (const s of [-1, 1]) strut([START, RUN, s * W], [TIP + 0.25, RUN, s * W], 0.13, yellow, jib);
  strut([START, RUN + UP, 0], [TIP + 0.25 - cell / 2, RUN + UP, 0], 0.14, yellow, jib);
  for (let i = 0; i < cells; i++) {
    const x = START + i * cell;
    for (const s of [-1, 1]) {
      strut([x, RUN, s * W], [x + cell / 2, RUN + UP, 0], 0.065, yellow, jib);
      strut([x + cell / 2, RUN + UP, 0], [x + cell, RUN, s * W], 0.065, yellow, jib);
    }
    // Low enough for the trolley to pass above and below.
    strut([x + cell, RUN, -W], [x + cell, RUN, W], 0.06, yellow, jib);
  }
  kit.box([0.12, 0.7, 0.5], yellow, jib, [TIP + 0.25, RUN + 0.35, 0], 0.03);
  kit.bar('z', 0.07, 0.3, steel, jib, [TIP, LEVEL, 0], 16);
  // Ties from the top of the tower.
  for (const s of [-1, 1]) strut([0.3, PEAK, s * 0.2], [START + 5.5 * cell, RUN + UP, s * 0.04], 0.06, steelDark, jib);

  const tail = kit.piece('gegenausleger', [-2.5, 5, 0], top);
  const END = -7.75;
  for (const s of [-1, 1]) {
    kit.box([-END - 0.5, 0.26, 0.13], yellow, tail, [(END - 0.5) / 2, RUN, s * 0.62], 0.02);
    strut([-0.3, PEAK, s * 0.2], [WEIGHT_AT + 0.9, RUN + 0.12, s * 0.6], 0.06, steelDark, tail);
    // Railing on the walkway.
    for (let x = -1.1; x > -5.6; x -= 1.1) kit.box([0.045, 1, 0.045], steel, tail, [x, RUN + 0.6, s * 0.7], 0);
    for (const y of [0.55, 1.08]) kit.box([4.45, 0.045, 0.045], steel, tail, [-3.3, RUN + y, s * 0.7], 0);
  }
  for (let x = -1.2; x > END; x -= 1.3) kit.box([0.1, 0.16, 1.2], yellow, tail, [x, RUN - 0.02, 0], 0);
  kit.box([0.12, 0.26, 1.36], yellow, tail, [END, RUN, 0], 0.02);
  kit.box([2.1, 0.04, 1.14], steelDark, tail, [-1.75, RUN + 0.14, 0], 0);

  // --- winch -------------------------------------------------------------------------------------------------------------------------------------------
  const winch = kit.piece('winde', [-2.5, 7, -0.5], top);
  const [DX, DY] = DRUM_AT;
  kit.box([1.7, 0.12, 1.3], black, winch, [DX + 0.15, RUN + 0.18, 0], 0.02);
  for (const z of [-0.46, 0.46]) kit.box([0.34, DY - RUN - 0.15, 0.08], black, winch, [DX, (DY + RUN + 0.2) / 2, z], 0.02);
  const spool = kit.piece('winde', [-2.5, 7, -0.5], top);
  const wraps: P2[] = [[-0.4, 0], [-0.4, 0.46], [-0.36, 0.46], [-0.36, DRUM - 0.02]];
  for (let i = 0; i < 14; i++) wraps.push([-0.35 + i * 0.05, DRUM - 0.02], [-0.325 + i * 0.05, DRUM + 0.012]);
  wraps.push([0.36, DRUM - 0.02], [0.36, 0.46], [0.4, 0.46], [0.4, 0]);
  kit.turned('z', wraps, cable, spool, [0, 0, 0], 40);
  for (let i = 0; i < 6; i++) kit.box([0.2, 0.05, 0.02], yellow, spool, [0.34 * Math.cos((i * Math.PI) / 3), 0.34 * Math.sin((i * Math.PI) / 3), -0.41], 0.01, [0, 0, (i * Math.PI) / 3]);
  const motor = kit.piece('hubmotor', [-0.4, 8.4, 1], top);
  const MX = DX + GEAR + SMALL;
  kit.bar('z', 0.2, 0.72, teal, motor, [MX + 0.06, DY - 0.02, 0.05], 28);
  for (let i = 0; i < 9; i++) kit.bar('z', 0.225, 0.03, teal, motor, [MX + 0.06, DY - 0.02, -0.24 + i * 0.07], 28);
  kit.bar('z', 0.16, 0.1, black, motor, [MX + 0.06, DY - 0.02, 0.46], 24);
  const GZ = -0.66;
  const gears = [kit.piece('getriebe', [-2.5, 7, -2.6], top), kit.piece('getriebe', [-2.5, 7, -2.6], top)];
  kit.plate(shape(toothed(GEAR_TEETH, GEAR, 0.02), circle(0.05, 16)), 0.12, brass, gears[0], 0, 0.006);
  for (let i = 0; i < 5; i++) kit.bar('z', 0.045, 0.13, black, gears[0], [0.19 * Math.cos((i * 2 * Math.PI) / 5), 0.19 * Math.sin((i * 2 * Math.PI) / 5), 0], 14);
  kit.bar('z', 0.06, 0.3, steel, gears[0], [0, 0, 0.05], 16);
  kit.plate(shape(toothed(SMALL_TEETH, SMALL, 0.02)), 0.12, copper, gears[1], 0, 0.006);
  kit.bar('z', 0.03, 0.4, steel, gears[1], [0, 0, 0.1], 12);
  const [box, boxNear] = [kit.piece('getriebe', [-2.5, 7, -1.4], top), kit.piece('getriebe', [-2.5, 7, -4.4], top)];
  const caseLine: Corner[] = [[-0.42, -0.4, 0.2], [0.62, -0.4, 0.2], [0.62, 0.22, 0.2], [0.1, 0.43, 0.25], [-0.42, 0.43, 0.25]];
  const wall = (depth: number, z: number, parent: Object3D, hole?: Corner[]): void => {
    const plate = kit.plate(hole ? shape(caseLine, hole) : shape(caseLine), depth, tealCover, parent, 0, 0.008);
    plate.position.set(DX, DY, z);
  };
  const hollow = inset(caseLine, 0.05).map(([x, y]): Corner => [x, y, 0.16]);
  wall(0.05, GZ + 0.12, box);
  wall(0.18, GZ, box, hollow);
  wall(0.05, GZ - 0.12, boxNear);
  const rim = kit.face(shape(caseLine, hollow), cut, box, GZ - 0.094);
  rim.position.set(DX, DY, GZ - 0.094);

  // --- cab --------------------------------------------------------------------------------------------------------------------------------------------------
  const CAB: P3 = [1.62, 0.2, 0];
  const [cab, cabNear] = [kit.piece('kabine', [2.2, -1.6, -1.5], top), kit.piece('kabine', [2.2, -1.6, -4.5], top)];
  const cabLine: Corner[] = [[-0.62, -0.95, 0.08], [0.5, -0.95, 0.1], [0.68, -0.4, 0.1], [0.68, 0.93, 0.12], [-0.62, 0.93, 0.08]];
  const eye: Corner[] = [[-0.5, -0.18, 0.06], [0.56, -0.18, 0.06], [0.56, 0.8, 0.08], [-0.5, 0.8, 0.06]];
  for (const [g, z] of [[cab, 0.6], [cabNear, -0.6]] as const) {
    kit.plate(shape(cabLine, eye), 0.06, cover, g, 0, 0.008).position.set(CAB[0], CAB[1], z);
    const glass = kit.plate(shape(eye), 0.015, pane, g, 0, 0);
    glass.position.set(CAB[0], CAB[1], z);
    glass.castShadow = false;
  }
  const shellOf = (x: number, y: number, w: number, h: number): void => void kit.box([w, h, 1.16], cover, cab, [CAB[0] + x, CAB[1] + y, 0], 0.02);
  shellOf(0.02, 0.9, 1.3, 0.06);
  shellOf(-0.06, -0.92, 1.12, 0.06);
  shellOf(-0.59, 0, 0.06, 1.86);
  const front = kit.box([0.02, 1.28, 1.14], pane, cab, [CAB[0] + 0.66, CAB[1] + 0.24, 0], 0);
  const lowPane = kit.box([0.02, 0.62, 1.14], pane, cab, [CAB[0] + 0.58, CAB[1] - 0.67, 0], 0, [0, 0, -0.31]);
  for (const g of [front, lowPane]) g.castShadow = false;
  kit.face(shape(cabLine, inset(cabLine, 0.055).map(([x, y]): Corner => [x, y, 0.05])), cut, cab, 0).position.set(CAB[0], CAB[1], -0.585);
  strut([0.55, 0.9, 0], [1.1, 0.9, 0], 0.16, yellow, cab);
  const driver = kit.piece('kranfuehrer', [2.2, -1.6, -2.4], top);
  const D = (x: number, y: number, z: number): P3 => [CAB[0] + x, CAB[1] + y, z];
  kit.box([0.44, 0.09, 0.46], black, driver, D(-0.2, -0.42, 0), 0.04);
  kit.box([0.1, 0.62, 0.42], black, driver, D(-0.44, -0.1, 0), 0.04, [0, 0, 0.1]);
  kit.box([0.12, 0.45, 0.12], black, driver, D(-0.2, -0.68, 0), 0.02);
  kit.turned('y', [[-0.38, 0], [-0.38, 0.13], [-0.1, 0.15], [0.1, 0.17], [0.19, 0.12], [0.23, 0.05], [0.3, 0.045]].map(([y, r]): P2 => [y, r]), cloth, driver, D(-0.26, 0, 0), 20);
  kit.ball(0.12, skin, driver, D(-0.24, 0.4, 0));
  kit.turned('y', [[0.42, 0.15], [0.43, 0.135], [0.5, 0.115], [0.55, 0.06], [0.565, 0]], white, driver, D(-0.24, 0, 0), 24);
  for (const s of [-1, 1]) {
    kit.rod(D(-0.2, -0.34, s * 0.09), D(0.22, -0.33, s * 0.1), 0.07, cloth, driver, 12);
    kit.rod(D(0.22, -0.33, s * 0.1), D(0.27, -0.82, s * 0.1), 0.055, cloth, driver, 12);
    kit.box([0.22, 0.08, 0.1], black, driver, D(0.32, -0.86, s * 0.1), 0.03);
    kit.rod(D(-0.26, 0.12, s * 0.17), D(-0.06, -0.1, s * 0.27), 0.045, cloth, driver, 10);
    kit.rod(D(-0.06, -0.1, s * 0.27), D(0.16, -0.06, s * 0.28), 0.038, skin, driver, 10);
    kit.box([0.3, 0.3, 0.16], steelDark, driver, D(0.08, -0.33, s * 0.32), 0.03);
    kit.rod(D(0.16, -0.18, s * 0.3), D(0.17, -0.03, s * 0.29), 0.018, steel, driver, 8);
    kit.ball(0.04, black, driver, D(0.17, -0.01, s * 0.29));
  }

  // --- trolley ----------------------------------------------------------------------------------------------------------------------------------------------------
  const trolley = kit.piece('katze', [3, 2.2, 0], top);
  const trolleyNear = kit.piece('katze', [3, 2.2, -2], top);
  const rolls: Group[] = [];
  for (const [z, g] of [[-0.12, trolleyNear], [0.12, trolley]] as const) kit.plate(shape([[-0.85, -0.02, 0.05], [0.85, -0.02, 0.05], [0.72, 0.9, 0.15], [-0.72, 0.9, 0.15]], [[-0.24, 0.12, 0.05], [0.24, 0.12, 0.05], [0.18, 0.72, 0.08], [-0.18, 0.72, 0.08]]), 0.03, tealCover, g, 0, 0.004).position.set(0, RUN + 0.06 - 0.02, z);
  for (const x of [-0.72, 0.72]) kit.box([0.16, 0.1, 1.2], teal, trolley, [x, RUN - 0.2, 0], 0.02);
  for (const x of [-0.72, 0.72]) kit.box([0.12, 0.34, 0.1], teal, trolley, [x, RUN - 0.05, 0], 0.01);
  const wheels = Array.from({ length: 4 }, (_, i) => {
    const g = kit.piece('katze', [3, 2.2, 0], top);
    kit.bar('z', 0.12, 0.09, steelDark, g, [0, 0, 0], 20);
    for (let k = 0; k < 4; k++) kit.box([0.17, 0.03, 0.1], yellow, g, [0, 0, 0], 0, [0, 0, (k * Math.PI) / 4]);
    return { g, x: i < 2 ? -0.72 : 0.72, z: i % 2 ? 0.55 : -0.55 };
  });
  const sheave = (r: number, parent: Object3D): void => {
    kit.turned('z', [[-0.05, 0.03], [-0.05, r + 0.05], [-0.035, r + 0.05], [0, r - 0.01], [0.035, r + 0.05], [0.05, r + 0.05], [0.05, 0.03]], steel, parent, [0, 0, 0], 32);
    for (let k = 0; k < 3; k++) kit.box([2 * r * 0.8, 0.035, 0.108], yellow, parent, [0, 0, 0], 0, [0, 0, (k * Math.PI) / 3]);
  };
  for (const x of [-(BLOCK + WHEEL), BLOCK + WHEEL]) {
    const g = kit.piece('katze', [3, 2.2, 0], top);
    g.userData.x = x;
    sheave(WHEEL, g);
    rolls.push(g);
  }
  const guide = kit.piece('seil', [0, 5, 0], top);
  sheave(WHEEL, guide);

  // --- hook and load: they hang plumb, whatever the crane does --------------------------------------------------------------------------------------------
  const HOOK_OFF: P3 = [5, 1.2, 0];
  const block = kit.piece('haken', HOOK_OFF);
  const blockNear = kit.piece('haken', [5, 1.2, -2]);
  const cheek: Corner[] = [[-0.26, 0.24, 0.2], [0.26, 0.24, 0.2], [0.3, -0.05, 0.1], [0.13, -0.5, 0.08], [-0.13, -0.5, 0.08], [-0.3, -0.05, 0.1]];
  kit.plate(shape(cheek), 0.06, cover, block, 0.11, 0.01);
  kit.plate(shape(cheek), 0.06, cover, blockNear, -0.11, 0.01);
  kit.box([0.24, 0.12, 0.2], steelDark, block, [0, -0.46, 0], 0.03);
  kit.bar('z', 0.03, 0.34, steel, block, [0, 0, 0], 14);
  kit.add(new TubeGeometry(new CatmullRomCurve3([[0, -0.46], [0, -0.62], [0.15, -0.74], [0.16, -0.92], [0, -1.02], [-0.16, -0.94], [-0.19, -0.8]].map(([x, y]) => new Vector3(x, y, 0))), 36, 0.05, 10), steelDark, block);
  const turning = kit.piece('haken', HOOK_OFF);
  sheave(BLOCK, turning);

  const LOAD_OFF: P3 = [5, -0.2, 0];
  const board = kit.piece('last', LOAD_OFF);
  kit.box([2.4, 0.05, 1], wood, board, [0, BOARD - 0.025, 0], 0.01);
  for (const x of [-1.05, 0, 1.05]) kit.box([0.14, 0.1, 1], wood, board, [x, 0.05, 0], 0.01);
  for (const x of [-1.16, 1.16])
    for (const z of [-0.46, 0.46]) {
      kit.rod([0, EYE - 0.06, 0], [x, BOARD, z], 0.016, cable, board, 6);
      kit.box([0.1, 0.08, 0.1], steelDark, board, [x, BOARD, z], 0.01);
    }
  kit.add(new SphereGeometry(0.045, 10, 8), cable, board, [0, EYE - 0.05, 0]);
  const packs = Array.from({ length: PACKS }, () => {
    const g = kit.piece('steine', LOAD_OFF);
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 2; k++) {
          const across = row % 2;
          kit.box(across ? [0.49, 0.145, 0.195] : [0.24, 0.145, 0.39], brick, g, across ? [k * 0.5 - 0.25, 0.08 + row * 0.155, i * 0.2 - 0.3] : [i * 0.25 - 0.375, 0.08 + row * 0.155, k * 0.4 - 0.2], 0);
        }
    for (const x of [-0.25, 0.25]) {
      kit.box([0.04, 0.785, 0.81], black, g, [x, 0.39, 0], 0);
      kit.box([0.04, 0.01, 0.81], black, g, [x, 0.785, 0], 0);
    }
    return g;
  });

  // --- counterweight ---------------------------------------------------------------------------------------------------------------------------------------------
  const BLOCKS = 4;
  const slabs = Array.from({ length: BLOCKS }, (_, i) => {
    const g = kit.piece('gegengewicht', [-2.6 + (i - 1.5) * 0.45, 1.6, 0]);
    kit.box([0.37, 1, 1.04], concrete, g, [0, -0.36, 0], 0.03);
    for (const z of [-0.36, 0.36]) kit.box([0.1, 0.24, 0.06], steelDark, g, [0, 0.2, z], 0.02);
    kit.bar('z', 0.04, 1.42, steelDark, g, [0, 0.28, 0], 12);
    return { g, x: WEIGHT_AT + (i - 1.5) * 0.4 };
  });

  // --- ropes -----------------------------------------------------------------------------------------------------------------------------------------------------------
  const ropes = kit.piece('seil');
  const line = (): Mesh => {
    const mesh = kit.add(new CylinderGeometry(0.026, 0.026, 1, 8), cable, ropes);
    mesh.userData.moves = true;
    return mesh;
  };
  const lines = [line(), line(), line(), line()];
  const [from, to, dir, UPWARD] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(0, 1, 0)];
  const stretch = (mesh: Mesh, a: Vector3, b: Vector3): void => {
    dir.subVectors(b, a);
    const l = dir.length();
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UPWARD, dir.divideScalar(l || 1));
    mesh.scale.set(1, Math.max(0.001, l), 1);
  };

  for (const g of [deckNear, boxNear, cabNear, blockNear, trolleyNear]) kit.lid(g, [0, 0, g === blockNear || g === trolleyNear ? -0.4 : -1]);
  kit.bake();

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------------------------
  let crane = new Crane();
  let mine = crane;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let drawn = '';
  const [turnTop, plumb, yaw, tipped] = [new Quaternion(), new Vector3(), new Quaternion(), new Matrix4()];
  const axis = new Vector3();
  const at = new Vector3();
  /** From the turning top to the floor of the hall. */
  const out = (x: number, y: number, z: number, target: Vector3): Vector3 => target.set(x, y, z).applyMatrix4(tipped);

  const arrange = (): void => {
    const { apart } = phases;
    const { slew, trolley: car, hook, tilt, lean } = crane;
    const [sin, cos] = [Math.sin(slew.at), Math.cos(slew.at)];
    // Tipping and bending go towards the jib.
    axis.set(-sin, 0, -cos);
    turnTop.setFromAxisAngle(axis, tilt);
    whole.quaternion.copy(turnTop);
    at.set(FOOT.edge * cos, 0, -FOOT.edge * sin);
    whole.position.copy(at).sub(plumb.copy(at).applyQuaternion(turnTop));
    bent.quaternion.setFromAxisAngle(axis, lean);
    top.rotation.y = slew.at;
    for (const g of [whole, bent, top]) g.updateMatrix();
    tipped.multiplyMatrices(whole.matrix, bent.matrix).multiply(top.matrix);
    yaw.setFromAxisAngle(UPWARD, slew.at);

    const r = car.at;
    kit.put(trolley, r, 0);
    kit.put(trolleyNear, r, 0);
    for (const w of wheels) kit.put(w.g, r + w.x, RUN + 0.185, w.z, -r / 0.12);
    const wound = drumTurn(hook.at) * DRUM;
    // The rope runs over the guide pulley, the front pulley of the trolley stands still while the hook moves.
    kit.put(guide, 0, LEVEL - WHEEL, 0, wound / WHEEL);
    kit.put(rolls[0], r + rolls[0].userData.x, LEVEL - WHEEL, 0, (wound - r) / WHEEL);
    kit.put(rolls[1], r + rolls[1].userData.x, LEVEL - WHEEL, 0, -r / WHEEL);
    const spin = drumTurn(hook.at);
    kit.put(spool, DX, DY, 0, spin);
    kit.put(gears[0], DX, DY, GZ, spin);
    kit.put(gears[1], DX + GEAR + SMALL, DY, GZ, meshed(0, GEAR_TEETH, spin, SMALL_TEETH));
    // The pinion rolls along the ring that stands still. Seen from below, its plate lies turned over.
    kit.put(pinion, PX, 0, PZ);
    pinion.rotation.y = -meshed(PINION_AT, RING_TEETH, slew.at, PINION_TEETH);

    // What hangs: straight below the trolley, plus the swing.
    out(r, LEVEL - WHEEL, 0, from);
    const [along, across] = crane.swing;
    const drop = Math.max(0.6, from.y - PULLEY - Math.max(0, sunk(hook.at, r, tilt)));
    const low = to.set(from.x + along * cos - across * sin, from.y - drop, from.z - along * sin - across * cos);
    const lift = low.y - PULLEY;
    for (const g of [block, blockNear]) kit.put(g, low.x, low.y, low.z);
    kit.put(turning, low.x, low.y, low.z, wound / BLOCK / 2);
    kit.put(board, low.x, lift, low.z);
    const coming = crane.wanted > crane.packs;
    packs.forEach((g, i) => {
      const there = i < crane.packs;
      const moving = crane.rolling > 0 && (coming ? i === crane.packs : there);
      const t = moving ? (coming ? crane.rolling : 1 - crane.rolling) : there ? 1 : 0;
      const [x, z] = [0.56 * (i ? -1 : 1), -5 * (1 - smooth(0, 0.86, t))];
      g.userData.shown = t > 0.01;
      const size = Math.max(0.01, smooth(0, 0.2, t));
      g.scale.setScalar(size);
      kit.put(g, low.x + x * cos + z * sin, lift + BOARD * smooth(0.6, 0.86, t), low.z - x * sin + z * cos);
    });
    for (const g of [block, blockNear, turning, board, ...packs]) {
      if (g === turning) g.quaternion.copy(yaw).multiply(turnTop.setFromAxisAngle(dir.set(0, 0, 1), wound / BLOCK / 2));
      else g.quaternion.copy(yaw);
    }
    slabs.forEach(({ g, x }, i) => {
      // One after the other they are let down behind the crane.
      const t = smooth(0, 1, (1 - crane.weight) * 2.2 - i * 0.4);
      out(x, RUN + 0.02, 0, at);
      if (t > 0) at.set(x * cos, mix(MAST + RUN, 0.86, t), -x * sin);
      kit.put(g, at.x, at.y, at.z);
      g.quaternion.copy(yaw);
      if (t === 0) g.quaternion.premultiply(bent.quaternion).premultiply(whole.quaternion);
    });
    kit.setPhases(phases);
    packs.forEach((g) => (g.visible = g.userData.shown as boolean));

    ropes.visible = apart < 0.02;
    if (ropes.visible) {
      const [a, b] = [new Vector3(), new Vector3()];
      stretch(lines[0], out(DX, LEVEL, 0, a), out(r - BLOCK - WHEEL, LEVEL, 0, b));
      stretch(lines[1], out(r - BLOCK, LEVEL - WHEEL, 0, a), b.set(low.x - BLOCK * cos, low.y, low.z + BLOCK * sin));
      stretch(lines[2], out(r + BLOCK, LEVEL - WHEEL, 0, a), b.set(low.x + BLOCK * cos, low.y, low.z - BLOCK * sin));
      stretch(lines[3], out(r + BLOCK + WHEEL, LEVEL, 0, a), out(TIP, LEVEL, 0, b));
    }
    const warns = crane.limited || crane.tilt > 0.002 ? 1 : 0;
    amber.emissiveIntensity = 2.2 * warns;
    shine.set(warns * 0.9 * (1 - apart));
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    crane.step(dt);
    const now = [crane.hook.at, crane.trolley.at, crane.slew.at, crane.swing, crane.lean, crane.tilt, crane.weight, crane.rolling, crane.packs, crane.wanted, crane.limited].join('|');
    if (now === drawn) return !crane.calm;
    drawn = now;
    arrange();
    return true;
  };
  arrange();

  const spot = new Vector3();
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const place = dropAt(s);
    const r = crane.trolley.at;
    const z = -0.5;
    if (place.on === 'rope') {
      out(r, LEVEL - 0.3, 0, target);
      spot.copy(target).setY(crane.hook.at + 0.5);
      target.lerp(spot, 1 - place.t);
      target.z += z * 0.7;
      return target;
    }
    if (place.on === 'jib') return out(mix(r, 0, place.t), LEVEL - 0.3, z * 0.7, target);
    if (place.on === 'tail') return out(mix(0, WEIGHT_AT, place.t), mix(LEVEL - 0.3, RUN - 0.3, smooth(0.6, 1, place.t)), mix(z * 0.7, z * 1.5, smooth(0.6, 1, place.t)), target);
    return target.set(0, mix(RAIL + 0.4, 0.5, place.t), mix(z * 0.7, -0.9, smooth(0, 0.2, place.t)));
  };

  return {
    root,
    home: { direction: [-1.6, 1.5, -9], target: [6.2 * SCALE, 9.4 * SCALE, 0], size: [29.5 * SCALE, 21.5 * SCALE], apartZoom: 0.3, apartShift: [0.4, 0.95, 0], cutZoom: -0.4, cutShift: [-0.9, 1.6, 0] },
    footprint: [6 * SCALE, 6 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      crane.on = on;
      if (!on) crane.turn = 0;
    },
    input(control, value) {
      if (control === 'katze' && !Number.isNaN(value)) crane.out = value;
      if (control === 'haken' && !Number.isNaN(value)) crane.up = value;
      if (control === 'drehen') crane.turn = Number.isNaN(value) ? 0 : clamp(value, -1, 1);
      if (control === 'steine' && value) crane.next();
    },
    value: (control) => (control === 'katze' ? crane.out : crane.up),
    step,
    setExperiment(on) {
      if (on === crane.without) return;
      crane.without = on;
      if (!on) return;
      crane.wanted = PACKS;
      crane.out = 1;
      crane.up = Math.max(crane.up, 0.35);
    },
    keepInView: () => {
      const tip = out(FAR, RUN, 0, new Vector3());
      return [tip.toArray() as P3, [board.position.x, board.position.y, board.position.z]];
    },
    tap(part) {
      if (part === 'steine' || part === 'last') crane.next();
    },
    pathAt: (s, target) => dropPlace(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) crane = mine;
      } else if (riding === null) {
        mine = crane;
        crane = Object.assign(new Crane(), { on: true, packs: 1, wanted: 1, hook: { at: 0.34 * TOP, v: 0 }, trolley: { at: even(1), v: 0 }, out: (even(1) - NEAR) / (FAR - NEAR), up: 0.34 });
        crane.settle();
      }
      riding = s;
      drawn = '';
      arrange();
    },
  };
}
