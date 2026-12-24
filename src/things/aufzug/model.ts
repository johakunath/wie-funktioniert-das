import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Path, Shape, TubeGeometry, Vector3, type Group } from 'three';
import { Track, line, outline, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { CATCH, DRIVE, GUIDE, MASS, G, PEOPLE, RISE, WHEEL, WRAP, aboard, carHook, effort, parked, ropeLine, step as advance, weightHook, type Lift } from './motion';

const SCALE = 0.63; // one metre in the hall
const PIT = -0.9;
const SLAB = 4.97; // top of the ceiling of the shaft
const TOP = 6.38;
/** Inside of the shaft and thickness of its walls. */
const [XR, XL, ZN, ZF, WALL] = [-1.22, 1.14, -0.86, 0.86, 0.14];
/** Edge of the landings. */
const STAGE = -2.05;
const DOOR = { half: 0.45, high: 2 };
const CAR = { half: 0.55, deep: 0.7, high: 2.05 };
const ROPES = 5;
const ROPE_GAP = 0.034;
/** Governor: wheel up in the machine room, its rope runs down beside the car and round a weight in the pit. */
const GOV = { x: 0.92, y: 5.4, r: 0.11, low: -0.48 };
const START = 2;

/** A lift in a small house, metres. The entrance looks at us (-z), the counterweight runs on the right (-x). */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = (0.32 - PIT) * SCALE;
  const plaster = palette.shell('#E4E2DA', 0.85);
  const concrete = palette.solid('#A9ABA6', 0.95, 0, { side: 2 });
  const wallPaint = palette.shell('#C9CCC8', 0.92, 0, { side: 2 });
  const backWall = palette.early(palette.shell('#C9CCC8', 0.92, 0, { side: 2 }));
  const floorWood = palette.solid('#B08D62', 0.65);
  const plinth = palette.solid('#59646A', 0.7);
  const doorSteel = palette.early(palette.shell('#AEB7BB', 0.32, 0.75));
  const panel = palette.shell('#DCD3BF', 0.5, 0, { side: 2 });
  const panelNear = palette.early(palette.shell('#DCD3BF', 0.5));
  const carFrame = palette.solid('#3C4A50', 0.5, 0.4);
  const lamp = palette.solid('#FFF6DE', 0.4, 0, { emissive: '#FFE9B8', emissiveIntensity: 0.55 });
  const iron = palette.solid('#5E6A6F', 0.6, 0.5);
  const motorPaint = palette.solid('#3F8F86', 0.45, 0, { clearcoat: 0.4 });
  const yellow = palette.solid('#F0B429', 0.4, 0, { clearcoat: 0.4 });
  const white = palette.solid('#F4F3EE', 0.5);

  // --- building ----------------------------------------------------------------------
  const [OL, OR] = [XL + WALL, XR - WALL];
  const [CX, WIDE] = [(OL + OR) / 2, OL - OR];
  const DEEP = ZF + WALL - ZN;
  const CZ = (ZF + WALL + ZN) / 2;
  const house = kit.piece('schacht', [0, 0, 1.2]);
  const tall = TOP - PIT;
  for (const x of [XL + WALL / 2, XR - WALL / 2]) kit.box([WALL, tall, DEEP], wallPaint, house, [x, (TOP + PIT) / 2, CZ], 0);
  kit.box([WIDE, tall, WALL], backWall, house, [CX, (TOP + PIT) / 2, ZF + WALL / 2], 0);
  kit.box([WIDE, 0.16, DEEP], concrete, house, [CX, PIT - 0.08, CZ], 0);
  kit.box([WIDE, WALL, DEEP], wallPaint, house, [CX, TOP + WALL / 2, CZ], 0);
  // Ceiling of the shaft with openings for the ropes.
  const holes: Corner[][] = [
    [[-0.09, 0.13], [0.09, 0.13], [0.09, -0.13], [-0.09, -0.13]],
    [[GUIDE.x - 0.25, 0.13], [GUIDE.x - 0.07, 0.13], [GUIDE.x - 0.07, -0.13], [GUIDE.x - 0.25, -0.13]],
    [[GOV.x - 0.15, 0.06], [GOV.x + 0.15, 0.06], [GOV.x + 0.15, -0.06], [GOV.x - 0.15, -0.06]],
  ];
  const ceiling = kit.plate(shape([[XR, -ZF], [XL, -ZF], [XL, -ZN], [XR, -ZN]], ...holes), 0.18, concrete, house, 0, 0);
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.y = SLAB - 0.09;
  // Cut edges of the walls: a red frame around grey concrete.
  const section = shape([[OR, PIT - 0.16], [OL, PIT - 0.16], [OL, TOP + WALL], [OR, TOP + WALL]], [[XR, PIT], [XL, PIT], [XL, SLAB - 0.18], [XR, SLAB - 0.18]], [[XR, SLAB], [XL, SLAB], [XL, TOP], [XR, TOP]]);
  const R = 0.035;
  const fillings: Corner[][] = [
    [[OR + R, PIT - 0.16 + R], [XR - R, PIT - 0.16 + R], [XR - R, TOP + WALL - R], [OR + R, TOP + WALL - R]],
    [[XL + R, PIT - 0.16 + R], [OL - R, PIT - 0.16 + R], [OL - R, TOP + WALL - R], [XL + R, TOP + WALL - R]],
    [[XR, PIT - 0.16 + R], [XL, PIT - 0.16 + R], [XL, PIT - R], [XR, PIT - R]],
    [[XR, SLAB - 0.18 + R], [XL, SLAB - 0.18 + R], [XL, SLAB - R], [XR, SLAB - R]],
    [[XR, TOP + R], [XL, TOP + R], [XL, TOP + WALL - R], [XR, TOP + WALL - R]],
  ];
  for (const f of fillings) {
    section.holes.push(outline(f, new Path()));
    kit.face(shape(f), concrete, house, ZN - 0.004);
  }
  kit.face(section, cut, house, ZN - 0.006);

  // Front wall with the doorways. It comes off when the house is cut open.
  const front = kit.piece('schacht', [-3.5, 0, 0]);
  const doorway = (y: number): Corner[] => [[-DOOR.half, y], [DOOR.half, y], [DOOR.half, y + DOOR.high], [-DOOR.half, y + DOOR.high]];
  kit.plate(shape([[OR, PIT - 0.16], [OL, PIT - 0.16], [OL, TOP + WALL], [OR, TOP + WALL]], doorway(0), doorway(RISE)), WALL, plaster, front, ZN - WALL / 2, 0);
  for (const y of [0, RISE]) {
    // Door frame, call button, floor sign.
    for (const side of [-1, 1]) kit.box([0.06, DOOR.high + 0.06, 0.05], steelDark, front, [side * (DOOR.half + 0.03), y + DOOR.high / 2 + 0.03, ZN - WALL - 0.02], 0.01);
    kit.box([2 * DOOR.half + 0.12, 0.06, 0.05], steelDark, front, [0, y + DOOR.high + 0.03, ZN - WALL - 0.02], 0.01);
    kit.box([0.12, 0.26, 0.03], steel, front, [-0.72, y + 1.1, ZN - WALL - 0.015], 0.01);
    kit.bar('z', 0.035, 0.03, yellow, front, [-0.72, y + 1.1, ZN - WALL - 0.035], 20);
  }
  // Ventilation of the machine room and the edge of the roof.
  kit.box([0.9, 0.42, 0.03], steelDark, front, [CX, SLAB + 0.85, ZN - WALL - 0.005], 0.01);
  for (let i = 0; i < 6; i++) kit.box([0.84, 0.045, 0.03], steel, front, [CX, SLAB + 0.69 + i * 0.064, ZN - WALL - 0.03], 0, [0.5, 0, 0]);
  kit.box([WIDE + 0.12, 0.07, 0.12], steelDark, front, [CX, TOP + WALL + 0.03, ZN - WALL + 0.02], 0.01);
  kit.lid(front, [0, 0, -0.7]);

  const landing = kit.piece('stockwerk', [5.3, 0, 0.6]);
  for (const y of [0, RISE]) {
    kit.box([WIDE, 0.14, ZN - STAGE], concrete, landing, [CX, y - 0.09, (ZN + STAGE) / 2], 0);
    kit.box([WIDE, 0.02, ZN - STAGE], floorWood, landing, [CX, y - 0.01, (ZN + STAGE) / 2], 0);
  }
  for (const x of [OL - 0.06, OR + 0.06]) kit.bar('y', 0.045, RISE - PIT, steelDark, landing, [x, (RISE + PIT) / 2 - 0.08, STAGE + 0.08], 16);
  const ground = kit.piece(null, [0, -0.5, 0]);
  kit.box([WIDE + 0.5, 0.14, DEEP + ZN - STAGE + 0.4], plinth, ground, [CX, PIT - 0.23, (STAGE + ZF + WALL) / 2], 0.03);

  // --- doors -------------------------------------------------------------------------------
  const doorPair = (z: number, thick: number, apart: P3): Group[] =>
    [1, -1].map((side) => {
      const group = kit.piece('tueren', [apart[0] + side * 0.15, apart[1], apart[2]]);
      kit.box([DOOR.half - 0.004, DOOR.high, thick], doorSteel, group, [side * (DOOR.half / 2), DOOR.high / 2, z], 0.012);
      return group;
    });
  const landingDoors = [0, RISE].map((y) => ({ y, pair: doorPair(ZN - 0.03, 0.03, [-3.5, 0, -0.7]) }));
  const carDoors = doorPair(-CAR.deep - 0.05, 0.03, [2.55, 0, -0.8]);

  // --- car ------------------------------------------------------------------------------------
  const car = kit.piece('kabine', [2.55, -0.25, 0]);
  const inside = kit.piece('kabine', [2.55, 0.25, 0]);
  kit.box([2 * CAR.half, 0.05, 2 * CAR.deep], carFrame, car, [0, -0.045, 0], 0.01);
  kit.box([2 * CAR.half - 0.04, 0.02, 2 * CAR.deep - 0.02], floorWood, car, [0, -0.01, 0], 0);
  kit.box([2 * CAR.half, CAR.high, 0.03], panel, inside, [0, CAR.high / 2, CAR.deep], 0);
  for (const side of [-1, 1]) {
    kit.box([0.03, CAR.high, 2 * CAR.deep], panel, inside, [side * CAR.half, CAR.high / 2, 0], 0);
    kit.box([CAR.half - DOOR.half, CAR.high, 0.03], panelNear, inside, [side * (CAR.half + DOOR.half) / 2, CAR.high / 2, -CAR.deep], 0);
  }
  kit.box([2 * CAR.half, 0.05, 2 * CAR.deep], panel, inside, [0, CAR.high + 0.01, 0], 0);
  kit.box([0.66, 0.02, 0.8], lamp, inside, [0, CAR.high - 0.025, 0], 0.005);
  kit.bar('x', 0.018, 0.9, steel, car, [0, 0.92, CAR.deep - 0.07], 12);
  for (const x of [-0.38, 0.38]) kit.bar('z', 0.012, 0.06, steel, car, [x, 0.92, CAR.deep - 0.04], 10);
  // Frame around the car that hangs on the ropes.
  const sling = kit.piece('rahmen', [0, 0, 0.1]);
  for (const side of [-1, 1]) {
    kit.box([0.045, 2.47, 0.16], carFrame, sling, [side * (CAR.half + 0.045), 1.015, 0], 0.008);
    for (const y of [-0.16, 2.18]) {
      kit.box([0.05, 0.09, 0.11], steelDark, sling, [side * (CAR.half + 0.08), y, 0], 0.01);
      kit.box([0.03, 0.06, 0.06], yellow, sling, [side * (CAR.half + 0.11), y, 0], 0.005);
    }
  }
  kit.box([2 * CAR.half + 0.13, 0.1, 0.13], carFrame, sling, [0, 2.18, 0], 0.01);
  kit.box([2 * CAR.half + 0.13, 0.11, 0.16], carFrame, sling, [0, -0.15, 0], 0.01);
  for (let i = 0; i < ROPES; i++) {
    const z = (i - (ROPES - 1) / 2) * ROPE_GAP;
    kit.bar('y', 0.013, 0.07, yellow, sling, [0, 2.26, z], 10);
  }

  // Clamps: wedges beside the rail, pulled up by the governor rope.
  const RAIL = 0.72;
  const clampBox = kit.piece('fangvorrichtung', [0, -0.25, -0.5]);
  const wedges = kit.piece('fangvorrichtung', [0, -0.25, -0.5]);
  for (const side of [-1, 1]) {
    // Housing with a slanted back, open towards us.
    const body = shape([[side * (RAIL - 0.13), -0.5], [side * (RAIL - 0.055), -0.5], [side * (RAIL - 0.035), -0.21], [side * (RAIL - 0.13), -0.21]]);
    kit.plate(body, 0.16, steelDark, clampBox, 0, 0.006);
  }
  kit.box([2 * RAIL - 0.28, 0.035, 0.05], steel, wedges, [0, -0.47, -0.05], 0.008);
  for (const side of [-1, 1]) {
    const wedge = shape([[side * (RAIL - 0.052), -0.62], [side * (RAIL - 0.016), -0.62], [side * (RAIL - 0.016), -0.36], [side * (RAIL - 0.034), -0.36]]);
    kit.plate(wedge, 0.13, yellow, wedges, 0, 0.004);
    kit.box([0.13, 0.03, 0.04], steel, wedges, [side * (RAIL - 0.1), -0.58, -0.05], 0.006);
    kit.box([0.03, 0.13, 0.04], steel, wedges, [side * (RAIL - 0.155), -0.53, -0.05], 0.006);
  }
  // Lever to the governor rope.
  const pullRod = kit.piece('fangvorrichtung', [0, -0.25, -0.5]);
  kit.box([GOV.x + GOV.r - RAIL + 0.16, 0.035, 0.03], steel, pullRod, [(GOV.x + GOV.r + RAIL - 0.16) / 2, -0.47, -0.1], 0.006);
  kit.box([0.05, 0.09, 0.05], yellow, pullRod, [GOV.x + GOV.r, -0.47, -0.05], 0.01);

  // --- rails and buffers ---------------------------------------------------------------------------
  const rails = kit.piece('schienen', [0, 0, 0.8]);
  for (const side of [-1, 1]) {
    kit.box([0.016, SLAB - 0.2 - PIT, 0.06], steel, rails, [side * RAIL, (SLAB - 0.2 + PIT) / 2, 0], 0);
    kit.box([0.05, SLAB - 0.2 - PIT, 0.014], steel, rails, [side * (RAIL + 0.02), (SLAB - 0.2 + PIT) / 2, 0.034], 0);
  }
  for (const z of [-0.6, 0.6]) kit.box([0.05, SLAB - 0.2 - PIT, 0.016], steel, rails, [weightHook(0)[0], (SLAB - 0.2 + PIT) / 2, z], 0);
  const buffers = kit.piece('puffer', [0, -0.2, -0.6]);
  for (const x of [0, weightHook(0)[0]]) {
    const coil = Array.from({ length: 70 }, (_, i) => new Vector3(x + Math.cos(i * 0.6) * 0.075, PIT + 0.04 + (i / 69) * 0.24, Math.sin(i * 0.6) * 0.075));
    kit.add(new TubeGeometry(new CatmullRomCurve3(coil), 150, 0.014, 6), steelDark, buffers);
    kit.bar('y', 0.1, 0.025, steelDark, buffers, [x, PIT + 0.3, 0], 24);
    kit.bar('y', 0.12, 0.04, iron, buffers, [x, PIT + 0.02, 0], 24);
  }

  // --- counterweight -----------------------------------------------------------------------------------
  const weight = kit.piece('gegengewicht', [-0.75, -0.2, -0.4]);
  const HIGH = 1.75;
  for (const z of [-0.54, 0.54]) kit.box([0.12, HIGH + 0.1, 0.05], carFrame, weight, [0, -0.13 - HIGH / 2, z], 0.008);
  for (const y of [-0.13, -0.13 - HIGH - 0.02]) kit.box([0.13, 0.08, 1.12], carFrame, weight, [0, y, 0], 0.008);
  for (let i = 0; i < 12; i++) kit.box([0.2, HIGH / 12 - 0.02, 1.0], iron, weight, [0, -0.25 - (i * (HIGH - 0.06)) / 12, 0], 0.012);
  for (let i = 0; i < ROPES; i++) kit.bar('y', 0.013, 0.09, yellow, weight, [0, -0.04, (i - (ROPES - 1) / 2) * ROPE_GAP], 10);

  // --- machine -------------------------------------------------------------------------------------------
  const wheel = kit.piece('treibscheibe', [0, 0.5, -0.9]);
  const wide = (ROPES * ROPE_GAP) / 2 + 0.02;
  const groove: P2[] = [[-wide, 0.21], [-wide, WHEEL.r + 0.02], [-wide + 0.012, WHEEL.r + 0.02]];
  for (let i = 0; i < ROPES; i++) {
    const z = (i - (ROPES - 1) / 2) * ROPE_GAP;
    groove.push([z - 0.013, WHEEL.r + 0.006], [z - 0.006, WHEEL.r - 0.012], [z + 0.006, WHEEL.r - 0.012], [z + 0.013, WHEEL.r + 0.006]);
  }
  groove.push([wide - 0.012, WHEEL.r + 0.02], [wide, WHEEL.r + 0.02], [wide, 0.21], [-wide, 0.21]);
  kit.turned('z', groove, steel, wheel, [0, 0, 0], 64);
  const disc = new Shape();
  disc.absarc(0, 0, 0.215, 0, Math.PI * 2, false);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    disc.holes.push(new Path().absarc(Math.cos(a) * 0.135, Math.sin(a) * 0.135, 0.05, 0, Math.PI * 2, true) as Path);
  }
  kit.plate(disc, 0.05, yellow, wheel, 0, 0.006);
  kit.bar('z', 0.055, 0.4, steelDark, wheel, [0, 0, 0.1], 28);
  const guide = kit.piece('umlenkrolle', [-0.25, 0.35, -0.9]);
  kit.turned('z', groove.map(([z, r]): P2 => [z, r - WHEEL.r + GUIDE.r - (r < 0.22 ? -0.02 : 0)]), steel, guide, [0, 0, 0], 48);
  const small = new Shape();
  small.absarc(0, 0, 0.12, 0, Math.PI * 2, false);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    small.holes.push(new Path().absarc(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.028, 0, Math.PI * 2, true) as Path);
  }
  kit.plate(small, 0.04, yellow, guide, 0, 0.004);
  kit.bar('z', 0.03, 0.26, steelDark, guide, [0, 0, 0.03], 20);

  const motor = kit.piece('motor', [0.35, 0.35, 0.3]);
  kit.turned('z', [[0.3, 0], [0.3, 0.2], [0.33, 0.25], [0.7, 0.25], [0.74, 0.2], [0.74, 0]], motorPaint, motor, [WHEEL.x, WHEEL.y, 0], 40);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    kit.box([0.014, 0.05, 0.32], motorPaint, motor, [WHEEL.x + Math.cos(a) * 0.262, WHEEL.y + Math.sin(a) * 0.262, 0.52], 0, [0, 0, a - Math.PI / 2]);
  }
  kit.box([0.16, 0.12, 0.2], steelDark, motor, [WHEEL.x, WHEEL.y + 0.3, 0.55], 0.015);
  // Stand with bearings for both wheels.
  for (const z of [0.27]) {
    kit.plate(shape([[WHEEL.x - 0.2, SLAB], [WHEEL.x + 0.2, SLAB], [WHEEL.x + 0.07, WHEEL.y + 0.09, 0.05], [WHEEL.x - 0.07, WHEEL.y + 0.09, 0.05]], [[WHEEL.x - 0.12, SLAB + 0.1], [WHEEL.x + 0.12, SLAB + 0.1], [WHEEL.x + 0.05, WHEEL.y - 0.2], [WHEEL.x - 0.05, WHEEL.y - 0.2]]), 0.035, carFrame, motor, z, 0.004);
    kit.plate(shape([[GUIDE.x - 0.12, SLAB], [GUIDE.x + 0.12, SLAB], [GUIDE.x + 0.04, GUIDE.y + 0.05, 0.03], [GUIDE.x - 0.04, GUIDE.y + 0.05, 0.03]]), 0.03, carFrame, motor, z - 0.12, 0.004);
  }
  kit.box([0.6, 0.06, 0.9], carFrame, motor, [WHEEL.x, SLAB + 0.03, 0.3], 0.01);

  // Brake: a drum on the shaft and two shoes that springs press on.
  const DRUM = 0.33;
  const drum = kit.piece('bremse', [0.35, 0.35, 0]);
  kit.bar('z', DRUM, 0.05, steel, drum, [0, 0, 0], 40);
  const shoes = [1, -1].map((side) => {
    const group = kit.piece('bremse', [0.35 + side * 0.12, 0.35, 0]);
    const pad = new Shape();
    pad.absarc(0, 0, DRUM + 0.045, -0.5, 0.5, false);
    pad.absarc(0, 0, DRUM + 0.004, 0.5, -0.5, true);
    kit.plate(pad, 0.06, black, group, 0, 0.004).rotation.z = side > 0 ? 0 : Math.PI;
    kit.box([0.035, 0.62, 0.05], motorPaint, group, [side * (DRUM + 0.06), -0.06, 0], 0.01);
    kit.box([0.08, 0.05, 0.06], motorPaint, group, [side * (DRUM + 0.03), 0.23, 0], 0.01);
    return { side, group };
  });
  const DRUM_Z = 0.17;

  // Gauge: how hard the motor has to work.
  const gauge = kit.piece('anzeige', [0.5, 0.4, -0.4]);
  const DIAL: P3 = [0.6, SLAB + 1.02, 0.3];
  kit.bar('z', 0.27, 0.07, steelDark, gauge, DIAL, 48);
  kit.bar('z', 0.245, 0.01, white, gauge, [DIAL[0], DIAL[1], DIAL[2] - 0.037], 48);
  // On the screen from the lower left (nothing) over the top to the lower right (a lot).
  const dialAngle = (k: number): number => mix(-0.7, Math.PI + 0.7, k);
  for (let i = 0; i <= 8; i++) {
    const a = dialAngle(i / 8);
    kit.box([0.05, i % 4 ? 0.012 : 0.024, 0.008], black, gauge, [DIAL[0] + Math.cos(a) * 0.2, DIAL[1] + Math.sin(a) * 0.2, DIAL[2] - 0.044], 0, [0, 0, a]);
  }
  kit.bar('y', 0.03, DIAL[1] - 0.25 - SLAB, steelDark, gauge, [DIAL[0], (DIAL[1] - 0.25 + SLAB) / 2, DIAL[2]], 16);
  kit.box([0.3, 0.04, 0.24], steelDark, gauge, [DIAL[0], SLAB + 0.02, DIAL[2]], 0.01);
  const needle = kit.piece('anzeige', [0.5, 0.4, -0.4]);
  kit.box([0.2, 0.022, 0.01], yellow, needle, [0.08, 0, 0], 0.003);
  kit.bar('z', 0.03, 0.02, black, needle, [0, 0, 0], 20);

  // --- governor ----------------------------------------------------------------------------------------------
  const governor = kit.piece('begrenzer', [0.55, 0.15, -0.5]);
  const govWheel = kit.piece('begrenzer', [0.55, 0.15, -0.5]);
  for (const z of [0.05]) kit.plate(shape([[GOV.x - 0.05, SLAB], [GOV.x + 0.05, SLAB], [GOV.x + 0.025, GOV.y + 0.04, 0.02], [GOV.x - 0.025, GOV.y + 0.04, 0.02]]), 0.016, motorPaint, governor, z, 0.002);
  kit.turned('z', [[-0.022, 0.07], [-0.022, GOV.r + 0.016], [-0.006, GOV.r - 0.006], [0.006, GOV.r - 0.006], [0.022, GOV.r + 0.016], [0.022, 0.07], [-0.022, 0.07]], steel, govWheel, [0, 0, 0], 40);
  kit.bar('z', 0.075, 0.02, steelDark, govWheel, [0, 0, 0], 32);
  const flies = [0, Math.PI].map((turn) => {
    const pivot = kit.piece(null, [0, 0, 0], govWheel);
    kit.box([0.1, 0.035, 0.02], yellow, pivot, [-0.04, 0.0, 0], 0.008);
    kit.bar('z', 0.02, 0.026, yellow, pivot, [-0.08, 0, 0], 16);
    return { pivot, turn };
  });
  const tension = kit.piece('begrenzer', [0.55, -0.1, -0.5]);
  kit.turned('z', [[-0.022, 0], [-0.022, GOV.r + 0.016], [-0.006, GOV.r - 0.006], [0.006, GOV.r - 0.006], [0.022, GOV.r + 0.016], [0.022, 0]], steel, tension, [GOV.x, GOV.low, 0], 40);
  kit.box([0.12, 0.16, 0.1], iron, tension, [GOV.x, GOV.low - 0.2, 0], 0.015);
  for (const z of [-0.04, 0.04]) kit.box([0.03, 0.2, 0.012], steelDark, tension, [GOV.x, GOV.low - 0.08, z], 0.003);
  const loop: P2[] = [];
  for (let i = 0; i <= 14; i++) loop.push([GOV.x + GOV.r * Math.cos((i / 14) * Math.PI), GOV.y + GOV.r * Math.sin((i / 14) * Math.PI)]);
  for (let i = 0; i <= 14; i++) loop.push([GOV.x - GOV.r * Math.cos((i / 14) * Math.PI), GOV.low - GOV.r * Math.sin((i / 14) * Math.PI)]);
  loop.push(loop[0]);
  const thin = kit.piece('begrenzer', [0.55, 0.05, -0.5]);
  const thinRope = new Rope(loop.length, 1, 0.009);
  thinRope.lay(loop, 0);
  kit.add(thinRope.geometry, steelDark, thin);
  // Marks on the rope show that it runs, and that it stops.
  const thinMarks = Array.from({ length: 7 }, () => {
    const group = kit.piece('begrenzer', [0.55, 0.05, -0.5]);
    kit.bar('y', 0.015, 0.07, yellow, group, [0, 0, 0], 10);
    return group;
  });

  // --- ropes ------------------------------------------------------------------------------------------------------
  const ropes = kit.piece('seile', [0, 0.2, -0.45]);
  const main = new Rope(ropeLine(0).length, ROPES, 0.0095);
  kit.add(main.geometry, steel, ropes).userData.moves = true;
  const marks = Array.from({ length: 9 }, () => {
    const group = kit.piece('seile', [0, 0.2, -0.45]);
    kit.box([0.03, 0.06, ROPES * ROPE_GAP], yellow, group, [0, 0, 0], 0.008);
    return group;
  });
  const MARK_GAP = 0.6;

  // --- people --------------------------------------------------------------------------------------------------------
  const looks: [string, number][] = [['#2F7F79', 1.74], ['#E0A021', 1.12], ['#8A5A3C', 1.66], ['#EDEAE0', 1.8], ['#5B6F8A', 1.62], ['#B9C27A', 1.25], ['#6D5A7A', 1.7], ['#C98A5A', 1.58]];
  const people = looks.map(([colour, tall], i) => {
    const group = kit.piece('leute', [2.55, -0.25, 0]);
    const cloth = palette.solid(colour, 0.6);
    const k = tall / 1.7;
    kit.turned('y', [[0, 0], [0, 0.1], [0.03, 0.115], [0.75, 0.155], [1.1, 0.185], [1.27, 0.185], [1.37, 0.14], [1.41, 0.055], [1.5, 0.05]].map(([y, r]): P2 => [y * k, r * Math.min(1, k * 1.05)]), cloth, group, [0, 0, 0], 28);
    kit.ball(0.118 * Math.sqrt(k), palette.solid('#D9B48F', 0.6), group, [0, tall - 0.115 * Math.sqrt(k), 0]);
    const [column, row] = [[0, 1, 2, 1, 0, 2, 0, 2][i] - 1, [0, 1, 0, 0, 1, 1, 2, 2][i]];
    return { group, x: -column * 0.34, z: 0.45 - row * 0.42 };
  });

  kit.bake();

  // --- state -----------------------------------------------------------------------------------------------------------
  let lift: Lift = parked(START);
  let wanted = START;
  let hand = 0;
  let withWeight = true;
  let riding = false;
  let shown = 0; // needle, 0 to 1
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  const FULL = effort(PEOPLE, DRIVE.pull);

  const total = ((): number[] => {
    const sums = [0];
    ropeLine(0).forEach((p, i, all) => i && sums.push(sums[i - 1] + Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1])));
    return sums;
  })();
  const LENGTH = total[total.length - 1];
  /** Point on the rope and its direction, `s` metres from the car. */
  const onRope = (points: P2[], s: number): { p: P2; turn: number } => {
    let left = clamp(s, 0, LENGTH);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= long || i === points.length - 1) return { p: [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long + 0], turn: Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2 };
      left -= long;
    }
    return { p: points[0], turn: 0 };
  };

  const arrange = (): void => {
    const { y, doors } = lift;
    for (const group of [car, inside, sling, clampBox]) kit.put(group, 0, y, 0);
    kit.put(wedges, 0, y + lift.clamps * 0.1, 0);
    kit.put(pullRod, 0, y + lift.clamps * CATCH.stroke, 0);
    carDoors.forEach((group, i) => kit.put(group, (i ? -1 : 1) * doors * (DOOR.half - 0.02), y, 0));
    for (const floor of landingDoors) {
      const open = Math.abs(floor.y - y) < 0.001 ? doors : 0;
      floor.pair.forEach((group, i) => kit.put(group, (i ? -1 : 1) * open * (DOOR.half - 0.02), floor.y, 0));
    }
    const points = ropeLine(y);
    main.lay(points, ROPE_GAP);
    marks.forEach((group, i) => {
      // Fixed places on the rope: they run with it over the wheel.
      const at = onRope(points, 0.45 + i * MARK_GAP);
      kit.put(group, at.p[0], at.p[1], 0, at.turn);
    });
    const [wx, wy] = weightHook(y);
    kit.put(weight, wx, wy, 0);
    kit.put(wheel, WHEEL.x, WHEEL.y, 0, lift.wheel / WHEEL.r);
    kit.put(drum, WHEEL.x, WHEEL.y, DRUM_Z, lift.wheel / WHEEL.r);
    // Without the counterweight the rope slides and the guide wheel goes with the rope, not with the motor.
    kit.put(guide, GUIDE.x, GUIDE.y, 0, y / GUIDE.r);
    for (const { side, group } of shoes) kit.put(group, WHEEL.x + side * lift.brake * 0.025, WHEEL.y, DRUM_Z);
    kit.put(needle, DIAL[0], DIAL[1], DIAL[2] - 0.055, dialAngle(shown));
    kit.put(govWheel, GOV.x, GOV.y, 0, lift.governor / GOV.r);
    const spread = lift.gripped ? 1 : Math.min(1, (lift.v / CATCH.speed) ** 2);
    for (const { pivot, turn } of flies) {
      const a = turn + 0.5;
      kit.put(pivot, Math.cos(a) * 0.055, Math.sin(a) * 0.055, -0.03, turn + 1.75 - spread * 0.75);
    }
    thinMarks.forEach((group, i) => {
      const straight = GOV.y - GOV.low;
      // On the side of the car the rope goes up with it, on the other side it comes down.
      const around = 2 * straight + 2 * Math.PI * GOV.r;
      let s = (((lift.governor + (i * around) / thinMarks.length) % around) + around) % around;
      if (s <= straight) return kit.put(group, GOV.x + GOV.r, GOV.low + s, 0);
      s -= straight;
      if (s <= Math.PI * GOV.r) return kit.put(group, GOV.x + GOV.r * Math.cos(s / GOV.r), GOV.y + GOV.r * Math.sin(s / GOV.r), 0, s / GOV.r);
      s -= Math.PI * GOV.r;
      if (s <= straight) return kit.put(group, GOV.x - GOV.r, GOV.y - s, 0);
      s -= straight;
      return kit.put(group, GOV.x - GOV.r * Math.cos(s / GOV.r), GOV.low - GOV.r * Math.sin(s / GOV.r), 0, s / GOV.r);
    });
    people.forEach(({ group, x, z }, i) => {
      const p = lift.people[i];
      group.scale.setScalar(Math.max(0.001, smooth(0, 0.08, p)));
      kit.put(group, x * mix(1, 0.9, p < 1 ? 1 : 0), y, mix(STAGE + 0.16, z, p));
    });
    kit.setPhases(phases);
    weight.visible = lift.weight;
    people.forEach(({ group }, i) => (group.visible = lift.people[i] > 0));
  };

  const step = (dt: number): boolean => {
    const before = lift;
    lift = advance(lift, dt, hand, wanted, withWeight);
    // Standing still the brake holds, the motor rests.
    const force = lift.mode === 'run' ? Math.abs(effort(aboard(lift), lift.a)) / FULL : (hand ? (MASS.rope * G) / FULL : 0);
    const goal = lift.brake > 0.9 ? clamp(force) : 0;
    const old = shown;
    shown = mix(shown, goal, 1 - Math.exp(-dt * 6));
    if (Math.abs(shown - goal) < 0.002) shown = goal;
    const moves =
      shown !== old ||
      lift.wait > 0 ||
      lift.mode !== before.mode ||
      (['y', 'v', 'doors', 'brake', 'wheel', 'clamps', 'weight'] as const).some((key) => lift[key] !== before[key]) ||
      lift.people.some((p, i) => p !== before.people[i]);
    if (moves) arrange();
    return moves;
  };

  arrange();

  const rideLift = (s: number): Lift => {
    const y = RISE * smooth(0.12, 0.92, s);
    return { ...parked(4), y, target: RISE, doors: 0, brake: 1, wheel: y, governor: y, v: 0.4 };
  };
  const drop = -0.16; // in front of the ropes
  const track = new Track()
    .run(0.1, line([0, 1.1, -0.5], [0, 1.2, -0.45]))
    .run(0.2, (t, v) => v.set(0, mix(1.2, carHook(0)[1], t), mix(-0.45, drop, t)))
    .run(0.4, (t, v) => v.set(0, mix(carHook(0)[1], WHEEL.y, t), drop))
    .run(0.56, (t, v) => v.set(WHEEL.x + WHEEL.r * Math.cos(t * WRAP), WHEEL.y + WHEEL.r * Math.sin(t * WRAP), drop))
    .run(0.62, (t, v) => {
      const a = mix(WRAP, Math.PI, smooth(0.6, 1, t));
      const k = Math.min(1, t / 0.6);
      return v.set(mix(WHEEL.x + WHEEL.r * Math.cos(WRAP), GUIDE.x + GUIDE.r * Math.cos(a), k), mix(WHEEL.y + WHEEL.r * Math.sin(WRAP), GUIDE.y + GUIDE.r * Math.sin(a), k), drop);
    })
    .run(0.84, (t, v) => v.set(weightHook(0)[0], mix(GUIDE.y, 4 - RISE - 0.1, t), mix(drop, -0.62, smooth(0.6, 1, t))))
    .run(1, (t, v) => v.set(weightHook(0)[0], 4 - RISE - 0.1 - t * 0.9, -0.62));

  return {
    root,
    home: { direction: [2.4, 1.5, -8], target: [-0.05, 2.2, -0.3], size: [4.2, 5.5], apartZoom: 0.34, apartShift: [0.5, 0.1, 0] },
    footprint: [1.5, 1.6],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning() {},
    input(control, value) {
      if (control === 'fahren') hand = Number.isNaN(value) ? 0 : Math.abs(value) > 0.15 ? Math.sign(value) : 0;
      if (control === 'leute') wanted = Math.round(clamp(value) * PEOPLE);
    },
    value: (control) => (control === 'leute' ? wanted / PEOPLE : 0),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      withWeight = !on;
    },
    pathAt: (s, v) => track.at(s, v).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      riding = s !== null;
      if (s === null) {
        lift = { ...parked(START), y: lift.y, target: lift.y > RISE / 2 ? RISE : 0, doors: 0 };
        wanted = START;
        arrange();
        return;
      }
      withWeight = true;
      lift = rideLift(s);
      shown = clamp(Math.abs(effort(4, 0)) / FULL);
      arrange();
    },
  };
}

/** Some thin round ropes side by side whose course can change every frame. */
class Rope {
  readonly geometry = new BufferGeometry();
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  constructor(
    private readonly points: number,
    private readonly count: number,
    private readonly radius: number,
    private readonly around = 6,
  ) {
    const size = points * count * (around + 1) * 3;
    this.position = new BufferAttribute(new Float32Array(size), 3);
    this.normal = new BufferAttribute(new Float32Array(size), 3);
    const index: number[] = [];
    for (let c = 0; c < count; c++)
      for (let i = 0; i < points - 1; i++)
        for (let j = 0; j < around; j++) {
          const a = (c * points + i) * (around + 1) + j;
          const b = a + around + 1;
          index.push(a, a + 1, b, b, a + 1, b + 1);
        }
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', this.normal);
    this.geometry.setIndex(index);
  }
  lay(line: P2[], gap: number): void {
    for (let i = 0; i < this.points; i++) {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(this.points - 1, i + 1)]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      for (let c = 0; c < this.count; c++) {
        const z = (c - (this.count - 1) / 2) * gap;
        for (let j = 0; j <= this.around; j++) {
          const angle = (j / this.around) * Math.PI * 2;
          const [u, w] = [Math.cos(angle), Math.sin(angle)];
          const k = (c * this.points + i) * (this.around + 1) + j;
          this.position.setXYZ(k, line[i][0] + nx * u * this.radius, line[i][1] + ny * u * this.radius, z + w * this.radius);
          this.normal.setXYZ(k, nx * u, ny * u, w);
        }
      }
    }
    this.position.needsUpdate = this.normal.needsUpdate = true;
    this.geometry.computeBoundingSphere();
    this.geometry.boundingBox = null;
  }
}
