import { BoxGeometry, CylinderGeometry, DodecahedronGeometry, Euler, ExtrudeGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type MeshPhysicalMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Lorry } from '../../engine/lorry';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BODY, EMPTIES, EMPTY, GAP, LIFT, LONG, MOST, PIVOT, PLATE, PUSH, RAIL, RAISED, ROOM, START, STROKES, SWING, TIP, TIPS, calm, edge, entered, filled, hinge, lane, order, out, parked, press, pushed, raised, step as advance, swingFoot, swingHead, thick, tipped, type Truck } from './motion';

const SCALE = 0.95; // one metre in the hall
const AXIS: P2 = [-1.28, 2.72]; // the tail turns about this
const Z = 0.62; // half the width of hopper and plates
const chance = (i: number): number => (((Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1) + 1) % 1;

/** Small dustcart that is loaded at the back, metres. The cab is on the left (+x). */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, chrome } = palette;
  root.scale.setScalar(SCALE);
  const orange = palette.shell('#E07A26', 0.34, 0, { side: 2, clearcoat: 0.7 });
  const white = palette.shell('#EDEAE1', 0.38, 0, { side: 2, clearcoat: 0.5 });
  const lining = palette.shell('#97A1A4', 0.6, 0.25, { side: 2 });
  const iron = palette.solid('#5C666A', 0.5, 0.35);
  const hard = palette.solid('#7C878B', 0.42, 0.6, { side: 2 });
  const yellow = palette.solid('#E3A23A', 0.42, 0.15, { side: 2 });
  const shield = palette.solid('#6F9A8D', 0.45, 0.1, { side: 2 });
  const barrel = palette.solid('#3C4649', 0.4, 0.4);
  const beacon = palette.solid('#E9A53A', 0.4, 0, { clearcoat: 0.5 });
  const binGreen = palette.early(palette.shell('#4E8A5C', 0.5, 0, { side: 2, clearcoat: 0.2 }));
  const rubber = palette.solid('#2B3032', 0.85);
  const lorry = new Lorry(kit);

  /** A sheet or bar with the outline seen from the side, from z0 to z1. */
  const slab = (corners: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Group): void => {
    kit.add(new ExtrudeGeometry(shape(corners), { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, z0), material, parent);
  };
  /** Far half, near half and the red cut between them. */
  const both = (corners: Corner[], half: number, material: MeshPhysicalMaterial, far: Group, near: Group): void => {
    slab(corners, 0, half, material, far);
    slab(corners, -half, 0, material, near);
    kit.face(shape(corners), cut, far, -0.001);
  };
  const box = (x0: number, x1: number, y0: number, y1: number): Corner[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  // --- chassis and cab -------------------------------------------------------------------------------------------
  const frame = kit.piece('rahmen');
  for (const z of [-0.38, 0.38]) kit.box([4.55, 0.2, 0.08], iron, frame, [0.75, 0.82, z], 0.01);
  for (const x of [-1.4, -0.6, 0.5, 1.5]) kit.box([0.08, 0.15, 0.7], iron, frame, [x, 0.82, 0], 0);
  for (const s of [-1, 1]) {
    slab([[-0.98, 0.6], [-0.98, 0.92, 0.2], [0.18, 0.92, 0.2], [0.18, 0.6], [0.15, 0.6], [0.15, 0.89, 0.18], [-0.95, 0.89, 0.18], [-0.95, 0.6]], s * 0.76 - 0.25, s * 0.76 + 0.25, rubber, frame);
    kit.box([0.75, 0.34, 0.3], steelDark, frame, [0.72, 0.62, s * 0.66], 0.03);
  }
  const wheels = kit.piece('raeder', [0, -0.45, 0]);
  for (const s of [-1, 1]) {
    lorry.wheel(wheels, 2.35, s * 0.86, s, 0.42, 0.25);
    for (const z of [0.62, 0.89]) lorry.wheel(wheels, -0.4, s * z, s, 0.42, 0.23);
  }
  for (const x of [2.35, -0.4]) kit.bar('z', 0.06, 1.6, steelDark, wheels, [x, 0.42, 0], 20);
  const cab = kit.piece('fahrerhaus', [0.75, 0.1, 0]);
  lorry.cab(cab, { back: 1.5, front: 3.2, low: 0.42, floor: 0.95, sill: 1.6, roof: 2.55, half: 0.97, paint: orange, bumper: white, beacon });

  // --- body with the push plate ------------------------------------------------------------------------------------------
  const { back, floor, roof, half } = BODY;
  const front = 1.36;
  const HIGH: P3 = [0, 1.75, 0];
  const [body, bodyNear] = [kit.piece('aufbau', HIGH), kit.piece('aufbau', [0, 1.75, -0.6])];
  both(box(back + 0.02, front, floor - 0.05, floor), half + 0.05, lining, body, bodyNear);
  both(box(back + 0.02, front, roof, roof + 0.05), half + 0.05, white, body, bodyNear);
  both(box(front - 0.05, front, floor, roof), half + 0.05, white, body, bodyNear);
  for (const [s, g] of [[1, body], [-1, bodyNear]] as const) {
    slab(box(back + 0.02, front, floor - 0.05, roof + 0.05), s * (half + 0.025) - 0.025, s * (half + 0.025) + 0.025, white, g);
    for (let i = 0; i <= 4; i++) kit.box([0.07, roof - floor + 0.1, 0.05], white, g, [mix(back + 0.055, front - 0.035, i / 4), (roof + floor) / 2, s * (half + 0.07)], 0.012);
    kit.box([front - back - 0.02, 0.09, 0.055], orange, g, [(front + back) / 2 + 0.01, floor + 0.02, s * (half + 0.072)], 0.01);
    kit.box([front - back - 0.02, 0.07, 0.055], white, g, [(front + back) / 2 + 0.01, roof + 0.01, s * (half + 0.072)], 0.01);
  }
  kit.lid(bodyNear, [0, 0.1, -0.9]);
  const PUSHER: P3 = [-1, 1.45, 0];
  const [plate, plateNear] = [kit.piece('schild', PUSHER), kit.piece('schild', PUSHER)];
  both([[0, floor + 0.02], [0.05, floor + 0.02], [0.05, roof - 0.03], [0, roof - 0.03]], half - 0.03, shield, plate, plateNear);
  for (const [s, g] of [[1, plate], [-1, plateNear]] as const)
    for (const z of [0.3, 0.68]) slab([[0.05, floor + 0.05], [0.3, floor + 0.05], [0.12, 1.75], [0.05, roof - 0.1]], s * z - 0.02, s * z + 0.02, shield, g);
  kit.box([0.12, 0.1, 0.16], steelDark, plate, [0.09, 2.2, 0], 0.01);
  kit.lid(plateNear, [0, 0.1, -0.9]);
  const stages = [0.075, 0.058, 0.041].map((r, i) => {
    const g = kit.piece('teleskop', [0, 3.3, 0]);
    kit.bar('x', r, 1, i ? chrome : barrel, g, [0.5, 0, 0], 24);
    kit.bar('x', r + 0.012, 0.05, steelDark, g, [i === 2 ? 0.985 : 0.975, 0, 0], 24);
    return g;
  });

  // --- the tail: everything in it goes up with it when the cart is emptied ---------------------------------------------------------
  const swing = kit.piece(null);
  const tail = new Group();
  tail.position.set(-AXIS[0], -AXIS[1], 0);
  swing.add(tail);
  const A_TAIL: P3 = [-1.5, 1.15, 0];
  const [hood, hoodNear] = [kit.piece('heck', A_TAIL, tail), kit.piece('heck', [A_TAIL[0], A_TAIL[1], -0.7], tail)];
  const outline: Corner[] = [[-1.3, 0.95], [-1.3, 2.63], [-1.16, 2.63], [-1.16, 3.18], [-2.2, 3.18, 0.12], [-2.97, 2.66, 0.08], [-2.97, 2.42, 0.04], [-3.53, 1.28, 0.05], [-3.53, 1.02, 0.05], [-3.02, 0.47, 0.12], [-2.1, 0.44, 0.1], [-1.6, 0.84]];
  for (const [s, g] of [[1, hood], [-1, hoodNear]] as const) {
    slab(outline, s * 0.835 - 0.02, s * 0.835 + 0.02, orange, g);
    kit.box([0.1, 0.24, 0.02], beacon, g, [-3.43, 1.12, s * 0.862], 0.005);
    // Rail for the carriage.
    const [a, b] = [hinge(0.02), hinge(RAIL.way + 0.84)];
    kit.rod([a[0], a[1], s * 0.79], [b[0], b[1], s * 0.79], 0.03, steel, g, 10);
  }
  const sheet = 0.045;
  both([[-1.16, 2.63], [-1.16, 3.18], [-2.2, 3.18], [-2.97, 2.66], [-2.97, 2.42], [-2.97 + sheet, 2.42], [-2.97 + sheet, 2.63], [-2.187, 3.18 - sheet], [-1.16 - sheet, 3.18 - sheet], [-1.16 - sheet, 2.63]], 0.82, orange, hood, hoodNear);
  kit.lid(hoodNear, [-0.1, 0.1, -0.9]);

  // The floor of the hopper follows the edge of the plate: first round, then up.
  const [tub, tubNear] = [kit.piece('wanne', [-1.5, 0.05, 0], tail), kit.piece('wanne', [-1.5, 0.05, 0], tail)];
  const [R0, R1] = [PLATE.long + GAP, PLATE.long + GAP + sheet];
  const bowl = (r: number): P2[] => Array.from({ length: 19 }, (_, i) => edge(0, mix((199 * Math.PI) / 180, PLATE.shut, i / 18), r));
  const crest = edge(RAIL.way + 0.02, PLATE.shut, R0);
  both([...bowl(R0), crest, [-1.33, 1.02], [-1.33 - sheet, 1.0], [crest[0] + 0.004, crest[1] - 0.12], ...bowl(R1).reverse()].map(([x, y]): Corner => [x, y]), Z + 0.04, hard, tub, tubNear);
  kit.lid(tubNear, [0, -0.1, -0.7]);

  const A_CARRIAGE: P3 = [-1.9, 2.3, 0];
  const [slide, slideNear] = [kit.piece('tragplatte', A_CARRIAGE, tail), kit.piece('tragplatte', A_CARRIAGE, tail)];
  both(box(-0.02, SWING.foot + 0.05, 0.01, 0.06), Z, yellow, slide, slideNear);
  for (const [s, g] of [[1, slide], [-1, slideNear]] as const) {
    for (const z of [0.18, 0.5]) slab([[0.05, 0.06], [SWING.foot, 0.06], [SWING.foot, 0.1], [0.1, 0.13]], s * z - 0.012, s * z + 0.012, yellow, g);
    for (const x of [0.08, 0.78]) kit.bar('z', 0.045, 0.1, steelDark, g, [x, 0.03, s * 0.72], 20);
    kit.box([0.06, 0.07, 0.08], steelDark, g, [SWING.foot, 0.03, s * 0.34], 0.01);
  }
  kit.lid(slideNear, [0, 0.1, -0.7]);
  const A_PLATE: P3 = [-3.0, 1.2, 0];
  const [wing, wingNear] = [kit.piece('pressplatte', A_PLATE, tail), kit.piece('pressplatte', A_PLATE, tail)];
  both([[0, -0.07], [0.6, -0.1], [PLATE.long, -0.02], [PLATE.long, 0.01], [0.6, -0.035], [0, 0]], Z, yellow, wing, wingNear);
  for (const [s, g] of [[1, wing], [-1, wingNear]] as const) {
    const lug: P2 = [SWING.lever * Math.cos(SWING.turn), SWING.lever * Math.sin(SWING.turn)];
    for (const d of [-0.035, 0.035]) slab([[0, 0.02, 0.02], [lug[0] - 0.05, lug[1] - 0.03, 0.03], [lug[0] + 0.05, lug[1] - 0.04, 0.03], [0.5, -0.09]], s * 0.34 + d - 0.01, s * 0.34 + d + 0.01, yellow, g);
    kit.bar('z', 0.022, 0.12, steelDark, g, [lug[0], lug[1], s * 0.34], 16);
    kit.bar('z', 0.045, Z, steel, g, [0, -0.03, (s * Z) / 2], 20);
  }
  kit.lid(wingNear, [0, -0.1, -0.7]);

  /** Hydraulic cylinder between two points of the side view. */
  const cylinder = (part: string, r: number, tube: number, rod: number, z: number, apart: P3): ((foot: P2, head: P2) => void) => {
    const [a, b] = [kit.piece(part, apart, tail), kit.piece(part, apart, tail)];
    kit.bar('x', r, tube, barrel, a, [tube / 2, 0, 0], 24);
    kit.bar('x', r * 1.12, 0.05, steelDark, a, [tube - 0.025, 0, 0], 24);
    kit.bar('z', r * 0.8, r * 2.2, steelDark, a, [0, 0, 0], 16);
    kit.bar('x', r * 0.55, rod, chrome, b, [-rod / 2, 0, 0], 20);
    kit.bar('z', r * 0.75, r * 1.8, steelDark, b, [0, 0, 0], 16);
    if (z < 0) for (const g of [a, b]) kit.lid(g, [0, 0, -0.7]);
    return (foot, head) => {
      const turn = Math.atan2(head[1] - foot[1], head[0] - foot[0]);
      kit.put(a, foot[0], foot[1], z, turn);
      kit.put(b, head[0], head[1], z, turn);
    };
  };
  const lifts = [0.74, -0.74].map((z) => cylinder('zylinder', 0.05, 1.32, 1.22, z, A_TAIL));
  const swings = [0.34, -0.34].map((z) => cylinder('zylinder', 0.045, 0.59, 0.56, z, A_CARRIAGE));

  // --- lifter and container --------------------------------------------------------------------------------------------------
  const A_BIN: P3 = [-2.15, 0, 0];
  const bracket = kit.piece('schuettung', [-1.7, 0.15, 0], tail);
  for (const z of [-0.6, 0.6]) slab([[-3.42, 1.0], [-3.53, 1.0], [-3.62, 1.5, 0.05], [-3.48, 1.56, 0.05], [-3.42, 1.3]], z - 0.03, z + 0.03, steelDark, bracket);
  kit.bar('z', 0.035, 1.34, steel, bracket, [PIVOT[0], PIVOT[1], 0], 20);
  const arms = kit.piece('schuettung', [-1.7, 0.15, 0], tail);
  for (const z of [-0.5, 0.5]) {
    slab([[0.05, 0.05, 0.04], [0.05, -0.05], [-0.09, -0.62, 0.03], [-0.15, -0.62, 0.03], [-0.13, -0.12], [-0.05, 0.05, 0.04]], z - 0.025, z + 0.025, yellow, arms);
  }
  kit.box([0.05, 0.05, 1.05], yellow, arms, [-0.12, -0.12, 0], 0.01);
  kit.box([0.05, 0.05, 1.05], yellow, arms, [-0.115, -0.58, 0], 0.01);
  for (let i = 0; i < 9; i++) kit.box([0.03, 0.07, 0.04], yellow, arms, [-0.155, -0.13, mix(-0.44, 0.44, i / 8)], 0);
  const bin = kit.piece('tonne', A_BIN);
  const lean = 0.055;
  for (const [x, a] of [[-0.21, -lean], [-0.87, lean]] as const) kit.box([0.025, 1.06, 1.0], binGreen, bin, [x, -0.72, 0], 0.004, [0, 0, a]);
  for (const s of [-1, 1]) kit.box([0.66, 1.06, 0.025], binGreen, bin, [-0.54, -0.72, s * 0.5], 0.004, [s * lean, 0, 0]);
  kit.box([0.6, 0.03, 0.95], binGreen, bin, [-0.54, -1.25, 0], 0.004);
  for (const s of [-1, 1]) {
    kit.box([0.8, 0.05, 0.05], binGreen, bin, [-0.54, -0.2, s * 0.54], 0.012);
    kit.box([0.05, 0.05, 1.1], binGreen, bin, [-0.54 + s * 0.375, -0.2, 0], 0.012);
    kit.bar('z', 0.03, 0.12, steelDark, bin, [-0.54, -0.35, s * 0.57], 16);
    for (const x of [-0.78, -0.3]) {
      kit.bar('z', 0.08, 0.045, rubber, bin, [x, -1.42, s * 0.36], 20);
      kit.box([0.06, 0.12, 0.08], steelDark, bin, [x, -1.32, s * 0.36], 0.005);
    }
  }
  const lid = kit.piece('tonne', [0, 0, 0], bin);
  kit.box([0.8, 0.03, 1.08], binGreen, lid, [0.4, 0, 0], 0.01);
  kit.box([0.6, 0.02, 0.8], binGreen, lid, [0.4, 0.022, 0], 0.008);
  for (const z of [-0.35, 0.35]) kit.bar('z', 0.022, 0.12, steelDark, lid, [0, 0, z], 14);

  kit.bake();

  // --- rubbish: a few kinds of things, many of each ---------------------------------------------------------------------------
  const EACH = 24;
  const MANY = (MOST + ROOM + 1) * EACH;
  const plain = palette.solid('#FFFFFF', 0.75, 0, { flatShading: true });
  const joined = (...parts: BufferGeometry[]): BufferGeometry => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  const kinds: { geometry: BufferGeometry; colours: string[] }[] = [
    { geometry: new BoxGeometry(1.5, 1.05, 1.2), colours: ['#B98B5C', '#C79C6B', '#A87B4E', '#D8CDB4'] },
    { geometry: new IcosahedronGeometry(0.86, 1).scale(1, 0.85, 1), colours: ['#4A5357', '#E4E2DA', '#6B7478', '#D9C98F'] },
    { geometry: joined(new CylinderGeometry(0.36, 0.4, 1.3, 9), new CylinderGeometry(0.14, 0.32, 0.4, 9).translate(0, 0.85, 0)), colours: ['#5B9B6B', '#8DBE8C', '#C7DDCF', '#D8A645'] },
    { geometry: new CylinderGeometry(0.62, 0.48, 1.05, 11), colours: ['#EDEBE4', '#B9C2C5', '#E2B04A', '#8FA7A0'] },
    { geometry: new DodecahedronGeometry(0.8, 0).scale(1, 0.8, 1), colours: ['#F0EEE7', '#E9E2CF', '#7F9A62', '#C7D0D2'] },
    { geometry: new BoxGeometry(1.7, 0.3, 1.25), colours: ['#E8E4DA', '#C9B68E', '#9AA7A2', '#D7DCDC'] },
  ];
  const waste = kit.piece('muell');
  const seats = Array.from({ length: kinds.length }, () => 0);
  // Every piece has a fixed kind; pieces of one container are numbered through all kinds.
  const kindOf = (k: number): number => k % kinds.length;
  const rows = kinds.map(({ geometry }, n) => {
    const mesh = new InstancedMesh(geometry, plain, MANY / kinds.length);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    waste.add(mesh);
    seats[n] = 0;
    return mesh;
  });
  const tint = new Color();

  // --- where a piece is ----------------------------------------------------------------------------------------------------
  const R = (id: number, k: number, n: number): number => chance(id * 97.3 + k * 13.7 + n * 0.71);
  const spin = (p: P2, a: number): P2 => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  /** Place in the container, from its axis; the pebble of the ride (k = 0) lies on top. */
  const inBin = (id: number, k: number): P3 => [mix(-0.8, -0.28, R(id, k, 1)), k ? mix(-1.12, -0.36, R(id, k, 2)) : -0.36, k ? mix(-0.36, 0.36, R(id, k, 3)) : -0.1];
  const DEG = Math.PI / 180;
  const [W0, W1] = [203 * DEG, 284 * DEG];
  /** Place in the hopper: distance from the hinge, how far round, and across. */
  const inHopper = (id: number, k: number, layer: number): P3 =>
    k ? [layer ? mix(0.08, 0.5, R(id, k, 4) ** 0.6) : mix(0.42, 0.86, R(id, k, 4) ** 0.7), mix(W0, W1, R(id, k, 5)), mix(0.06, 0.56, R(id, k, 6))] : [0.72, mix(W0, W1, 0.35), 0.03];
  interface Spot {
    at: Vector3;
    /** How thin it is pressed along x, and its size. */
    thin: number;
    size: number;
  }
  const spot: Spot = { at: new Vector3(), thin: 1, size: 1 };
  const locate = (t: Truck, id: number, k: number): Spot => {
    const total = START + t.tips;
    const { at } = spot;
    spot.thin = spot.size = 1;
    const cross: P2 = [k ? mix(floor + 0.13, roof - 0.13, R(id, k, 7)) : 1.72, k ? mix(0.05, half - 0.12, R(id, k, 8)) : 0.03];
    const q = k ? R(id, k, 9) : 0.5;
    const e = entered(t.press);
    const th = Math.min(thick(t.loose), LONG / Math.max(1, t.body + t.hopper * e));
    // In the container, or on its way out of it.
    if (id >= total) {
      const [x, y, z] = inBin(id, k);
      const leave = TIP.up * 0.68 + 0.95 * (k ? clamp(0.75 * ((-0.36 - y) / 0.76) + 0.25 * R(id, k, 10)) : 0.05);
      const f = clamp((t.tip - leave) / 0.62);
      const [bx, by] = spin([x, y], -tipped(Math.min(t.tip, leave)));
      at.set(PIVOT[0] + bx, PIVOT[1] + by, z);
      if (f > 0) {
        const [r, w, side] = inHopper(id, k, t.hopper);
        const [hx, hy] = lane(r, w);
        at.set(mix(at.x, hx, f), mix(at.y, hy, f * f), mix(z, side, f));
      }
      return spot;
    }
    // In the hopper, pushed by the plate.
    if (id >= total - t.hopper) {
      const layer = id - (total - t.hopper);
      const [r, w, side] = inHopper(id, k, layer);
      const plateAt = pushed(t.press) + 0.09 / Math.max(0.35, r);
      let now = w;
      if (plateAt > W0) {
        const front = Math.min(Math.max(W1, plateAt + 0.75), PUSH.to + 0.3);
        now = Math.max(plateAt, mix(plateAt, Math.max(front, plateAt + 0.05), (w - W0) / (W1 - W0)));
      }
      const [x, y] = lane(r, now);
      at.set(x, y, side);
      if (e > 0) {
        const into = back + (t.hopper - 1 - layer + q) * th * e;
        at.set(mix(x, into, smooth(0, 0.9, e)), mix(y, cross[0], e), mix(side, cross[1], e));
        spot.thin = mix(1, th / thick(1), e);
      }
      if (t.empty > 0) toHeap(t, id, k, smooth(0.25, 1, raised(t.empty) / RAISED) + (t.empty > EMPTY.up ? 1 : 0));
      return spot;
    }
    // In the body, one container behind the other, the newest at the back.
    const place = total - t.hopper - 1 - id;
    at.set(back + t.hopper * th * e + (place + q) * th, cross[0], cross[1]);
    spot.thin = th / thick(1);
    if (t.empty > 0) {
      const o = out(t.empty);
      at.x -= filled(t) * o + 0.7 * smooth(0.8, 1, o);
      const past = back - 0.02 - at.x;
      if (past > 0) {
        at.x = back - 0.02;
        toHeap(t, id, k, past / 1.1);
      }
    }
    return spot;
  };
  const toHeap = (t: Truck, id: number, k: number, u: number): void => {
    const f = clamp(u);
    const big = Math.cbrt((t.body + t.hopper) / START);
    const [wide, high] = [1.05 * big, 0.85 * big];
    const far = k ? Math.sqrt(R(id, k, 11)) : 0.5;
    const a = k ? R(id, k, 12) * 2 * Math.PI : -1.9;
    const y = 0.1 + high * (1 - far) * (k ? 0.25 + 0.75 * R(id, k, 13) : 1);
    const { at } = spot;
    at.set(mix(at.x, -2.55 + wide * far * Math.cos(a), f), mix(at.y, y, f * f), mix(at.z, 0.1 + wide * 0.85 * far * Math.sin(a), f));
    spot.thin = mix(spot.thin, 0.6, f);
    spot.size = 1 - smooth(EMPTY.up + EMPTY.push + EMPTY.wait + 0.5, EMPTIES - 0.3, t.empty);
  };

  // --- state ------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let truck = parked();
  let on = false;
  let unpressed = false;
  let riding: number | null = null;
  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const euler = new Euler();
  const size = new Vector3();

  const arrange = (): void => {
    const { s, turn } = press(truck.press);
    const up = raised(truck.empty);
    kit.put(swing, AXIS[0], AXIS[1], 0, -up);
    const full = filled(truck) * (1 - out(truck.empty));
    const px = back + full;
    for (const g of [plate, plateNear]) kit.put(g, px, 0);
    const [foot, head]: P2[] = [[front - 0.1, 1.12], [px + 0.09, 2.2]];
    const reach = Math.hypot(head[0] - foot[0], head[1] - foot[1]);
    const aim = Math.atan2(head[1] - foot[1], head[0] - foot[0]);
    stages.forEach((g, i) => {
      const d = ((reach - 1) * i) / 2;
      kit.put(g, foot[0] + d * Math.cos(aim), foot[1] + d * Math.sin(aim), 0, aim);
    });
    const [hx, hy] = hinge(s);
    for (const g of [slide, slideNear]) kit.put(g, hx, hy, 0, RAIL.angle);
    for (const g of [wing, wingNear]) kit.put(g, hx, hy, 0, turn);
    for (const place of lifts) place(LIFT.foot, hinge(s + LIFT.head));
    for (const place of swings) place(swingFoot(s), swingHead(s, turn));
    const a = tipped(truck.tip);
    kit.put(arms, PIVOT[0], PIVOT[1], 0, -a);
    const away = smooth(0, 0.9, up / RAISED);
    kit.put(bin, PIVOT[0], PIVOT[1], 2.3 * away, -a);
    kit.put(lid, -0.94, -0.155, 0, clamp(a - Math.PI / 2, 0, Math.PI / 4));
    kit.setPhases(phases);

    // Every kind has its row; the containers' worth that exist right now fill it from the start.
    seats.fill(0);
    const total = START + truck.tips;
    const first = total - truck.hopper - truck.body;
    const inside = truck.tip < TIP.up + TIP.hold;
    const drift = phases.apart;
    for (let id = first; id <= total; id++) {
      if (id === total && !inside) break;
      const place = id >= total ? 2 : id >= total - truck.hopper ? 1 : 0;
      for (let k = 0; k < EACH; k++) {
        const n = kindOf(k);
        const { at, thin, size: grow } = locate(truck, id, k);
        const seat = seats[n]++;
        euler.set(R(id, k, 20) * 6.28, R(id, k, 21) * 6.28, R(id, k, 22) * 6.28);
        const r = (0.105 + 0.055 * R(id, k, 23)) * grow;
        matrix.compose(at, quaternion.setFromEuler(euler), size.setScalar(r));
        // Pressed flat along the body.
        for (const i of [0, 4, 8]) matrix.elements[i] *= thin;
        const [dx, dy] = place === 2 ? [A_BIN[0], A_BIN[1]] : place === 1 ? [-1.5, 0.05] : [HIGH[0], HIGH[1]];
        matrix.elements[12] += dx * drift;
        matrix.elements[13] += dy * drift;
        if (id === total) matrix.elements[14] += 2.3 * away;
        rows[n].setMatrixAt(seat, matrix);
        rows[n].setColorAt(seat, tint.set(kinds[n].colours[Math.floor(R(id, k, 24) * 4)]));
      }
    }
    rows.forEach((row, n) => {
      row.count = seats[n];
      row.instanceMatrix.needsUpdate = true;
      if (row.instanceColor) row.instanceColor.needsUpdate = true;
    });
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    const still = calm(truck, unpressed);
    if (still) return false;
    truck = advance(truck, dt, unpressed);
    arrange();
    return true;
  };

  // The ride: one piece of rubbish from the container to the heap.
  const RIDE = { tip: 0.08, inHopper: 0.33, press: 0.42, pressed: 0.68, empty: 0.74, heap: 0.97 };
  const rideState = (t: number): Truck => {
    const s = parked();
    if (t < RIDE.inHopper) return { ...s, tip: (TIP.up + TIP.hold - 0.01) * clamp((t - RIDE.tip) / (RIDE.inHopper - RIDE.tip)) };
    if (t < RIDE.pressed) return { ...s, tips: 1, hopper: 1, tip: t < RIDE.press ? mix(TIP.up + TIP.hold, TIPS, (t - RIDE.inHopper) / (RIDE.press - RIDE.inHopper)) : 0, press: STROKES * clamp((t - RIDE.press) / (RIDE.pressed - RIDE.press)) * 0.9999 };
    return { ...s, tips: 1, body: START + 1, empty: (EMPTY.up + EMPTY.push + EMPTY.wait * 0.5) * clamp((t - RIDE.empty) / (RIDE.heap - RIDE.empty)) };
  };

  arrange();
  return {
    root,
    home: { direction: [-1.6, 2.4, -8], target: [-0.65, 1.55, 0], size: [7.4, 3.7], apartZoom: 0.6, apartShift: [-0.7, 1.0, 0] },
    footprint: [3.4, 1.1],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(now) {
      on = now;
      if (!now) truck = { ...truck, wanted: false, dump: false };
    },
    input(control, value) {
      if (on && value > 0.5 && (control === 'tonne' || control === 'pressen' || control === 'leeren')) truck = order(truck, control);
    },
    value: () => 0,
    step,
    setExperiment(now) {
      unpressed = now;
    },
    pathAt: (t, v: Vector3) => v.copy(locate(rideState(t), START, 0).at).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        truck = parked();
      } else {
        riding = t;
        unpressed = false;
        truck = rideState(t);
      }
      arrange();
    },
    keepInView() {
      const up = raised(truck.empty);
      const points: P2[] = [[-3.53, 1.28], [-2.2, 3.18]];
      return points.map(([x, y]) => {
        const [dx, dy] = spin([x - AXIS[0], y - AXIS[1]], -up);
        return [(AXIS[0] + dx) * SCALE, (AXIS[1] + dy) * SCALE, 0];
      });
    },
  };
}
