import { CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, RingGeometry, SphereGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import { toothed } from '../../engine/teeth';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { AT, AXLES, BACK, CABLE, CAR, EDGE, FEED, HOUSE, MASTS, MOTOR, PANTO, ROD, TALL, TEETH, TRACK, Tram, WHEEL, WIRE, motorTurn, passes, radius, reachFor, rideAt, ways, wheelTurn, wireAt } from './motion';

const UP = 0.32; // rails above the floor of the hall
const GEAR_Z = -0.27;
const GRAINS = 0.17; // from one drawn grain of current to the next
const DOOR = { from: 0.3, to: 1.3, low: 0.5 };
const UNDER = 0.36;

/** Small tram, metres. It drives to the left (+x), the street passes by. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.position.y = UP;
  const teal = palette.shell('#1F7A74', 0.32, 0.05, { side: DoubleSide, clearcoat: 0.7 });
  const cream = palette.shell('#F1EAD8', 0.36, 0, { side: DoubleSide, clearcoat: 0.6 });
  const roofGrey = palette.shell('#B9BFBD', 0.55, 0.1);
  const ceiling = palette.shell('#F1EAD8', 0.6);
  const pane = palette.shell('#6F8A90', 0.08, 0, { side: DoubleSide, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false });
  const rubberShell = palette.shell('#23292B', 0.75, 0, { side: DoubleSide });
  const lining = palette.solid('#E5DFCF', 0.7);
  const floorBrown = palette.solid('#8C8577', 0.85);
  const cloth = palette.solid('#C98B3C', 0.85);
  const yellow = palette.solid('#E8B93A', 0.4);
  const arm = palette.solid('#6F8086', 0.4, 0.5);
  const frameGrey = palette.solid('#4B5559', 0.5, 0.3);
  const bright = palette.solid('#D3D8DA', 0.24, 0.85, { side: DoubleSide });
  const brass = palette.solid('#D9A93F', 0.28, 0.75, { side: DoubleSide });
  const amber = palette.solid('#E0A02E', 0.34, 0.45);
  const copper = palette.solid('#C4703C', 0.36, 0.7);
  const iron = palette.solid('#8D979B', 0.55, 0.35);
  const housing = palette.shell('#5C686D', 0.45, 0.35, { side: DoubleSide });
  const ceramic = palette.solid('#9C5A3C', 0.28, 0, { clearcoat: 0.8 });
  const carbon = palette.solid('#2A2D2F', 0.55, 0.1);
  const web = palette.early(palette.shell('#A9B2B5', 0.34, 0.75, { side: DoubleSide }));
  const webFar = palette.solid('#A9B2B5', 0.34, 0.75, { side: DoubleSide });
  const rubber = palette.solid('#1D2122', 0.85);
  const cover = palette.early(palette.shell('#7C878B', 0.5, 0.2, { side: DoubleSide }));
  const wireCopper = palette.solid('#B9683A', 0.35, 0.7);
  const asphalt = palette.shell('#7E8482', 0.92);
  const paving = palette.shell('#C9C3B4', 0.88);
  const kerb = palette.shell('#A9A698', 0.85);
  const earth = palette.solid('#A58F6E', 0.95);
  const pole = palette.solid('#6E7A7D', 0.5, 0.4);
  const wall = palette.shell('#D8CDB4', 0.8);
  const roofTile = palette.shell('#77675A', 0.7);
  const doorGrey = palette.solid('#5E6E70', 0.5, 0.2);
  const sign = palette.solid('#F2C230', 0.45);
  const bark = palette.solid('#7A5C42', 0.9);
  const leaves = palette.solid('#6F9A4C', 0.85, 0, { flatShading: true });
  const lampOff = palette.solid('#F6F1DD', 0.25, 0, { emissive: '#FFE6A8', emissiveIntensity: 0 });
  const tail = palette.solid('#8E5A2A', 0.35);

  const arc = (r: number, n: number, cx = 0, cy = 0, from = 0, to = 2 * Math.PI): Corner[] =>
    Array.from({ length: to - from > 6.28 ? n : n + 1 }, (_, i): Corner => [cx + r * Math.cos(mix(from, to, i / n)), cy + r * Math.sin(mix(from, to, i / n))]);
  /** A flat outline in x and y, `deep` thick, with its middle at z. */
  const disc = (corners: Corner[], deep: number, material: MeshPhysicalMaterial, parent: Object3D, at: P3, ...gaps: Corner[][]): void => {
    kit.add(new ExtrudeGeometry(shape(corners, ...gaps.map((g) => [...g].reverse())), { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), material, parent, at);
  };
  const tubeOf = (points: P3[], r: number, material: MeshPhysicalMaterial, parent: Object3D, n = 60): void => {
    kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.1), n, r, 10), material, parent);
  };

  // --- street ---------------------------------------------------------------------------------------------------------------------------------------------
  const street = kit.piece('strasse');
  kit.box([2 * EDGE, 0.16, 4.45], earth, street, [0, -0.24, 0.475], 0.02);
  // The road between and beside the rails leaves a groove for the edge of the wheels.
  for (const [z0, z1] of [[-1.75, -0.545], [-0.42, 0.42], [0.545, 1.25]]) kit.box([2 * EDGE, 0.165, z1 - z0], asphalt, street, [0, -0.0825, (z0 + z1) / 2], 0.002);
  kit.box([2 * EDGE, 0.3, 0.1], kerb, street, [0, -0.02, 1.3], 0.015);
  kit.box([2 * EDGE, 0.28, 1.35], paving, street, [0, -0.02, 2.025], 0.004);
  const rails = kit.piece('schiene', [0, 0, 0]);
  for (const s of [-1, 1]) {
    kit.box([2 * EDGE, 0.05, 0.062], bright, rails, [0, -0.025, s * TRACK], 0.006);
    kit.box([2 * EDGE, 0.1, 0.02], steelDark, rails, [0, -0.1, s * 0.5], 0);
    kit.box([2 * EDGE, 0.03, 0.12], steelDark, rails, [0, -0.15, s * 0.48], 0);
    kit.box([2 * EDGE, 0.05, 0.018], bright, rails, [0, -0.03, s * 0.43], 0.002);
  }

  // --- everything that passes by -----------------------------------------------------------------------------------------------------------------------------
  const masts = MASTS.map((at) => {
    const mast = kit.piece('mast');
    const side = wireAt(at, 0)[1];
    kit.bar('y', 0.065, 5.0, pole, mast, [0, 2.6, 2.2], 16, 0.05);
    kit.bar('y', 0.11, 0.22, pole, mast, [0, 0.22, 2.2], 16);
    kit.rod([0, 4.82, 2.2], [0, 4.82, side - 0.12], 0.026, pole, mast, 10);
    kit.rod([0, 5.05, 2.2], [0, 4.84, 0.6], 0.011, steelDark, mast, 6);
    // Ceramic keeps the current away from the mast.
    for (const z of [1.72, 1.79, 1.86]) kit.bar('z', 0.055, 0.03, ceramic, mast, [0, 4.82, z], 16);
    for (const y of [4.6, 4.66, 4.72]) kit.bar('y', 0.05, 0.028, ceramic, mast, [0, y, side], 16);
    kit.bar('y', 0.014, 0.36, steelDark, mast, [0, 4.65, side], 8);
    kit.box([0.12, 0.05, 0.03], bright, mast, [0, WIRE.y + 0.03, side], 0.006);
    return mast;
  });
  const house = kit.piece('haus');
  {
    kit.box([1.15, 1.35, 0.78], wall, house, [0, 0.78, 2.12], 0.02);
    kit.plate(shape([[-0.68, 1.45], [0.68, 1.45], [0, 1.86]]), 0.92, roofTile, house, 2.12, 0.01);
    kit.box([0.44, 0.88, 0.03], doorGrey, house, [-0.24, 0.62, 1.72], 0.01);
    for (let i = 0; i < 5; i++) kit.box([0.3, 0.02, 0.02], black, house, [-0.24, 0.32 + i * 0.05, 1.7], 0);
    kit.box([0.03, 0.09, 0.03], steel, house, [-0.42, 0.66, 1.69], 0.005);
    disc([[0, 0.17], [-0.17, -0.11], [0.17, -0.11]], 0.012, sign, house, [-0.24, 0.92, 1.695]);
    disc([[0.02, 0.1], [-0.045, 0], [0.005, 0], [-0.02, -0.08], [0.045, 0.025], [-0.005, 0.025]], 0.01, black, house, [-0.24, 0.92, 1.685]);
    for (let i = 0; i < 4; i++) kit.box([0.3, 0.03, 0.03], doorGrey, house, [0.33, 1.02 + i * 0.07, 1.725], 0.004);
    kit.bar('y', 0.035, 3.1, pole, house, [0, 3.2, FEED[0][2] + 0.09], 12);
    for (const y of [1.98, 2.05, 2.12]) kit.bar('y', 0.06, 0.03, ceramic, house, [0, y, FEED[0][2]], 16);
  }
  const [wy, wz] = wireAt(HOUSE, 0);
  const feed = kit.piece('kabelhaus', [0, 0, 0], house);
  tubeOf([[0, 1.3, FEED[0][2]], ...FEED.slice(1)], 0.017, wireCopper, feed, 24);
  kit.rod(FEED[FEED.length - 1], [0, wy, wz], 0.012, wireCopper, feed, 8);
  tubeOf(BACK, 0.022, black, feed, 40);
  const trees = [5.6, 11.6, 17.2].map((at, i) => {
    const tree = kit.piece('baum');
    kit.bar('y', 0.075, 1.5, bark, tree, [0, 0.85, 2.3], 10, 0.05);
    for (const [x, y, z, q] of [[0, 2.1, 2.3, 0.62], [0.36, 1.8, 2.25, 0.42], [-0.34, 1.88, 2.35, 0.44], [0.06, 2.6, 2.3, 0.4]]) kit.add(new IcosahedronGeometry(q * (1 - 0.06 * i), 2), leaves, tree, [x, y, z]);
    return { tree, at };
  });
  // Joints in the pavement and white lines on the road show how fast it goes.
  const row = (count: number, size: P3, material: MeshPhysicalMaterial): InstancedMesh => {
    const mesh = new InstancedMesh(new CylinderGeometry(0.5, 0.5, 1, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT2 * size[0], size[1], Math.SQRT2 * size[2]), material, count);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  };
  const joints = row(22, [0.014, 0.006, 1.3], palette.shell('#9C9789', 0.9));
  const seams = row(22, [0.016, 0.006, 0.83], palette.shell('#666C6A', 0.9));
  const lines = row(5, [1, 0.006, 0.09], palette.shell('#EFEFE8', 0.7));

  // --- wire ----------------------------------------------------------------------------------------------------------------------------------------------------
  const overhead = kit.piece('draht', [0, 1.25, 0]);
  const PARTS = 26;
  const wire = new InstancedMesh(new CylinderGeometry(0.014, 0.014, 1, 8), wireCopper, PARTS);
  wire.frustumCulled = false;

  // --- body: outlines at every height, from the middle of the back round one side to the middle of the front ----------------------------------------------------
  const half = (y: number): number => (y < CAR.sill ? CAR.half - 0.03 * smooth(0.9, UNDER, y) : y < CAR.lintel ? mix(CAR.half, 1.02, (y - CAR.sill) / (CAR.lintel - CAR.sill)) : mix(1.02, 0.86, clamp((y - CAR.lintel) / 0.44) ** 1.7));
  const nose = (y: number): number => (y < CAR.sill ? CAR.front - 0.12 * smooth(1.0, UNDER, y) : mix(CAR.front, 2.86, clamp((y - CAR.sill) / 1.38) ** 1.25));
  const stern = (y: number): number => (y < CAR.sill ? CAR.back + 0.08 * smooth(1.0, UNDER, y) : mix(CAR.back, -3.08, clamp((y - CAR.sill) / 1.38) ** 1.25));
  const POSTS = [-2.35, -1.45, -0.55, DOOR.from, DOOR.to, 2.1];
  const SIDE = [-2.55, ...POSTS.flatMap((x) => [x - 0.035, x + 0.035]), 2.25];
  const BEND = 9;
  const outline = (y: number, s: number, out = 0, shrink = 0): P3[] => {
    const h = half(y) + out - shrink;
    const [x0, x1] = [stern(y) - out + shrink * 0.6, nose(y) + out - shrink * 0.9];
    const [r0, r1] = [Math.min(0.3, h), Math.min(0.55, h)];
    return [
      [x0, y, 0],
      ...arc(r0, BEND, x0 + r0, -(h - r0), Math.PI, 1.5 * Math.PI).map(([x, z]): P3 => [x, y, -s * z]),
      ...SIDE.map((x): P3 => [clamp(x, x0 + r0, x1 - r1), y, s * h]),
      ...arc(r1, BEND, x1 - r1, -(h - r1), -0.5 * Math.PI, 0).map(([x, z]): P3 => [x, y, -s * z]),
      [x1 + 0.05, y, 0],
    ];
  };
  const LAST = 1 + 2 * (BEND + 1) + SIDE.length;
  const post = (k: number): number => 1 + BEND + 1 + 1 + 2 * k; // place of the left edge of a post in the outline
  const skin = (heights: number[], s: number, material: MeshPhysicalMaterial, parent: Object3D, from = 0, to = LAST, out = 0): void => {
    kit.loft(heights.map((y) => outline(y, s, out).slice(from, to + 1)), material, parent, s < 0);
  };
  const LOW = [UNDER, 0.5, 0.7, 0.95, CAR.sill];
  const BAND = [CAR.sill, 1.9, CAR.lintel];
  const [door0, door1] = [post(3) + 1, post(4)];
  const shellOf = (s: number, group: Object3D): void => {
    const gaps: [number, number][] = s > 0 ? [[0, door0], [door1, LAST]] : [[0, LAST]];
    for (const [a, b] of gaps) {
      skin(LOW, s, teal, group, a, b);
      skin(BAND, s, pane, group, a, b, -0.012);
      skin([0.92, 1.0], s, cream, group, a, b, 0.004);
    }
    if (s > 0) skin([UNDER, DOOR.low], s, teal, group, door0, door1);
    for (const k of POSTS.keys()) skin(BAND, s, cream, group, post(k), post(k) + 1, 0.002);
    // Corner posts at the front and at the back.
    skin(BAND, s, cream, group, 5, post(0) - 1, 0.002);
    skin(BAND, s, cream, group, LAST - BEND + 1, LAST - BEND + 3, 0.002);
    skin([CAR.lintel, 2.5, 2.66, 2.8], s, cream, group);
    skin([CAR.sill - 0.03, CAR.sill + 0.02], s, rubberShell, group, 0, LAST, 0.006);
    skin([CAR.lintel - 0.02, CAR.lintel + 0.03], s, rubberShell, group, 0, LAST, 0.006);
    for (const [down, material] of [[0, roofGrey], [0.035, ceiling]] as const)
      kit.loft([[2.8, 0], [2.88, 0.1], [2.96, 0.3], [3.0, 0.55], [CAR.roof, 0.86]].map(([y, by]) => outline(2.8, s, 0, by).map(([x, , z]): P3 => [x, y - down, z])), material, group, down ? s > 0 : s < 0);
  };
  const near = kit.piece('wagen', [0, 1.1, -1.0]);
  shellOf(-1, near);
  const far = kit.piece('wagen', [0, 1.1, 1.1]);
  shellOf(1, far);
  {
    // Cut edges: roof, front, back, floor.
    const at = (y: number, f: (y: number) => number, by: number): Corner => [f(y) + by, y];
    const front = (by: number, ys: number[]): Corner[] => ys.map((y) => at(y, nose, 0.05 - by));
    const rear = (by: number, ys: number[]): Corner[] => ys.map((y) => at(y, stern, by));
    const high = [CAR.lintel, 2.5, 2.66, 2.8];
    const T = 0.045;
    kit.face(shape([...rear(0, high), [-2.85, 2.94], [-2.45, CAR.roof], [2.1, CAR.roof], [2.6, 2.94], ...front(0, [...high].reverse()), ...front(T, high), [2.55, 2.89], [2.08, CAR.roof - T], [-2.43, CAR.roof - T], [-2.8, 2.89], ...rear(T, [...high].reverse())].reverse() as Corner[]), cut, far, 0);
    for (const edge of [rear, front]) kit.face(shape([...edge(0, LOW), ...edge(T, [...LOW].reverse())]), cut, far, 0);
    kit.face(shape([[stern(0.8) + T, 0.75], [nose(0.8) + 0.05 - T, 0.75], [nose(0.8) + 0.05 - T, CAR.floor], [stern(0.8) + T, CAR.floor]]), cut, far, 0);
  }
  const inside = kit.piece('wagen', [0, 1.1, 1.1]);
  kit.box([5.75, 0.06, 1.06], floorBrown, inside, [-0.2, 0.788, 0.53], 0.004);
  kit.box([0.4, 0.06, 0.74], floorBrown, inside, [2.87, 0.788, 0.37], 0.004);
  const nearFloor = kit.piece('wagen', [0, 1.1, -1.0]);
  kit.box([5.75, 0.06, 1.06], floorBrown, nearFloor, [-0.2, 0.788, -0.53], 0.004);
  kit.box([0.4, 0.06, 0.74], floorBrown, nearFloor, [2.87, 0.788, -0.37], 0.004);
  kit.box([5.0, 0.56, 0.02], lining, nearFloor, [-0.15, 1.11, -1.04], 0.004);
  kit.lid(nearFloor, [0, 0, -1.1]);
  kit.box([2.75, 0.56, 0.02], lining, inside, [-1.14, 1.11, 1.04], 0.004);
  kit.box([1.0, 0.56, 0.02], lining, inside, [1.85, 1.11, 1.04], 0.004);
  kit.box([0.96, 0.24, 0.3], floorBrown, inside, [0.8, 0.64, 0.87], 0.01);
  for (const x of [-2.3, -1.4, 0.18, 1.46]) kit.bar('y', 0.018, 2.0, yellow, inside, [x, 1.82, 0.36], 12);
  kit.bar('x', 0.016, 3.76, yellow, inside, [-0.42, 2.45, 0.36], 12);
  for (const x of [-2.0, -1.0, 0]) {
    tubeOf([[x, 2.45, 0.36], [x, 2.3, 0.33], [x, 2.3, 0.39], [x, 2.45, 0.36]], 0.007, black, inside, 12);
    kit.add(new RingGeometry(0.035, 0.05, 20), black, inside, [x, 2.24, 0.36], [0, Math.PI, 0]);
  }
  kit.box([4.6, 0.03, 0.16], lampOff, inside, [-0.5, 2.7, 0.3], 0.01).userData.moves = true;
  const seats = kit.piece('sitz', [0, 1.1, 1.1]);
  for (const x of [-2.55, -1.75, -0.95]) {
    kit.box([0.42, 0.09, 0.62], cloth, seats, [x, 1.24, 0.7], 0.035);
    kit.box([0.09, 0.56, 0.62], cloth, seats, [x - 0.2, 1.54, 0.7], 0.035, [0, 0, 0.1]);
    kit.box([0.06, 0.4, 0.4], frameGrey, seats, [x, 1.0, 0.75], 0.01);
    kit.bar('z', 0.014, 0.56, yellow, seats, [x - 0.23, 1.86, 0.7], 10);
  }
  const cab = kit.piece('pult', [0.5, 1.1, 0.5]);
  kit.box([0.42, 0.08, 0.44], cloth, cab, [2.0, 1.22, 0.42], 0.035);
  kit.box([0.08, 0.6, 0.42], cloth, cab, [1.81, 1.54, 0.42], 0.035, [0, 0, 0.12]);
  kit.bar('y', 0.04, 0.36, frameGrey, cab, [2.0, 1.0, 0.42], 14);
  kit.box([0.44, 0.09, 0.95], frameGrey, cab, [2.72, 1.36, 0.48], 0.02, [0, 0, -0.12]);
  kit.box([0.3, 0.5, 0.85], frameGrey, cab, [2.82, 1.08, 0.48], 0.02);
  for (const [x, z] of [[2.78, 0.2], [2.78, 0.62], [2.7, 0.74]]) kit.bar('y', 0.05, 0.02, chrome, cab, [x, 1.41, z], 20);
  const stick = kit.piece('hebel', [0.5, 1.1, 0.5]);
  kit.bar('y', 0.014, 0.2, chrome, stick, [0, 0.1, 0], 10);
  kit.ball(0.038, black, stick, [0, 0.22, 0]);
  const leaves2 = [0, 1].map((k) => {
    const leaf = kit.piece('tuer', [0, 1.1, 1.9]);
    const [a, b] = k ? [0.005, 0.5] : [-0.5, -0.005];
    const rows = (x: number, y: number): P3 => [x, y, half(y) + 0.012];
    const strip = (x0: number, x1: number, ys: number[], material: MeshPhysicalMaterial): void => void kit.loft(ys.map((y) => [rows(x0, y), rows(x1, y)]), material, leaf, true);
    strip(a, b, [DOOR.low, 0.6, 0.72], cream);
    strip(a, a + 0.05, [0.72, 0.95, CAR.sill, 1.9, 2.2], cream);
    strip(b - 0.05, b, [0.72, 0.95, CAR.sill, 1.9, 2.2], cream);
    strip(a, b, [2.2, CAR.lintel], cream);
    strip(a + 0.05, b - 0.05, [0.72, 0.95, CAR.sill, 1.9, 2.2], pane);
    kit.bar('y', 0.012, 0.7, yellow, leaf, [k ? 0.09 : -0.09, 1.3, 1.05], 8);
    return leaf;
  });
  const lights = [-1, 1].map((s) => {
    const lamp = kit.piece('lampe', s < 0 ? [0.4, 1.1, -1.0] : [0.4, 1.1, 1.1]);
    kit.bar('x', 0.12, 0.05, rubberShell, lamp, [3.25, 0.74, s * 0.44], 28);
    kit.bar('x', 0.1, 0.06, lampOff, lamp, [3.268, 0.74, s * 0.44], 28).userData.moves = true;
    kit.bar('x', 0.07, 0.04, tail, lamp, [-3.25, 0.74, s * 0.6], 24);
    const shine = glow(0.75, '#FFE9B8');
    shine.mesh.position.set(3.36, 0.74, s * 0.44);
    lamp.add(shine.mesh);
    return { lamp, shine };
  });
  kit.lid(near, [0, 0, -1.1]);

  // --- roof: control box, bell, pantograph --------------------------------------------------------------------------------------------------------------------------
  const box = kit.piece('kasten', [-0.6, 1.75, 0]);
  kit.box([0.8, 0.02, 0.7], frameGrey, box, [-0.5, CAR.roof + 0.015, 0], 0.004);
  kit.box([0.8, 0.24, 0.35], cream, box, [-0.5, 3.15, 0.175], 0.012);
  for (let i = 0; i < 3; i++) kit.bar('y', 0.05, 0.13, i === 1 ? copper : amber, box, [-0.78 + i * 0.13, 3.1, -0.16], 18);
  for (let i = 0; i < 6; i++) kit.box([0.012, 0.13, 0.12], steel, box, [-0.36 + i * 0.03, 3.1, -0.2], 0);
  const boxLid = kit.piece('kasten', [-0.6, 1.75, -0.8]);
  kit.box([0.8, 0.24, 0.35], cream, boxLid, [-0.5, 3.15, -0.175], 0.012);
  for (let i = 0; i < 5; i++) kit.box([0.5, 0.014, 0.01], rubberShell, boxLid, [-0.5, 3.09 + i * 0.03, -0.352], 0);
  kit.lid(boxLid, [0, 0, -0.7]);
  const cable = kit.piece('kabel', [-0.6, 0.7, 0]);
  tubeOf(CABLE.slice(1), 0.036, cover, cable, 110);
  const gong = kit.piece('glocke', [0.6, 1.7, 0]);
  kit.turned('y', [[0.02, 0.13], [0.07, 0.125], [0.115, 0.09], [0.14, 0.03], [0.165, 0], [0.155, 0], [0.13, 0.03], [0.1, 0.085], [0.06, 0.11], [0, 0.115]], brass, gong, [2.2, 3.06, 0], 40);
  kit.bar('y', 0.016, 0.16, steelDark, gong, [2.2, 3.1, 0], 10);
  const clapper = kit.piece('glocke', [0.6, 1.7, 0]);
  kit.rod([0, 0, 0], [0.13, 0.03, 0], 0.01, steelDark, clapper, 8);
  kit.ball(0.028, steel, clapper, [0.14, 0.03, 0]);

  const foot = kit.piece('buegel', [0, 1.65, 0]);
  for (const x of [-0.42, 0.3]) for (const z of [-0.32, 0.32]) {
    kit.bar('y', 0.024, 0.18, steelDark, foot, [PANTO.x + x, 3.1, z], 10);
    for (const y of [3.05, 3.09, 3.13]) kit.bar('y', 0.05, 0.022, ceramic, foot, [PANTO.x + x, y, z], 18);
  }
  for (const z of [-0.32, 0.32]) kit.bar('x', 0.02, 0.86, steelDark, foot, [PANTO.x - 0.06, PANTO.y - 0.02, z], 10);
  for (const x of [-0.42, 0, 0.3]) kit.bar('z', 0.02, 0.68, steelDark, foot, [PANTO.x + x, PANTO.y - 0.02, 0], 10);
  for (const z of [-0.12, 0.12]) {
    // The springs that press the strip against the wire.
    kit.bar('x', 0.01, 0.3, steelDark, foot, [PANTO.x + 0.15, PANTO.y + 0.03, z], 8);
    for (let i = 0; i < 13; i++) kit.bar('x', 0.026, 0.01, chrome, foot, [PANTO.x + 0.05 + i * 0.018, PANTO.y + 0.03, z], 12);
  }
  const lower = kit.piece('buegel', [0, 1.65, 0]);
  kit.rod([0, 0, 0], [PANTO.arm, 0, 0], 0.03, arm, lower, 16, 0.022);
  kit.bar('z', 0.035, 0.36, steelDark, lower, [0, 0, 0], 16);
  kit.bar('z', 0.026, 0.12, steelDark, lower, [PANTO.arm, 0, 0], 16);
  const upper = kit.piece('buegel', [0, 1.65, 0]);
  for (const s of [-1, 1]) kit.rod([-PANTO.tail * 0.2, 0, s * 0.03], [PANTO.arm, 0, s * 0.24], 0.014, arm, upper, 12);
  kit.rod([-PANTO.tail, 0, 0], [0.08, 0, 0], 0.016, arm, upper, 12);
  kit.rod([0.5, 0, -0.13], [0.5, 0, 0.13], 0.01, arm, upper, 8);
  kit.bar('z', 0.014, 0.52, steelDark, upper, [PANTO.arm, 0, 0], 10);
  const thin = kit.piece('buegel', [0, 1.65, 0]);
  kit.rod([0, 0, 0], [ROD.r, 0, 0], 0.01, steel, thin, 10);
  const strip = kit.piece('schleifstueck', [0, 1.95, 0]);
  for (const x of [-0.07, 0.07]) {
    kit.box([0.045, 0.022, 0.92], carbon, strip, [x, PANTO.strip - 0.011, 0], 0.004);
    tubeOf([[x, 0.032, -0.46], [x, 0.03, -0.56], [x, -0.03, -0.66], [x, -0.12, -0.7]], 0.012, steel, strip, 16);
    tubeOf([[x, 0.032, 0.46], [x, 0.03, 0.56], [x, -0.03, 0.66], [x, -0.12, 0.7]], 0.012, steel, strip, 16);
    kit.box([0.03, 0.016, 0.92], steel, strip, [x, 0.02, 0], 0.003);
  }
  for (const z of [-0.24, 0.24]) kit.box([0.2, 0.014, 0.03], steelDark, strip, [0, 0.008, z], 0.004);

  // --- under the floor ---------------------------------------------------------------------------------------------------------------------------------------------------
  const frame = kit.piece('rahmen', [0, 0.62, 0.9]);
  const beam = (group: Object3D, s: number): void => {
    kit.box([3.7, 0.1, 0.05], frameGrey, group, [0, 0.64, s * 0.74], 0.01);
    for (const x of AXLES) {
      kit.box([0.2, 0.2, 0.08], steelDark, group, [x, WHEEL, s * 0.67], 0.02);
      for (const d of [-0.16, 0.16]) for (let i = 0; i < 6; i++) kit.bar('y', 0.05, 0.014, steel, group, [x + d, 0.44 + i * 0.025, s * 0.7], 14);
      kit.box([0.44, 0.03, 0.1], steelDark, group, [x, 0.42, s * 0.7], 0.006);
    }
  };
  beam(frame, 1);
  for (const x of [-1.8, -0.7, 0.42, 1.8]) kit.box([0.06, 0.09, 1.46], frameGrey, frame, [x, 0.66, 0], 0.006);
  const nearFrame = kit.piece('rahmen', [0, 0.62, -1.7]);
  beam(nearFrame, -1);
  kit.lid(nearFrame, [0, 0, -0.9]);

  const steelTyres: Object3D[] = [];
  const rubberTyres: Object3D[] = [];
  const sets = AXLES.map(() => {
    const set = kit.piece('rad', [0, 0, -0.15]);
    kit.bar('z', 0.045, 1.24, steel, set, [0, 0, 0], 20);
    for (const s of [-1, 1]) {
      const material = s < 0 ? web : webFar;
      disc(arc(0.285, 48), 0.03, material, set, [0, 0, s * TRACK], ...[0, 1, 2, 3, 4].map((i) => arc(0.05, 14, 0.175 * Math.cos((i * 2 * Math.PI) / 5), 0.175 * Math.sin((i * 2 * Math.PI) / 5))));
      kit.turned('z', [[-0.05, 0.045], [-0.05, 0.085], [0.05, 0.085], [0.05, 0.045]], material, set, [0, 0, s * TRACK], 28);
      const tyre = new Group();
      const [i, o] = [s * -0.055, s * 0.045];
      kit.turned('z', ([[0.28, i], [0.367, i], [0.367, i * 0.72], [WHEEL, i * 0.45], [WHEEL - 0.004, o], [0.28, o], [0.28, i]] as P2[]).map(([q, z]): P2 => [z, q]), bright, tyre, [0, 0, s * TRACK], 56);
      const soft = new Group();
      kit.turned('z', [[-0.07, 0.28], [-0.07, 0.325], [-0.045, WHEEL], [0.045, WHEEL], [0.07, 0.325], [0.07, 0.28], [-0.07, 0.28]], rubber, soft, [0, 0, s * TRACK], 56);
      for (let k = 0; k < 24; k++) kit.box([0.018, 0.012, 0.13], rubber, soft, [(WHEEL + 0.002) * Math.cos((k * Math.PI) / 12), (WHEEL + 0.002) * Math.sin((k * Math.PI) / 12), s * TRACK], 0.002, [0, 0, (k * Math.PI) / 12 + Math.PI / 2]);
      set.add(tyre, soft);
      steelTyres.push(tyre);
      rubberTyres.push(soft);
    }
    return set;
  });
  const big = kit.piece('zahnrad', [0.62, 0, -1.25]);
  const hole = (n: number, at: number, r: number): Corner[][] => Array.from({ length: n }, (_, i) => arc(r, 16, at * Math.cos((i / n) * 2 * Math.PI), at * Math.sin((i / n) * 2 * Math.PI)));
  disc(toothed(TEETH.wheel, radius(TEETH.wheel), TALL), 0.07, amber, big, [0, 0, GEAR_Z], ...hole(6, 0.135, 0.042), arc(0.045, 24));
  kit.turned('z', [[-0.05, 0.045], [-0.05, 0.075], [0.05, 0.075], [0.05, 0.045]], amber, big, [0, 0, GEAR_Z], 24);

  const motor = kit.piece('motor', [-0.45, 0, -1.2]);
  const [R, Z0, Z1] = [0.2, -0.15, 0.34];
  kit.turned('z', [[Z0, R], [Z1 - 0.03, R], [Z1, R - 0.03], [Z1, 0]], housing, motor, [0, 0, 0], 48);
  kit.turned('z', [[Z0, R - 0.016], [Z1 - 0.03, R - 0.016]], iron, motor, [0, 0, 0], 48);
  for (let i = 0; i < 9; i++) kit.box([0.02, 0.012, 0.36], steelDark, motor, [(R + 0.004) * Math.cos(0.5 + i * 0.27), (R + 0.004) * Math.sin(0.5 + i * 0.27), 0.08], 0.002, [0, 0, 0.5 + i * 0.27]);
  kit.add(new RingGeometry(R - 0.016, R, 60), cut, motor, [0, 0, Z0], [0, Math.PI, 0]);
  for (const x of [-0.14, 0.14]) kit.box([0.07, 0.05, 0.3], housing, motor, [x, 0.19, 0.12], 0.01);
  const coils = kit.piece('spule', [-0.45, 0, -1.2]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI + Math.PI / 6;
    const at = (r: number, z: number): P3 => [r * Math.cos(a), r * Math.sin(a), z];
    kit.box([0.062, 0.05, 0.3], iron, coils, at(0.146, 0.06), 0.006, [0, 0, a]);
    kit.box([0.012, 0.13, 0.3], iron, coils, at(0.122, 0.06), 0.004, [0, 0, a]);
    for (const d of [-0.038, 0.038]) kit.box([0.046, 0.022, 0.34], copper, coils, [at(0.152, 0)[0] - d * Math.sin(a), at(0.152, 0)[1] + d * Math.cos(a), 0.06], 0.008, [0, 0, a]);
    kit.box([0.046, 0.096, 0.02], copper, coils, at(0.152, -0.115), 0.008, [0, 0, a]);
  }
  const rotor = kit.piece('laeufer', [0.2, 0, -1.3]);
  kit.bar('z', 0.108, 0.28, iron, rotor, [0, 0, 0.06], 48);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI;
    kit.box([0.026, 0.016, 0.31], copper, rotor, [0.097 * Math.cos(a), 0.097 * Math.sin(a), 0.055], 0.004, [0, 0, a]);
  }
  kit.bar('z', 0.05, 0.03, steelDark, rotor, [0, 0, -0.1], 24);
  kit.bar('z', 0.02, 0.62, chrome, rotor, [0, 0, 0], 18);
  disc(toothed(TEETH.pinion, radius(TEETH.pinion), TALL), 0.085, chrome, rotor, [0, 0, GEAR_Z], arc(0.02, 14));
  const cap = kit.piece('motor', [-1.0, 0, -1.3]);
  kit.turned('z', [[Z0, R], [Z0 - 0.03, R - 0.02], [Z0 - 0.045, 0.05], [Z0 - 0.045, 0.022]], housing, cap, [0, 0, 0], 48);
  for (let i = 0; i < 6; i++) kit.bar('z', 0.013, 0.02, steelDark, cap, [0.165 * Math.cos(i * 1.047), 0.165 * Math.sin(i * 1.047), Z0 - 0.04], 8);
  kit.lid(cap, [-0.1, 0, -0.8]);

  const shoes = [-1, 1].map((s) => {
    const shoe = kit.piece('magnet', [s < 0 ? -1.15 : 0, 0, s < 0 ? -1.15 : 0.2]);
    kit.box([0.78, 0.045, 0.07], steelDark, shoe, [0, 0.0225, 0], 0.006);
    for (let i = 0; i < 6; i++) kit.box([0.115, 0.03, 0.072], iron, shoe, [-0.325 + i * 0.13, 0.016, 0], 0.004);
    kit.box([0.66, 0.07, 0.085], copper, shoe, [0, 0.082, 0], 0.012);
    kit.box([0.72, 0.03, 0.09], steelDark, shoe, [0, 0.13, 0], 0.006);
    for (const x of [-0.3, 0.3]) kit.box([0.03, 0.08, 0.03], steelDark, shoe, [x, 0.18, 0], 0.004);
    return shoe;
  });
  const hangers = [-1, 1].map((s) => {
    const hanger = kit.piece('magnet', [s < 0 ? -1.15 : 0, 0, s < 0 ? -1.15 : 0.2]);
    for (const x of [-0.3, 0.3]) {
      kit.bar('y', 0.012, 0.42, steel, hanger, [x, 0.41, 0], 10);
      for (let i = 0; i < 7; i++) kit.bar('y', 0.03, 0.01, chrome, hanger, [x, 0.36 + i * 0.024, 0], 12);
    }
    kit.box([0.72, 0.04, 0.05], frameGrey, hanger, [0, 0.62, 0], 0.006);
    return hanger;
  });

  kit.bake();
  for (const tyre of rubberTyres) tyre.visible = false;
  street.add(joints, seams, lines);
  overhead.add(wire);
  const power = kit.piece('strom');
  const beads = new InstancedMesh(new SphereGeometry(0.03, 10, 8), palette.solid('#FFE27A', 0.4, 0, { emissive: '#FFB321', emissiveIntensity: 0.95 }), 240);
  beads.frustumCulled = false;
  power.add(beads);
  const spark = glow(0.55, '#CFEBFF');
  root.add(spark.mesh);

  // --- putting everything in its place --------------------------------------------------------------------------------------------------------------------------------------
  let tram = new Tram();
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let riding: number | null = null;
  const put = new Matrix4();
  const [here, there, size, turn, upward] = [new Vector3(), new Vector3(), new Vector3(1, 1, 1), new Quaternion(), new Vector3(0, 1, 0)];
  const straight = new Quaternion();
  const none = new Matrix4().makeScale(0, 0, 0);

  /** Things in the street grow at one edge and shrink at the other. */
  const pass = (group: Group, at: number, away = 0): void => {
    const x = passes(at, tram.pos);
    const s = smooth(EDGE + 0.05, EDGE - 0.4, Math.abs(x)) * (1 - away);
    group.visible = s > 0.01;
    group.scale.setScalar(Math.max(s, 0.01));
    kit.put(group, x, 0.12 * (1 - s), 1.9 * (1 - s));
  };
  /** A row of equal pieces every `step` metres, cut off at the edge of the street. */
  const lay = (mesh: InstancedMesh, step: number, long: number, y: number, z: number): void => {
    const first = Math.ceil((tram.pos - EDGE - long) / step);
    for (let i = 0; i < mesh.count; i++) {
      const x = (first + i) * step - tram.pos;
      const [a, b] = [clamp(x - long / 2, -EDGE, EDGE), clamp(x + long / 2, -EDGE, EDGE)];
      if (b - a < 0.002) mesh.setMatrixAt(i, none);
      else mesh.setMatrixAt(i, put.compose(here.set((a + b) / 2, y, z), straight, size.set((b - a) / long, 1, 1)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const arrange = (): void => {
    const { pos } = tram;
    masts.forEach((mast, k) => pass(mast, MASTS[k], smooth(0, 0.5, phases.apart)));
    trees.forEach(({ tree, at }) => pass(tree, at, smooth(0, 0.5, phases.apart)));
    pass(house, HOUSE);
    lay(joints, 0.5, 0.014, 0.121, 2.02);
    lay(seams, 0.5, 0.016, 0.0015, 0);
    lay(lines, 3, 1, 0.0015, -1.5);
    for (let i = 0; i < PARTS; i++) {
      const [x0, x1] = [mix(-EDGE, EDGE, i / PARTS), mix(-EDGE, EDGE, (i + 1) / PARTS)];
      const [a, b] = [wireAt(x0, pos), wireAt(x1, pos)];
      here.set(x0, a[0] + 0.014, a[1]);
      there.set(x1, b[0] + 0.014, b[1]).sub(here);
      const long = there.length();
      turn.setFromUnitVectors(upward, there.divideScalar(long));
      wire.setMatrixAt(i, put.compose(here.addScaledVector(there, long / 2), turn, size.set(1, long + 0.004, 1)));
    }
    wire.instanceMatrix.needsUpdate = true;

    const { lower: a, upper: b, knee, tail: end, head } = reachFor(tram.high);
    kit.put(lower, PANTO.x, PANTO.y, 0, Math.PI - a);
    kit.put(upper, PANTO.x + knee[0], PANTO.y + knee[1], 0, b);
    kit.put(thin, PANTO.x + ROD.at[0], PANTO.y + ROD.at[1], 0, Math.atan2(end[1] - ROD.at[1], end[0] - ROD.at[0]));
    kit.put(strip, PANTO.x + head[0], PANTO.y + tram.high - PANTO.strip, 0);
    spark.mesh.position.set(PANTO.x, PANTO.y + tram.high + 0.02, wireAt(PANTO.x, pos)[1]);
    spark.set(tram.spark * (phases.apart > 0.02 ? 0 : 1));

    sets.forEach((set, k) => kit.put(set, AXLES[k], WHEEL, 0, wheelTurn(pos)));
    kit.put(big, AXLES[0], WHEEL, 0, wheelTurn(pos));
    for (const part of [motor, coils, cap]) kit.put(part, MOTOR[0], MOTOR[1], 0);
    kit.put(rotor, MOTOR[0], MOTOR[1], 0, motorTurn(pos));
    for (const t of steelTyres) t.visible = !tram.rubber;
    for (const t of rubberTyres) t.visible = tram.rubber;
    [-1, 1].forEach((s, k) => {
      kit.put(shoes[k], 0, 0.055 * (1 - tram.magnet) + 0.002, s * TRACK);
      kit.put(hangers[k], 0, 0, s * TRACK);
    });
    const open = smooth(0, 1, tram.door);
    leaves2.forEach((leaf, k) => kit.put(leaf, (DOOR.from + DOOR.to) / 2 + (k ? 1 : -1) * 0.48 * smooth(0.2, 1, open), 0, 0.06 * smooth(0, 0.3, open)));
    kit.put(stick, 2.66, 1.4, 0.36, -0.12 - 0.5 * tram.lever);
    const hit = tram.since < 0.12 ? 1 - Math.abs(tram.since / 0.06 - 1) : 0;
    kit.put(clapper, 1.96, 3.1, 0, 0.14 + 0.35 * (1 - hit) - 0.12);
    const lit = tram.parked && riding === null ? 0 : 1;
    lampOff.emissiveIntensity = lit * 0.9;
    for (const { shine } of lights) shine.set(lit * 0.55 * (1 - phases.apart));

    // Grains of current. They stand still as long as the way is not closed.
    const { there: outside, through } = ways(tram);
    const shift = ((tram.phase % GRAINS) + GRAINS) % GRAINS;
    const gapped = !tram.touches;
    let n = 0;
    const bead = ([x, y, z]: P3): void => {
      if (n < beads.count && Math.abs(x) < EDGE) beads.setMatrixAt(n++, put.compose(here.set(x, y, z), straight, size.setScalar(1)));
    };
    if (phases.apart < 0.02 && !(tram.parked && riding === null)) {
      for (let s = shift - GRAINS; outside.long + s > 0; s -= GRAINS) bead(outside.at(outside.long + s));
      // Rubber does not let the current down to the rail.
      const [soft, ground] = [through.ends[AT.home + 4] + 0.17, through.ends[AT.home + 5]];
      for (let s = shift; s < through.long; s += GRAINS) {
        if (gapped && s < through.ends[1]) continue;
        if (tram.rubber && s > soft && s < ground) continue;
        bead(through.at(s));
      }
    }
    for (let i = n; i < beads.count; i++) beads.setMatrixAt(i, none);
    beads.instanceMatrix.needsUpdate = true;
    kit.setPhases(phases);
  };

  arrange();
  return {
    root,
    home: { direction: [1.6, 1.7, -8], target: [0, 2.45, 0], size: [8.3, 5.5], apartZoom: 0.3, apartShift: [0, 0.65, 0] },
    footprint: [4.4, 2.6],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      tram.parked = !on;
      tram.alone = on;
      tram.up = on || tram.v > 0;
      tram.lever = 0;
      if (on) tram.open = false;
    },
    input(control, value) {
      if (control === 'fahren') {
        if (value !== 0) tram.alone = false;
        tram.lever = clamp(value, -1, 1);
      }
      if (control === 'buegel' && value > 0.5 && !tram.parked) tram.up = !tram.up;
      if (control === 'klingel' && value > 0.5) tram.ring();
    },
    value: (control) => (control === 'fahren' ? tram.lever : 0),
    step(dt) {
      if (riding !== null) return false;
      const { idle } = tram;
      tram.step(dt);
      if (idle && tram.idle) return false;
      arrange();
      return true;
    },
    setExperiment(on) {
      // Other wheels: it begins from standing still.
      tram.rubber = on;
      tram.v = 0;
      tram.amps = 0;
      if (on) Object.assign(tram, { parked: false, alone: true, up: true });
      arrange();
    },
    pathAt(s, out) {
      const { at } = rideAt(s);
      return out.set(...at).add(root.position);
    },
    ride(s) {
      if (s === null) {
        if (riding === null) return;
        riding = null;
        const { parked, alone, strokes } = tram;
        tram = new Tram();
        // The strokes go on counting: a changed number would ring the bell.
        Object.assign(tram, { parked, alone, strokes, up: !parked });
        arrange();
        return;
      }
      riding = s;
      const ride = rideAt(s);
      const { parked, alone, strokes } = tram;
      tram = Object.assign(ride.tram, { parked, alone, strokes, phase: ride.way });
      arrange();
    },
    sound: (): Sound => ({ tones: [], hiss: 0, tongues: [{ hz: 1245, count: tram.strokes, power: riding === null ? 0.9 : 0, level: 1 }] }),
    tap(part) {
      if (part === 'glocke') {
        tram.ring();
        return true;
      }
      if (part === 'tuer' && tram.v === 0) {
        tram.open = !tram.open;
        return true;
      }
      return false;
    },
  };
}
