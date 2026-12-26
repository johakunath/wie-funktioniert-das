import { CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Path, Quaternion, Shape, TubeGeometry, Vector2, Vector3, type BufferGeometry, type MeshPhysicalMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BIKE, GEARS, LEGS, LINKS, PITCH, PULLEY, RING, SPROCKETS, along, chain, guideAt, parked, radius, ratio, step as advance, topOf, type ChainPath, type Spot } from './motion';

const SCALE = 0.0085; // one millimetre in the hall
const SLAB = 34;
const MIDDLE = 45; // the plane of frame and wheel lies this far behind the chainring
const LEFT = -440; // ends of the piece of road, in u
const RIGHT = 340;
const [AU, AV] = BIKE.axle;
const [BU, BV] = BIKE.bracket;
const TAU = Math.PI * 2;
const START = 5; // gear
const RATCHET = 18;

/** The bike drives to the right of the screen, so u (forwards) is -x. */
const at = (u: number, v: number, z = 0): P3 => [-u, v, z];
/** Point on a circle, `turn` clockwise from the top as seen by the viewer. */
const polar = (r: number, turn: number): P2 => [-Math.sin(turn * TAU) * r, Math.cos(turn * TAU) * r];
/** Plane of a sprocket. The smallest one is nearest to us. */
const plane = (gear: number): number => (3 - gear) * 5;

/** Rear half of a children's bike on a piece of road, millimetres. We look at the chain side, from -z. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#D9A514', 0.3, 0, { clearcoat: 1, clearcoatRoughness: 0.1 });
  const plug = palette.shell('#3A4245', 0.6);
  const hanger = palette.early(palette.shell('#B4BABD', 0.4, 0.7));
  const guard = palette.shell('#F3F4F1', 0.35, 0, { clearcoat: 0.6 });
  const rubber = palette.shell('#23282A', 0.85);
  const rim = palette.shell('#CDD3D6', 0.28, 0.75);
  const tube = palette.solid('#5E686C', 0.75, 0, { side: 2 });
  const seat = palette.shell('#2C3336', 0.6);
  const alu = palette.solid('#D5DADC', 0.3, 0.7);
  const cogs = [palette.solid('#8C9598', 0.34, 0.8), palette.solid('#B9C0C3', 0.32, 0.8)];
  const plastic = palette.solid('#2F3639', 0.55);
  const amber = palette.solid('#F6A313', 0.25, 0, { clearcoat: 1 });
  const pawlSteel = palette.solid('#E8C15A', 0.35, 0.6);
  const asphalt = palette.solid('#5A6164', 0.95);
  const earth = palette.solid('#A79A86', 0.95);
  const white = palette.solid('#F4F5F2', 0.8);
  const linkSteel = palette.solid('#FFFFFF', 0.33, 0.65);

  // Everything stands on a piece of road that can be tilted around its left end.
  const tilt = new Group();
  tilt.position.set(-LEFT, 0, 0);
  root.add(tilt);
  const world = new Group();
  world.position.set(LEFT, SLAB, 0);
  tilt.add(world);
  const piece = (part: string | null, apart: P3): Group => kit.piece(part, apart, world);

  // --- road --------------------------------------------------------------------
  const road = piece('strasse', [0, 0, 0]);
  kit.box([RIGHT - LEFT, 10, 230], asphalt, road, at((LEFT + RIGHT) / 2, -5.2, 40), 2);
  kit.box([RIGHT - LEFT, SLAB - 10, 230], earth, road, at((LEFT + RIGHT) / 2, -10 - (SLAB - 10) / 2, 40), 2);
  const DASH = 250;
  const marks = Array.from({ length: 5 }, () => {
    const mark = kit.box([1, 1, 13], white, road, [0, 0, -48], 0);
    const notch = kit.box([1, 9, 1], white, road, [0, -5.2, -75.2], 0);
    mark.userData.moves = notch.userData.moves = true;
    return [mark, notch];
  });
  const jack = kit.piece(null, [0, 0, 0]);
  const columns = [-30, 110].map((z) => {
    const column = kit.bar('y', 9, 1, steel, jack, at(RIGHT - 60, 0, z), 24);
    column.userData.moves = true;
    return column;
  });

  // --- wheel -------------------------------------------------------------------
  const WHEEL_OFF: P3 = [400, 0, 0];
  const wheel = piece('speichen', WHEEL_OFF);
  const tyre = kit.piece('reifen', [0, 0, 0], wheel);
  const section = (r: number, thick: number, n = 22): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = mix(-2.45, 2.45, i / n);
    return [Math.sin(a) * (r - thick) * 0.98, 225 + Math.cos(a) * (r - thick)];
  });
  const skin = [...section(24.5, 0), ...section(24.5, 3.4).reverse()];
  skin.push(skin[0]);
  // A window is cut into the tyre: 36 degrees that come off with the slider.
  const WINDOW = 0.1;
  const lathe = (parent: Group, profile: P2[], material: MeshPhysicalMaterial, from: number, share: number, segments: number): void => {
    // Turned around y first, where angle 0 points to +z; after tipping, that is straight down.
    const g = new LatheGeometry(profile.map(([z, r]) => new Vector2(r, z)), segments, from * TAU, share * TAU).rotateX(Math.PI / 2);
    kit.add(g, material, parent, [0, 0, MIDDLE]);
  };
  lathe(tyre, skin, rubber, WINDOW, 1 - WINDOW, 90);
  const pane = kit.piece('reifen', [0, 0, 0], wheel);
  lathe(pane, skin, rubber, 0, WINDOW, 10);
  const inner = kit.piece('schlauch', [0, 0, 0], wheel);
  lathe(inner, [...section(19.5, 0, 18), section(19.5, 0, 18)[0]], tube, 0, 1, 72);
  for (let i = 0; i < 64; i++)
    for (const [z, shift] of [[-9, 0], [0, 0.5], [9, 0]]) {
      const turn = (i + shift) / 64;
      const inWindow = turnInside(turn, WINDOW);
      const [x, y] = polar(249.4, turn);
      kit.box([13, 3.4, 6.4], rubber, inWindow ? pane : tyre, [x, y, MIDDLE + z], 0, [0, 0, turn * TAU]);
    }
  kit.lid(pane, [0, 0, -60]);
  for (const end of [0, WINDOW]) {
    const face = new Shape(skin.map(([z, r]) => new Vector2(z, r)));
    const mesh = kit.face(face, cut, tyre);
    // The outline is drawn in (z, r); stand it up across the wheel at the end of the window.
    const [dx, dy] = down(end);
    mesh.matrixAutoUpdate = true;
    mesh.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(dx, dy, 0), new Vector3(-dy, dx, 0)));
    mesh.position.set(0, 0, MIDDLE);
  }
  const rimProfile: P2[] = [[-13, 214], [-13.5, 206], [-10, 201], [-6, 197], [6, 197], [10, 201], [13.5, 206], [13, 214], [10.5, 214], [10, 207], [-10, 207], [-10.5, 214], [-13, 214]];
  lathe(wheel, [...rimProfile].reverse(), rim, 0, 1, 90);
  for (let i = 0; i < 28; i++) {
    const side = i % 2 ? 1 : -1;
    const lean = Math.floor(i / 2) % 2 ? 1 : -1;
    const [hx, hy] = polar(19, i / 28 + lean * 0.115);
    const [rx, ry] = polar(198, i / 28);
    kit.rod([hx, hy, MIDDLE + side * 22], [rx, ry, MIDDLE + side * 3], 1.1, steel, wheel, 6);
  }
  for (const turn of [0.2, 0.7]) {
    const [x, y] = polar(140, turn);
    kit.box([42, 24, 7], amber, wheel, [x, y, MIDDLE - 9], 5, [0, 0, turn * TAU]);
  }
  const [vx, vy] = polar(196, 0.45);
  const [wx, wy] = polar(168, 0.45);
  kit.rod([vx, vy, MIDDLE], [wx, wy, MIDDLE], 3.2, chrome, wheel, 12);
  kit.turned('z', [[16, 5], [18, 24], [22, 25], [24, 22], [26, 14], [64, 14], [66, 22], [68, 25], [72, 24], [74, 5]], alu, wheel, [0, 0, 0], 40);

  // --- sprockets and freewheel -------------------------------------------------------
  // When apart, they stand in a row, from the biggest to the smallest.
  let place = 95;
  const cassette = SPROCKETS.map((teeth, i) => {
    const r = radius(teeth) + 4;
    place -= r;
    const group = piece('ritzel', [place, 205, 0]);
    place -= r + 12;
    const holes: Path[] = [];
    if (teeth > 17) {
      const middle = (19 + radius(teeth) - 5) / 2;
      const wide = Math.min(8.5, (radius(teeth) - 24) / 3.4);
      for (let k = 0; k < 7; k++) holes.push(circle(polar(middle, k / 7), wide));
    }
    kit.plate(cog(teeth, 17.5, holes), 2.2, cogs[i % 2], group, 0, 0);
    kit.turned('z', [[-2.4, 17.5], [-2.4, 20.5], [2.4, 20.5], [2.4, 17.5]], steelDark, group, [0, 0, 0], 36);
    return group;
  });
  const FREE: P3 = [-80, -60, -160];
  const body = piece('freilauf', FREE);
  const ratchet = new Shape();
  for (let i = 0; i < RATCHET; i++)
    for (const [a, r] of [[0, 15.6], [0.5, 14.3], [0.985, 12.9]] as P2[]) {
      const p = polar(r, (i + a) / RATCHET);
      if (i === 0 && a === 0) ratchet.moveTo(...p);
      else ratchet.lineTo(...p);
    }
  const collar = new Shape().absarc(0, 0, 17.4, 0, TAU, false) as Shape;
  collar.holes.push(ratchet);
  kit.plate(collar, 36, steelDark, body, 0, 0);
  const cutRing = new Shape().absarc(0, 0, 17.4, 0, TAU, false) as Shape;
  cutRing.holes.push(ratchet);
  kit.face(cutRing, cut, body, -18.1);
  const cap = piece('freilauf', FREE);
  kit.turned('z', [[-19.2, 8.2], [-20.6, 9], [-20.6, 17], [-19.6, 18.6], [-18.2, 18.6], [-18.2, 8.2], [-19.2, 8.2]], steel, cap, [0, 0, 0], 44).material = palette.shell('#B4BABD', 0.34, 0.8, { side: 2 });
  for (let i = 0; i < 8; i++) {
    const [x, y] = polar(13, i / 8);
    kit.bar('z', 1.6, 0.6, plastic, cap, [x, y, -20.7], 12).material = plug;
  }
  kit.lid(cap, [0, 0, -50]);
  const core = piece('sperrklinke', [-80, -60, -120]);
  kit.bar('z', 10.4, 35, alu, core, [0, 0, 0], 40);
  const pawls = [0, 0.5].map((turn) => {
    const arm = new Group();
    const [x, y] = polar(9.6, turn);
    arm.position.set(x, y, -13);
    core.add(arm);
    kit.plate(shape([[-1.9, 1.8, 1.2], [-1.9, -2, 1.2], [7.6, -1.2, 0.3], [8.4, 1.3, 0.2]]), 11, pawlSteel, arm, 0, 0.2);
    kit.bar('z', 1.1, 11.4, steelDark, arm, [0, 0, 0], 14);
    return { arm, turn };
  });

  // --- crank, chainring, pedals -----------------------------------------------------------
  const ring = piece('kettenblatt', [-150, 0, 0]);
  const windows = Array.from({ length: 5 }, (_, i) => {
    const p = new Path();
    const [a, b] = [(i + 0.14) / 5, (i + 0.86) / 5];
    for (let k = 0; k <= 10; k++) p[k ? 'lineTo' : 'moveTo'](...polar(60, mix(a, b, k / 10)));
    for (let k = 10; k >= 0; k--) p.lineTo(...polar(28, mix(a + 0.022, b - 0.022, k / 10)));
    p.closePath();
    return p;
  });
  kit.plate(cog(RING, 9, windows), 3, alu, ring, 0, 0.25);
  for (let i = 0; i < 5; i++) {
    const [x, y] = polar(62, i / 5);
    kit.bar('z', 4, 5.4, steelDark, ring, [x, y, 0], 18);
    kit.bar('z', 2, 6, steel, ring, [x, y, 0], 6);
  }
  const cranks = [-1, 1].map((side) => {
    const group = piece('kurbel', side < 0 ? [-250, 0, -30] : [-200, 0, 120]);
    const z = side < 0 ? -25 : 2 * MIDDLE + 25;
    const arm = new Shape();
    arm.absarc(0, 0, 15, Math.PI, TAU, false);
    arm.lineTo(9.5, BIKE.crank);
    arm.absarc(0, BIKE.crank, 9.5, 0, Math.PI, false);
    arm.closePath();
    kit.plate(arm, 11, plastic, group, z, 1.6);
    kit.bar('z', 8, 1.2, steel, group, [0, 0, z + side * 6], 24);
    kit.bar('z', 4, 1.4, steelDark, group, [0, 0, z + side * 6.6], 6);
    if (side < 0) kit.bar('z', 8.4, 2 * MIDDLE + 48, steelDark, group, [0, 0, MIDDLE], 20);
    return group;
  });
  const pedals = [-1, 1].map((side) => {
    const group = piece('pedal', side < 0 ? [-310, 0, -90] : [-250, 0, 190]);
    const z = side < 0 ? -79 : 2 * MIDDLE + 79;
    kit.bar('z', 4.2, 92, steel, group, [0, 0, z - side * 6], 14);
    kit.bar('z', 9, 78, plastic, group, [0, 0, z], 20);
    for (const u of [-1, 1]) {
      kit.box([11, 23, 80], plastic, group, [u * 34, 0, z], 3);
      kit.box([1.6, 13, 52], amber, group, [u * 40, 0, z], 0.6);
    }
    for (const end of [-1, 1]) kit.box([70, 17, 9], plastic, group, [0, 0, z + end * 35], 3);
    return group;
  });

  // --- frame ------------------------------------------------------------------------------------
  const FRAME: P3 = [-330, 330, 40];
  const frame = piece('rahmen', FRAME);
  const seatTop: [number, number] = [119, 457];
  const RD = -26;
  kit.bar('z', 20, 66, paint, frame, at(BU, BV, MIDDLE), 36);
  for (const side of [-1, 1]) {
    kit.bar('z', 17, 3, plug, frame, at(BU, BV, MIDDLE + side * 34), 32);
    const z = side < 0 ? RD : 2 * MIDDLE - RD;
    kit.rod(at(BU - 12, BV, MIDDLE + side * 17), at(AU + 38, AV + 1, z), 8.5, paint, frame, 20, 6.5);
    kit.rod(at(seatTop[0] - 4, seatTop[1] - 4, MIDDLE + side * 13), at(AU + 20, AV + 32, z), 6.4, paint, frame, 18, 5.2);
    const drop = new Shape();
    drop.absarc(AU * -1, AV, 14, 0, TAU, false);
    const link = shape([[-AU + 8, AV + 12, 3], [-AU - 34, AV + 6, 3], [-AU - 46, AV + 3], [-AU - 46, AV - 4], [-AU - 30, AV - 6, 3], [-AU + 4, AV - 14, 3]]);
    const up = shape([[-AU + 10, AV + 8, 3], [-AU - 14, AV + 38, 3], [-AU - 26, AV + 34, 3], [-AU - 12, AV + 6, 3]]);
    for (const s of [drop, link, up]) kit.plate(s, 5, side < 0 ? hanger : steelDark, frame, z, 0.4);
    if (side < 0) kit.plate(shape([[-AU - 9, AV, 3], [-AU + 9, AV, 3], [-AU + 10, AV - 38, 6], [-AU - 8, AV - 38, 6]]), 5, hanger, frame, z, 0.4);
    kit.bar('z', 9, 6, side < 0 ? hanger : steel, frame, at(AU, AV, z + side * 5.5), 6);
  }
  const seatDir: [number, number] = [(seatTop[0] - BU) / 230, (seatTop[1] - BV) / 230];
  kit.rod(at(BU, BV, MIDDLE), at(seatTop[0] + seatDir[0] * 12, seatTop[1] + seatDir[1] * 12, MIDDLE), 14.5, paint, frame, 28);
  // The front of the bike is left out: the tubes end here.
  for (const [a, b, r] of [[[BU + 6, BV + 8], [334, 392], 17], [[seatTop[0] + 4, seatTop[1] - 16], [334, 474], 14]] as [[number, number], [number, number], number][]) {
    kit.rod(at(a[0], a[1], MIDDLE), at(b[0], b[1], MIDDLE), r, paint, frame, 28);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    kit.rod(at(b[0], b[1], MIDDLE), at(b[0] + d[0] * 4, b[1] + d[1] * 4, MIDDLE), r * 0.9, plug, frame, 28);
  }
  kit.rod(at(BU, 0, MIDDLE), at(BU, BV - 18, MIDDLE), 6, black, piece(null, [0, 0, 0]), 18);
  kit.bar('y', 26, 5, black, road, at(BU, 2.5, MIDDLE), 32);
  const saddle = piece('sattel', [-330, 390, 40]);
  const postTop: [number, number] = [seatTop[0] + seatDir[0] * 62, seatTop[1] + seatDir[1] * 62];
  kit.rod(at(seatTop[0] - seatDir[0] * 30, seatTop[1] - seatDir[1] * 30, MIDDLE), at(...postTop, MIDDLE), 12, alu, saddle, 24);
  kit.bar('z', 16, 30, steelDark, saddle, at(...postTop, MIDDLE), 24);
  const top = new Shape();
  top.moveTo(-105, 0);
  top.bezierCurveTo(-105, 62, -78, 74, -42, 62);
  top.bezierCurveTo(-5, 48, 30, 18, 118, 15);
  top.bezierCurveTo(132, 12, 132, -12, 118, -15);
  top.bezierCurveTo(30, -18, -5, -48, -42, -62);
  top.bezierCurveTo(-78, -74, -105, -62, -105, 0);
  const cushion = new ExtrudeGeometry(top, { depth: 9, bevelEnabled: true, bevelSize: 11, bevelThickness: 11, bevelOffset: -11, bevelSegments: 6, curveSegments: 18 }).rotateX(-Math.PI / 2).rotateY(Math.PI);
  // Higher at the back, sagging in the middle, falling off to the sides.
  const spots3 = cushion.getAttribute('position');
  for (let i = 0; i < spots3.count; i++) {
    const [x, y, z] = [spots3.getX(i), spots3.getY(i), spots3.getZ(i)];
    const back = smooth(-20, 100, x);
    spots3.setY(i, y * mix(0.75, 1.25, back) + 15 * back - 5 * smooth(-60, -125, x) - 0.0032 * z * z);
  }
  cushion.computeVertexNormals();
  kit.add(cushion, seat, saddle, at(postTop[0] + 8, postTop[1] + 22, MIDDLE), [0, 0, 0.03]);
  kit.rod(at(postTop[0] - 60, postTop[1] + 18, MIDDLE), at(postTop[0] + 60, postTop[1] + 12, MIDDLE), 3.5, steel, saddle, 10);

  // --- chain guard -----------------------------------------------------------------------------------
  const cover = piece('kettenschutz', [-140, -40, -330]);
  const outlineGuard = new Shape();
  outlineGuard.moveTo(...flat(-96, 262));
  outlineGuard.lineTo(...flat(-96, 330));
  outlineGuard.lineTo(...flat(BU - 6, BV + 90));
  for (let i = 0; i <= 30; i++) {
    const [x, y] = polar(90, mix(0, 0.62, i / 30));
    outlineGuard.lineTo(-BU + x, BV + y);
  }
  outlineGuard.lineTo(...flat(BU - 90, BV + 14));
  outlineGuard.closePath();
  outlineGuard.holes.push(circle([-BU, BV], 24));
  kit.plate(outlineGuard, 2.6, guard, cover, -17.6, 0.8);
  const stripe = new Shape();
  stripe.moveTo(...flat(-82, 300));
  stripe.lineTo(...flat(-82, 312));
  stripe.lineTo(...flat(BU - 10, BV + 76));
  stripe.lineTo(...flat(BU - 14, BV + 58));
  stripe.closePath();
  kit.plate(stripe, 0.8, paint, cover, -19.2, 0);
  kit.lid(cover, [0, 0, -120]);

  // --- derailleur ----------------------------------------------------------------------------------------
  const MECH: P3 = [70, -40, -210];
  const mechBlock = piece('schaltwerk', MECH);
  const block: P3 = at(AU - 1, AV - 31, RD - 8);
  kit.bar('z', 9.5, 11, plastic, mechBlock, block, 28);
  kit.bar('z', 4.5, 12, steel, mechBlock, [block[0], block[1], block[2] - 0.6], 6);
  kit.box([17, 19, 12], plastic, mechBlock, [block[0] - 2, block[1] - 12, block[2] + 1], 4);
  const links = [0, 1].map(() => {
    const arm = kit.box([5, 1, 9], alu, mechBlock, [0, 0, 0], 0);
    arm.userData.moves = true;
    return arm;
  });
  const knuckle = piece('schaltwerk', MECH);
  kit.bar('z', 9, 12, plastic, knuckle, [0, 0, -14], 26);
  kit.box([13, 18, 11], plastic, knuckle, [0, 7, -14], 4);
  const cage = piece('schaltwerk', MECH);
  const plateShape = shape([[8, -7, 7], [8, 7, 7], [-64, 6, 6], [-64, -6, 6]]);
  plateShape.holes.push(shape([[-14, -2.6, 2.5], [-14, 2.6, 2.5], [-42, 2.6, 2.5], [-42, -2.6, 2.5]]) as unknown as Path);
  for (const z of [-6.6, 6.6]) {
    kit.plate(plateShape, 1.8, alu, cage, z, 0.2);
    for (const x of [0, -56]) kit.bar('z', 3, 1, steelDark, cage, [x, 0, z + Math.sign(z) * 1.2], 6);
  }
  const pulleys = [0, 1].map(() => {
    const group = piece('roellchen', [70, -40, -170]);
    const holes = Array.from({ length: 5 }, (_, i) => circle(polar(11.5, i / 5), 2.6));
    kit.plate(cog(PULLEY, 3, holes, 0.72), 4.2, plastic, group, 0, 0);
    kit.bar('z', 5.4, 6, steel, group, [0, 0, 0], 20);
    return group;
  });

  // Housing of the shift cable, from the derailleur up the seat stay and along the top tube.
  const cable = piece('schaltzug', [-330, 330, 0]);
  const course: P3[] = [at(AU - 14, AV - 38, RD - 10), at(AU - 44, AV - 33, RD - 10), at(AU - 54, AV + 12, RD - 10), at(AU - 24, AV + 54, RD - 9), at(AU + 34, AV + 60, RD - 4), at(-96, 332, -18), at(55, 427, 12), at(100, 460, 22), at(170, 466, MIDDLE - 15), at(334, 491, MIDDLE - 12)];
  kit.add(new TubeGeometry(new CatmullRomCurve3(course.map((p) => new Vector3(...p)), false, 'centripetal'), 120, 2.4, 8), black, cable);
  kit.rod(course[0], [block[0] - 4, block[1] - 12, block[2] - 6], 0.9, chrome, cable, 8);
  kit.rod(at(AU - 16, AV - 38, RD - 10), at(AU - 24, AV - 39, RD - 10), 3.3, chrome, cable, 12);

  // --- chain ------------------------------------------------------------------------------------------------
  const loop = piece('kette', [0, 0, -60]);
  const [outer, innerLinks] = [true, false].map((isOuter) => {
    const mesh = new InstancedMesh(link(isOuter), linkSteel, LINKS / 2);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    loop.add(mesh);
    return mesh;
  });

  kit.bake();

  // --- state ---------------------------------------------------------------------------------------------------
  let ride = { ...parked(START), crank: 0.13, wheel: 0.3 };
  let goal = ride.crank;
  let target = START;
  let slope = 0;
  let slopeGoal = 0;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let riding: number | null = null;
  let kept = ride;
  /** Small turns that bring teeth into the links, and the pawls behind their teeth. */
  let mesh = 0;
  let grip = 0;
  let path: ChainPath = chain(START, START);
  let still = 0;
  const spots: Spot[] = Array.from({ length: LINKS + 1 }, () => ({ u: 0, v: 0, run: 0, t: 0 }));
  const m4 = new Matrix4();
  const q = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const middle = new Vector3();
  const axisZ = new Vector3(0, 0, 1);
  const cold = [new Color('#C9CFD1'), new Color('#7F888C')];
  const hot = new Color('#FF9500');
  const colour = new Color();
  const [pa, pb] = [new Vector3(), new Vector3()];

  const planeOf = ({ run, t }: Spot): number => {
    const [zs, zm] = [plane(ride.gear), plane(ride.mech)];
    if (run === 0) return zs;
    if (run === 1) return zs * (1 - t);
    if (run === 2) return 0;
    if (run === 3) return zm * t;
    if (run === 7) return mix(zm, zs, t);
    return zm;
  };
  /** Only the upper run pulls. On the wheels the pull goes over to the teeth bit by bit. */
  const pull = ({ run, t }: Spot): number => (run === 1 ? 1 : run === 0 ? t ** 3 : run === 2 ? (1 - t) ** 3 : 0);
  const force = (): number => clamp(ride.torque / LEGS.most) ** 0.8;

  const arrange = (settle: number): void => {
    const angle = Math.atan(slope);
    tilt.rotation.z = -angle;
    const lift = Math.sin(angle) * (RIGHT - 60 - LEFT);
    for (const column of columns) {
      column.visible = lift > 1;
      column.scale.y = Math.max(1, lift + 4);
      column.position.y = lift / 2;
    }

    path = chain(ride.gear, ride.mech);
    const start = topOf(path, 1);
    for (let k = 0; k <= LINKS; k++) along(path, start + (ride.crank * RING + k) * PITCH, spots[k]);
    const f = force();
    for (let k = 0; k < LINKS; k++) {
      const [a, b] = [spots[k], spots[k + 1]];
      const set = k % 2 ? innerLinks : outer;
      middle.set(-(a.u + b.u) / 2, (a.v + b.v) / 2, (planeOf(a) + planeOf(b)) / 2);
      q.setFromAxisAngle(axisZ, Math.atan2(b.v - a.v, a.u - b.u));
      set.setMatrixAt(k >> 1, m4.compose(middle, q, one));
      set.setColorAt(k >> 1, colour.lerpColors(cold[k % 2], hot, f * pull(a)));
    }
    for (const set of [outer, innerLinks]) {
      set.instanceMatrix.needsUpdate = true;
      set.instanceColor!.needsUpdate = true;
    }

    // Teeth fit into the links: the length of the upper run decides how the sprocket has to stand.
    const near = Math.round(ride.gear);
    const teeth = SPROCKETS[near];
    const wanted = (ride.crank * RING - (topOf(path, 0) - start) / PITCH) / teeth;
    const miss = nearest(wanted - ride.sprocket - mesh, 1 / teeth);
    mesh += miss * (Math.abs(ride.gear - near) < 0.02 ? 1 : settle);
    const sprocket = ride.sprocket + mesh;
    cassette.forEach((group, i) => kit.put(group, ...at(AU, AV, plane(i)), sprocket * TAU));
    kit.put(body, ...at(AU, AV), sprocket * TAU);
    kit.put(cap, ...at(AU, AV), sprocket * TAU);

    // The hub runs ahead of the sprockets while the bike rolls: the pawls ride over the teeth.
    const driven = ride.crankRate > 0 && ride.crankRate * ratio(ride.gear) >= ride.wheelRate - 1e-4;
    let ahead = (ride.wheel + grip - sprocket) * RATCHET;
    if (driven || riding !== null) {
      grip -= nearest(ahead, 1) / RATCHET;
      ahead = 0;
    }
    ahead -= Math.floor(ahead + 1e-6);
    kit.put(core, ...at(AU, AV), (ride.wheel + grip) * TAU);
    const reach = mix(15.4, 12.8, clamp(ahead));
    for (const { arm, turn } of pawls) {
      // Triangle of middle, pivot and tip: two sides are fixed, the teeth give the third.
      const lag = Math.acos(clamp((9.6 ** 2 + reach ** 2 - 8.2 ** 2) / (2 * 9.6 * reach), -1, 1)) / TAU;
      const [px, py] = polar(9.6, turn);
      const [tx, ty] = polar(reach, turn - lag);
      arm.rotation.z = Math.atan2(ty - py, tx - px);
    }
    kit.put(wheel, ...at(AU, AV), ride.wheel * TAU);

    kit.put(ring, ...at(BU, BV), ride.crank * TAU);
    cranks.forEach((group, i) => kit.put(group, ...at(BU, BV), (ride.crank + i * 0.5) * TAU));
    pedals.forEach((group, i) => {
      const [x, y] = polar(BIKE.crank, ride.crank + i * 0.5);
      kit.put(group, -BU + x, BV + y, 0, tilt.rotation.z * -1);
    });

    const z = plane(ride.mech);
    const [gu, gv] = guideAt(ride.gear, ride.mech);
    kit.put(knuckle, ...at(gu, gv, z));
    kit.put(cage, ...at(gu, gv, z), -path.cage);
    // Both pulleys have as many teeth as go by in links.
    const run = (ride.crank * RING) / PULLEY;
    kit.put(pulleys[0], ...at(path.guide.u, path.guide.v, z), (-run + phase(path, 3, start)) * TAU);
    kit.put(pulleys[1], ...at(path.tension.u, path.tension.v, z), (run - phase(path, 2, start)) * TAU);
    links.forEach((arm, i) => {
      pa.set(block[0] - 6 + i * 12, block[1] - 14, block[2] + 2);
      pb.set(-gu - 6 + i * 12, gv + 11, z - 14);
      arm.position.copy(pa).add(pb).multiplyScalar(0.5);
      arm.scale.y = pa.distanceTo(pb);
      arm.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), pb.sub(pa).normalize());
    });

    // The road runs back under the wheel by exactly what the tyre unrolls.
    const gone = (ride.wheel * TAU * BIKE.wheel) % DASH;
    marks.forEach(([mark, notch], i) => {
      const from = LEFT + 4 + i * DASH - gone;
      for (const [m, length] of [[mark, 90], [notch, 90]] as const) {
        const [a, b] = [Math.max(LEFT + 3, from), Math.min(RIGHT - 3, from + length)];
        m.visible = b - a > 1;
        m.scale.x = Math.max(1, b - a);
        m.position.x = -(a + b) / 2;
      }
    });
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    slope += clamp(slopeGoal - slope, -dt * 0.07, dt * 0.07);
    const before = ride;
    ride = advance(ride, dt, goal, target, slope);
    const moving = Math.abs(ride.crankRate) + ride.wheelRate > 1e-4 || Math.abs(ride.mech - before.mech) > 1e-5 || Math.abs(ride.torque - before.torque) > 5 || slope !== slopeGoal;
    // One more frame after the last movement, so that everything stands where it belongs.
    still = moving ? 0 : still + 1;
    if (still > 1) return false;
    arrange(1 - Math.exp(-dt * 7));
    return true;
  };

  arrange(1);

  const contact = (): number => ride.crank * TAU;
  const spot: Spot = { u: 0, v: 0, run: 0, t: 0 };
  const course3 = (s: number, out: Vector3): Vector3 => {
    const k = (from: number, to: number): number => clamp((s - from) / (to - from));
    const c = contact();
    const arm = BIKE.crank;
    if (s < 0.12) return out.set(-BU - Math.sin(c) * arm, BV + Math.cos(c) * arm, mix(-124, -34, k(0.03, 0.12)));
    if (s < 0.24) return out.set(-BU - Math.sin(c) * arm * (1 - k(0.12, 0.24)), BV + Math.cos(c) * arm * (1 - k(0.12, 0.24)), -34);
    if (s < 0.34) return out.set(-BU, BV + radius(RING) * k(0.24, 0.34), mix(-34, -6, k(0.24, 0.3)));
    if (s < 0.6) {
      const length = path.legs[0].arc;
      along(path, mix(length + path.legs[0].straight, length, k(0.34, 0.6)), spot);
      return out.set(-spot.u, spot.v, planeOf(spot) - 7);
    }
    const teeth = radius(SPROCKETS[Math.round(ride.gear)]);
    if (s < 0.72) return out.set(-AU, AV + mix(teeth, 14, smooth(0, 1, k(0.6, 0.72))), mix(plane(ride.gear) - 7, -21, k(0.6, 0.68)));
    if (s < 0.78) return out.set(-AU, AV + mix(14, 0, k(0.72, 0.78)), -21);
    return out.set(-AU, AV + mix(0, -BIKE.wheel + 4, k(0.8, 0.97)), mix(-21, MIDDLE - 27, k(0.78, 0.9)));
  };

  return {
    root,
    home: { direction: [-2.3, 1.7, -8], target: [0.35, 2.35, 0.3], size: [8.2, 6.1], apartZoom: 0.72, apartShift: [0.1, 1.7, 0] },
    footprint: [8.4, 3.6],
    setPhases(next: Phases) {
      phases = next;
      arrange(1);
    },
    keepInView: () => [at(LEFT, 0, -70), at(postTop[0], postTop[1] + 45, 0), at(RIGHT, 0, -70)].map((p) => root.worldToLocal(world.localToWorld(new Vector3(...p))).toArray() as P3),
    setRunning() {},
    input(control, value) {
      if (control === 'gang') target = Math.round(clamp(value) * (GEARS - 1));
      if (control === 'treten') goal = Number.isNaN(value) ? ride.crank : value;
      still = 0;
    },
    value: (control) => (control === 'gang' ? ride.mech / (GEARS - 1) : ride.crank),
    step: (dt) => (riding === null ? step(dt) : false),
    setExperiment(on) {
      slopeGoal = on ? BIKE.hill : 0;
      still = 0;
    },
    pathAt(s, out) {
      course3(s, out);
      world.updateWorldMatrix(true, false);
      return world.localToWorld(out);
    },
    ride(s) {
      if (s === null) {
        riding = null;
        ride = { ...kept, crankRate: 0, wheelRate: 0, torque: 0 };
        goal = ride.crank;
        still = 0;
        arrange(1);
        return;
      }
      if (riding === null) kept = ride;
      riding = s;
      slope = slopeGoal = 0;
      const crank = kept.crank + s * 0.75;
      const turned = s * 0.75 * ratio(3);
      ride = { ...kept, gear: 3, mech: 3, crank, crankRate: 0.1, sprocket: kept.sprocket + turned, wheel: kept.wheel + turned, wheelRate: 0, torque: LEGS.most * 0.75 };
      arrange(1);
    },
  };
}

const flat = (u: number, v: number): P2 => [-u, v];
/** Difference to the nearest multiple of `whole`. */
const nearest = (x: number, whole: number): number => x - Math.round(x / whole) * whole;
/** Direction in the wheel at this share of a turn, counted as the lathe does: from straight down. */
const down = (share: number): P2 => [Math.sin(share * TAU), -Math.cos(share * TAU)];
/** Is this place (clockwise from the top) inside the window of the tyre? */
function turnInside(turn: number, window: number): boolean {
  // Clockwise from the top is -sin, cos; the lathe counts sin, -cos: half a turn apart, same direction.
  const share = (turn + 0.5) % 1;
  return share > 0.002 && share < window - 0.002;
}
/** How far the teeth of a pulley are off the links, in turns. */
function phase(path: ChainPath, leg: number, start: number): number {
  return (topOf(path, leg) - start) / PITCH / PULLEY;
}

function circle([x, y]: P2, r: number): Path {
  return new Path().absarc(x, y, r, 0, TAU, true) as Path;
}

/** Toothed wheel with a gap at the top, so that a roller of the chain can lie there. */
function cog(teeth: number, bore: number, holes: Path[], tip = 1): Shape {
  const r = radius(teeth);
  const profile: P2[] = [[-6.35, 3.4], [-5.2, 3], [-4.2, 0.5], [-3.3, -2.5], [-1.7, -3.8], [0, -4.1], [1.7, -3.8], [3.3, -2.5], [4.2, 0.5], [5.2, 3]];
  const points: Corner[] = [];
  for (let i = 0; i < teeth; i++) for (const [a, h] of profile) points.push([...polar(r + (h > 0 ? h * tip : h), (i + a / PITCH) / teeth)] as Corner);
  const s = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  s.holes.push(circle([0, 0], bore), ...holes);
  return s;
}

/** One link: two plates shaped like an eight; the inner ones carry the rollers. */
function link(isOuter: boolean): BufferGeometry {
  const plate = new Shape();
  const h = PITCH / 2;
  plate.absarc(h, 0, 4.3, -Math.PI / 2, Math.PI / 2, false);
  plate.quadraticCurveTo(0, 2.3, -h, 4.3);
  plate.absarc(-h, 0, 4.3, Math.PI / 2, (Math.PI * 3) / 2, false);
  plate.quadraticCurveTo(0, -2.3, h, -4.3);
  const parts: BufferGeometry[] = [];
  const z = isOuter ? 3.3 : 2.1;
  for (const side of [-1, 1]) parts.push(new ExtrudeGeometry(plate, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, side * z - 0.5));
  for (const x of [-h, h]) parts.push(new CylinderGeometry(isOuter ? 1.9 : 3.8, isOuter ? 1.9 : 3.8, isOuter ? 8.4 : 3.4, 10).rotateX(Math.PI / 2).translate(x, 0, 0));
  return mergeGeometries(
    parts.map((g) => {
      const flatOne = g.index ? g.toNonIndexed() : g;
      flatOne.deleteAttribute('uv');
      return flatOne;
    }),
  )!;
}
