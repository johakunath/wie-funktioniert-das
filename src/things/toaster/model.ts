import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, SphereGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, line, shape, Track, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow, Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { FULL, TRAVEL, calm, fresh, glowing, powered, smoke, steam, step as advance, wish, type Toaster } from './motion';

const SCALE = 0.115; // one centimetre
const [LEFT, RIGHT, HIGH, DEEP] = [19.5, -21.5, 18.5, 6.6];
const SKIN = 0.45;
const FLOOR = 1.4; // feet
const CUT = -3.7; // the near wall ends here, everything behind it stays
const [SLOT_L, SLOT_R] = [15.2, -8.2];
const BAY = -9.4; // wall between the hot part and the works
const ROD = -13.2; // guide of the sled, the magnet stands in front of it
const HOOK = -16.2; // spring
const CARD = -19.2; // timer
const NEAR = -2.4; // magnet, switch and timer stand in front of the sled
const LOAF: P2 = [9.4, -2.3]; // middles of the two slices
const REST = 12; // bottom of the bread when the sled is up
const MICA = 2.7;
const KNOB = 5.9;
/** The heating wire goes round its sheet nine times. */
const [ROWS, LIFT] = [9, 0.61];
const rowAt = (i: number): number => FLOOR + 2.7 + i * 2 * LIFT;

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const body = palette.shell('#8DBDAC', 0.35, 0, { clearcoat: 0.7 });
  const lining = palette.shell('#C9CDCB', 0.3, 0.8);
  const bright = palette.shell('#E3E6E6', 0.16, 0.9);
  const dark = palette.solid('#2B3134', 0.6);
  const wood = palette.solid('#B98D5C', 0.75);
  const mica = palette.solid('#E9DCB4', 0.3, 0, { transparent: true, opacity: 0.13, side: 2, depthWrite: false });
  const [wireFront, wireBack] = [0, 1].map(() => palette.solid('#5E564F', 0.55, 0.5, { emissive: '#FF4A08', emissiveIntensity: 0 }));
  const copper = palette.solid('#C27540', 0.4, 0.6, { emissive: '#FFB640', emissiveIntensity: 0 });
  const board = palette.solid('#2F6E4E', 0.55);
  const brass = palette.solid('#D3A548', 0.35, 0.8);
  const orange = palette.solid('#E9862F', 0.5, 0, { clearcoat: 0.4 });
  const [crumb, middle, crust] = [palette.solid('#F1DDB0', 0.9), palette.solid('#F3E1B8', 0.9), palette.solid('#A8692F', 0.85)];
  const full = palette.solid('#FFC23A', 0.4, 0, { emissive: '#FFB321', emissiveIntensity: 0.7 });

  root.position.y = 1.2 * SCALE;
  kit.box([57, 1.2, 26], wood, kit.piece('brett'), [-5.5, -0.6, 1.6], 0.4);

  // --- casing: a ring round the works, in slices from front to back with gaps for slot and lever ---------------------------------------------------
  const ARC = 25;
  const arc = (x: number, y: number, r: number, from: number): Corner[] => Array.from({ length: ARC }, (_, i): Corner => {
    const a = from + (i / (ARC - 1)) * (Math.PI / 2);
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
  const [TOP, R] = [FLOOR + HIGH, 3];
  /** Anticlockwise from the bottom left, with points at the ends of both gaps. */
  const SLIT: P2 = [FLOOR + 1.8, FLOOR + 12.4];
  const ring: Corner[] = [
    [LEFT, FLOOR], ...arc(LEFT - R, TOP - R, R, 0), [SLOT_L, TOP], [SLOT_R, TOP], ...arc(RIGHT + R, TOP - R, R, Math.PI / 2), [RIGHT, SLIT[1]], [RIGHT, SLIT[0]], [RIGHT, FLOOR],
  ];
  const inner = inset(ring, SKIN);
  // The slices overlap a little, otherwise their edges shine through at the joints.
  const LAP = 0.04;
  const wall = (from: number, to: number, z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D): void => {
    const n = ring.length;
    const list = Array.from({ length: (to - from + n) % n || n }, (_, i) => (from + i) % n).concat(to);
    kit.add(new ExtrudeGeometry(shape([...list.map((i) => ring[i]), ...list.map((i) => inner[i]).reverse()]), { depth: z1 - z0 + 2 * LAP, bevelEnabled: false }).translate(0, 0, z0 - LAP), material, parent);
  };
  const [SLOT_A, SLOT_B] = [ARC + 1, ARC + 2];
  const [SLIT_A, SLIT_B] = [2 * ARC + 3, 2 * ARC + 4];
  const [shellFar, shellNear] = [kit.piece('gehaeuse', [0, 0, 12]), kit.piece('gehaeuse', [43, 0, 0])];
  const whole = (z0: number, z1: number, g: Object3D): void => void kit.add(new ExtrudeGeometry(shape(ring, [...inner].reverse()), { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), body, g);
  whole(1.9, DEEP - SKIN, shellFar);
  whole(CUT, -1.9, shellFar);
  for (const [z0, z1] of [[-1.9, -0.45], [0.45, 1.9]]) wall(SLOT_B, SLOT_A, z0, z1, body, shellFar);
  wall(SLOT_B, SLIT_A, -0.45, 0.45, body, shellFar);
  wall(SLIT_B, SLOT_A, -0.45, 0.45, body, shellFar);
  kit.add(new ExtrudeGeometry(shape(ring), { depth: SKIN, bevelEnabled: false }).translate(0, 0, DEEP - SKIN), body, shellFar);
  kit.face(shape(ring, [...inner].reverse()), cut, shellFar, CUT - 0.015);
  whole(-DEEP + SKIN, CUT, shellNear);
  kit.add(new ExtrudeGeometry(shape(ring), { depth: SKIN - 0.12, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelOffset: -0.12, bevelSegments: 2 }).translate(0, 0, -DEEP + 0.12), body, shellNear);
  // Dots round the knob: from light to dark.
  for (let i = 0; i < 7; i++) {
    const a = mix(-2.2, 2.2, i / 6);
    kit.bar('z', 0.16 + i * 0.045, 0.1, dark, shellNear, [CARD + 2.5 * Math.sin(-a), KNOB + 2.5 * Math.cos(a), -DEEP - 0.03], 16);
  }
  for (const x of [LEFT - 2.5, RIGHT + 2.5]) for (const [z, g] of [[DEEP - 1.8, shellFar], [-DEEP + 1.8, shellNear]] as const) kit.bar('y', 0.9, FLOOR, dark, g, [x, FLOOR / 2, z], 24);
  // Dark foot of the casing with a bright line above it.
  for (const [g, z0, z1] of [[shellNear, -DEEP, CUT], [shellFar, CUT, DEEP]] as const) {
    const end = g === shellNear ? -DEEP : DEEP;
    kit.box([LEFT - RIGHT + 0.16, 1.5, 0.16], dark, g, [(LEFT + RIGHT) / 2, FLOOR + 0.75, end], 0.03);
    kit.box([LEFT - RIGHT + 0.2, 0.16, 0.2], chrome, g, [(LEFT + RIGHT) / 2, FLOOR + 1.55, end], 0.03);
    for (const x of [LEFT, RIGHT]) {
      kit.box([0.16, 1.5, z1 - z0], dark, g, [x, FLOOR + 0.75, (z0 + z1) / 2], 0.02);
      kit.box([0.2, 0.16, z1 - z0], chrome, g, [x, FLOOR + 1.55, (z0 + z1) / 2], 0.02);
    }
  }
  // Bright rim of the slot.
  const rim = kit.piece('schlitz', [0, 9, 0]);
  for (const s of [-1, 1]) {
    kit.box([SLOT_L - SLOT_R + 1.2, 0.3, 0.6], chrome, rim, [(SLOT_L + SLOT_R) / 2, TOP + 0.08, s * 1.9], 0.12);
    kit.box([0.6, 0.3, 4.4], chrome, rim, [s > 0 ? SLOT_L + 0.3 : SLOT_R - 0.3, TOP + 0.08, 0], 0.12);
  }

  // --- hot part: mirrors, sheets of mica with the heating wire, thin bars that hold the bread straight -------------------------------------------------------------
  const [mirrorBack, mirrorFront] = [kit.piece('spiegel', [0, 0, 8.6]), kit.piece('spiegel', [43, 0, 9])];
  const [HL, HR] = [SLOT_L + 0.4, SLOT_R - 0.6];
  kit.box([HL - HR, 14, 0.12], bright, mirrorBack, [(HL + HR) / 2, FLOOR + 8.2, 4.5], 0);
  kit.box([HL - HR, 14, 0.12], bright, mirrorFront, [(HL + HR) / 2, FLOOR + 8.2, -4.3], 0);
  kit.lid(mirrorFront, [0, 0, -1]);
  kit.box([0.14, 15.4, 8.4], lining, mirrorBack, [BAY, FLOOR + 8.2, 0.3], 0);
  // The slit for the arm of the sled is painted, a dark line on the sheet.
  for (const s of [-1, 1]) kit.box([0.05, 11.6, 0.7], black, mirrorBack, [BAY + s * 0.08, FLOOR + 7, 0], 0);
  ([[-MICA, wireFront, [0, 0, -10]], [MICA, wireBack, [0, 0, 4.4]]] as [number, MeshPhysicalMaterial, P3][]).forEach(([z, wire, apart]) => {
    const sheet = kit.piece('heizdraht', apart);
    const pane = kit.box([HL - HR - 0.6, 11.4, 0.08], mica, sheet, [(HL + HR) / 2, FLOOR + 7.6, z], 0);
    pane.userData.moves = true;
    pane.castShadow = false;
    pane.renderOrder = 3;
    pane.raycast = () => {};
    // The wire is wound round the sheet: across the front, over the edge, back behind it.
    for (let i = 0; i < ROWS; i++) {
      const y = rowAt(i);
      const [a, b] = [HL - 0.25, HR + 0.25];
      kit.rod([a, y, z - 0.09], [b, y + LIFT, z - 0.09], 0.085, wire, sheet, 6);
      if (i < ROWS - 1) kit.rod([b, y + LIFT, z + 0.09], [a, y + 2 * LIFT, z + 0.09], 0.06, wire, sheet, 6);
      kit.rod([b, y + LIFT, z - 0.12], [b, y + LIFT, z + 0.12], 0.085, wire, sheet, 6);
    }
    for (const x of [HL - 0.1, HR + 0.1]) kit.box([0.3, 12, 0.5], steelDark, sheet, [x, FLOOR + 7.6, z], 0.03);
  });
  const cage = kit.piece('gitter', [0, 0, 2.2]);
  const cageFront = kit.piece('gitter', [0, 0, -4]);
  for (const [z, g] of [[-1.35, cageFront], [1.35, cage]] as const) {
    for (const mid of LOAF) for (const dx of [-3.4, 0, 3.4]) kit.bar('y', 0.07, 14.6, chrome, g, [mid + dx, FLOOR + 8.9, z], 8);
    for (const y of [FLOOR + 1.7, FLOOR + 16.1]) kit.bar('x', 0.09, HL - HR, chrome, g, [(HL + HR) / 2, y, z], 8);
  }
  const tray = kit.piece('schublade', [6, -0.3, -18]);
  kit.box([HL - HR, 0.14, 7.4], steel, tray, [(HL + HR) / 2, FLOOR + 0.62, 0.3], 0);
  for (let i = 0; i < 34; i++) {
    const [a, b, c] = [Math.sin(i * 12.9) * 43758.5, Math.sin(i * 78.2) * 43758.5, Math.sin(i * 39.4) * 43758.5].map((v) => v - Math.floor(v));
    kit.box([0.16 + 0.2 * c, 0.12, 0.16 + 0.14 * a], i % 3 ? crust : crumb, tray, [mix(HL - 1, HR + 1, a), FLOOR + 0.74, mix(-2.8, 3.4, b)], 0, [0, c * 3, 0]);
  }

  // --- bread --------------------------------------------------------------------------------------------------------------------------------------------------------------
  const loaf = (by: number): Corner[] => {
    const half: Corner[] = [[4.9, 0.5], [4.95, 4.5], [4.75, 6.2], [5.35, 7.2], [5.3, 8.6], [4.5, 9.6], [3, 10.15], [1.4, 10.35]];
    const c = new CatmullRomCurve3([[3.9, 0], ...half, [0, 10.4]].map(([x, y]) => new Vector3(x, y, 0)), false, 'centripetal').getPoints(30).map((p): Corner => [p.x, p.y]);
    const all: Corner[] = [...c, ...c.slice(0, -1).reverse().map(([x, y]): Corner => [-x, y])];
    return by ? inset(all, by) : all;
  };
  const breads = LOAF.map((x) => {
    const slice = kit.piece('brot', [0, 13, 0]);
    kit.plate(shape(loaf(0)), 1.24, crust, slice, 0, 0.14);
    for (const s of [-1, 1]) {
      kit.plate(shape(loaf(0.42)), 0.1, crumb, slice, s * 0.61, 0.03);
      kit.plate(shape(loaf(1.5)), 0.06, middle, slice, s * 0.65, 0.02);
    }
    return { slice, x };
  });

  // --- sled: two rails under the bread, the arm through the wall, the iron plate for the magnet, the lever -----------------------------------------------------------
  const sled = kit.piece('schlitten', [0, 5.6, -1]);
  const LONG = SLOT_L - 0.4 - ROD;
  for (const z of [-0.55, 0.55]) kit.bar('x', 0.13, LONG, steel, sled, [ROD + LONG / 2, -0.15, z], 10);
  for (const mid of LOAF) for (const dx of [-3, 0, 3]) kit.box([0.35, 0.16, 1.9], steel, sled, [mid + dx, -0.12, 0], 0.03);
  kit.box([2, 4.6, 1.5], dark, sled, [ROD, 1.6, 0], 0.2);
  for (const y of [-0.8, 4]) kit.bar('y', 0.62, 0.3, brass, sled, [ROD, y, 0], 24);
  kit.box([ROD - HOOK + 0.8, 0.5, 0.9], steel, sled, [(ROD + HOOK) / 2 - 0.4, 0.5, 0], 0.08);
  // Tongue that closes the switch.
  kit.box([1.5, 0.45, 0.5], orange, sled, [ROD + 1.7, 1.6, -0.5], 0.08);
  kit.box([0.6, 0.8, 1.5], orange, sled, [ROD + 2.15, 1.6, -1.45], 0.1);
  const plate = kit.piece('anker', [0, 6.6, -6]);
  kit.box([1.3, 0.26, 1.6], steelDark, plate, [ROD, 3.6, -0.7], 0.05);
  kit.box([2.6, 0.4, 2.2], steel, plate, [ROD, 3.6, NEAR], 0.06);
  const lever = kit.piece('hebel', [-6, 5.6, -1]);
  kit.box([HOOK - RIGHT + 1.2, 0.5, 0.5], steel, lever, [(HOOK + RIGHT - 1.2) / 2, 0.5, 0], 0.06);
  kit.box([1.5, 1.1, 3.8], orange, lever, [RIGHT - 1.7, 0.5, 0], 0.35);

  const guide = kit.piece('fuehrung', [0, 0, 1.6]);
  const [BED, BEAM] = [FLOOR + 0.6, FLOOR + 16.4];
  kit.bar('y', 0.34, BEAM - BED, chrome, guide, [ROD, (BEAM + BED) / 2, 0], 20);
  kit.box([7, 0.4, 2.2], steelDark, guide, [-14.2, BEAM, 0], 0.06);
  kit.box([10.8, 0.3, 9], steelDark, guide, [-15.4, BED, 0], 0.06);

  // The spring is a wire in the shape of a screw. It gets a new length in every picture.
  const spring = kit.piece('feder', [-3, 1.5, -5]);
  const ANCHOR = BEAM - 0.4;
  const coil = new Coil(13, 0.62, 0.13);
  const coilMesh = new Mesh(coil.geometry, chrome);
  coilMesh.castShadow = true;
  coilMesh.userData.moves = true;
  coilMesh.position.set(HOOK, ANCHOR, 0);
  spring.add(coilMesh);

  // --- magnet, switch, timer -----------------------------------------------------------------------------------------------------------------------------------
  const HOLD = REST - TRAVEL + 3.4; // underside of the iron plate when the sled is down
  const magnet = kit.piece('magnet', [0, 0, -8]);
  kit.bar('y', 0.55, HOLD - BED, steelDark, magnet, [ROD, (HOLD + BED) / 2, NEAR], 28);
  for (const y of [BED + 0.5, HOLD - 0.35]) kit.bar('y', 1.25, 0.16, black, magnet, [ROD, y, NEAR], 32);
  const TURNS = 9;
  const [LOW, UP] = [BED + 0.72, HOLD - 0.55];
  const screw = (t: number, r: number, out: Vector3): Vector3 => {
    const a = -Math.PI / 2 - t * TURNS * Math.PI * 2;
    return out.set(ROD + r * Math.sin(a + Math.PI / 2 + 0.6), mix(UP, LOW, t), NEAR - r * Math.cos(a + Math.PI / 2 + 0.6));
  };
  const winding = new CatmullRomCurve3(Array.from({ length: TURNS * 14 + 1 }, (_, i) => screw(i / (TURNS * 14), 0.98, new Vector3())));
  kit.add(new TubeGeometry(winding, TURNS * 28, 0.17, 7), copper, magnet);
  kit.bar('y', 0.9, UP - LOW, copper, magnet, [ROD, (UP + LOW) / 2, NEAR], 28);

  const gate = kit.piece('schalter', [6, 0, -9]);
  const [POST, TIP, SPOT] = [BAY - 0.5, ROD + 1.6, -1.6];
  kit.box([0.7, 2.6, 1.1], dark, gate, [POST, 4.2, SPOT], 0.08);
  const strips = [4.95, 4.1].map((y) => {
    const strip = kit.piece('schalter', [0, 0, 0], gate);
    kit.box([POST - TIP, 0.09, 0.7], brass, strip, [(TIP - POST) / 2, 0, 0], 0.02);
    kit.bar('y', 0.22, 0.16, copper, strip, [TIP - POST + 0.3, y > 4.5 ? -0.1 : 0.1, 0], 16);
    return { strip, y };
  });

  const timer = kit.piece('timer', [-5, 0, -9]);
  kit.box([3.5, 12.4, 0.2], board, timer, [CARD, FLOOR + 7.4, NEAR + 0.7], 0.03);
  const FACE = NEAR + 0.58;
  const [CAN, CAN_LOW, CAN_HIGH] = [CARD + 0.1, 9.6, 14];
  const can = kit.bar('y', 1.05, CAN_HIGH - CAN_LOW, palette.solid('#DDE7EA', 0.1, 0, { transparent: true, opacity: 0.28, depthWrite: false }), timer, [CAN, (CAN_HIGH + CAN_LOW) / 2, FACE - 1.15], 32);
  can.userData.moves = true;
  can.castShadow = false;
  can.renderOrder = 4;
  for (const y of [CAN_LOW - 0.1, CAN_HIGH + 0.1]) kit.bar('y', 1.12, 0.24, steel, timer, [CAN, y, FACE - 1.15], 32);
  const store = kit.bar('y', 0.86, 1, full, timer, [CAN, CAN_LOW, FACE - 1.15], 28);
  store.userData.moves = true;
  // A small black chip with legs, a striped resistor.
  kit.box([1.5, 0.9, 0.5], black, timer, [CARD - 0.6, 8.1, FACE - 0.25], 0.05);
  for (const dx of [-0.5, 0, 0.5]) for (const s of [-1, 1]) kit.box([0.12, 0.35, 0.1], steel, timer, [CARD - 0.6 + dx, 8.1 + s * 0.55, FACE - 0.1], 0);
  kit.bar('x', 0.24, 1, palette.solid('#D9C08C', 0.5), timer, [CARD + 0.9, 7.9, FACE - 0.3], 16);
  for (const [dx, m] of [[-0.25, dark], [0, orange], [0.25, dark]] as const) kit.bar('x', 0.25, 0.1, m, timer, [CARD + 0.9 + dx, 7.9, FACE - 0.3], 16);

  const knob = kit.piece('regler', [-5, 0, -14]);
  kit.bar('z', 0.95, 0.7, steelDark, knob, [0, 0, FACE - 0.35], 28);
  kit.bar('z', 0.32, DEEP + FACE - 0.3, steel, knob, [0, 0, (FACE - DEEP - 0.3) / 2], 20);
  kit.bar('z', 1.75, 1.1, dark, knob, [0, 0, -DEEP - 0.75], 40, 1.6);
  kit.box([0.3, 1.3, 0.12], palette.solid('#F4F1EA', 0.5), knob, [0, 0.8, -DEEP - 1.33], 0.04);

  // --- socket, plug and wires ----------------------------------------------------------------------------------------------------------------------------------------
  const [OUTLET, WALL] = [-27.5, 12];
  const socket = kit.piece('steckdose', [-3, 0, 3]);
  const tile = palette.solid('#E7E4DA', 0.35, 0, { clearcoat: 0.6 });
  for (const [x, y] of [[-2.85, 2.9], [2.85, 2.9], [-2.85, 8.6], [2.85, 8.6]]) kit.box([5.5, 5.5, 0.8], tile, socket, [OUTLET + x, y, WALL + 0.8], 0.12);
  const white = palette.solid('#F7F6F2', 0.4, 0, { clearcoat: 0.3 });
  kit.box([7.4, 7.4, 0.7], white, socket, [OUTLET, 5.9, WALL + 0.15], 0.3);
  kit.turned('z', [[-0.24, 2.6], [-0.24, 2.25], [0.2, 2.15], [0.2, 0]].map(([z, r]): P2 => [z, r]), palette.solid('#D9D6CC', 0.5, 0, { side: 2 }), socket, [OUTLET, 5.9, WALL], 40);
  for (const s of [-1, 1]) kit.bar('z', 0.3, 0.1, black, socket, [OUTLET + s * 0.95, 5.9, WALL + 0.12], 20);
  const plug = kit.piece('stecker', [-3, 0, 3]);
  kit.bar('z', 1.95, 2.4, dark, plug, [0, 0, -1.3], 36, 1.5);
  for (const s of [-1, 1]) kit.bar('z', 0.22, 1.4, chrome, plug, [s * 0.95, 0, 0.55], 16);

  const wires = kit.piece('kabel');
  const path = (points: P3[]): CatmullRomCurve3 => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  const cord = path([[OUTLET, 5.9, WALL - 2.4], [OUTLET + 0.3, 5.4, WALL - 4.6], [OUTLET + 1.4, 1.6, WALL - 5.6], [OUTLET + 4, 0.35, WALL - 4.4], [-20, 0.4, 9.4], [-17.8, 1.2, 8.2], [-17.2, 2.7, 6.8], [-15.4, 2.75, 5.4], [-12, 2.4, 4.2], [-10.2, 2.36, 2.2], [-10, 2.36, -0.6], [POST - 0.1, 3, SPOT], [POST, 4.1, SPOT]]);
  const toHeat = path([[POST, 4.95, SPOT], [POST + 0.7, 5.1, SPOT - 0.7], [HR + 0.1, rowAt(0) + LIFT, -MICA - 0.3], [HR + 0.6, rowAt(0) + LIFT, -MICA - 0.09]]);
  const toTimer = path([[HR + 0.25, rowAt(1) + LIFT, -MICA + 0.09], [HR - 0.7, rowAt(1) + 0.3, -MICA - 0.4], [-10.6, 3.2, -4], [-12, 2.4, -4.2], [-15.4, 2.4, -4.1], [-17.4, 2.8, -3.4], [CARD + 0.8, 3.6, FACE - 0.1], [CARD + 1.3, 5, FACE - 0.1], [CARD + 1.3, 8.6, FACE - 0.1], [CAN, 9.4, FACE - 0.7]]);
  const toMagnet = path([[CAN - 0.6, 9.4, FACE - 0.5], [CARD + 1.2, 8.9, FACE - 0.4], [-17.2, 7.8, FACE - 0.5], [-15.8, 6, NEAR - 0.3], ...[0].map((): P3 => [winding.points[0].x, winding.points[0].y, winding.points[0].z])]);
  const home = path([[HR + 0.25, rowAt(ROWS - 1) + LIFT, -MICA], [HR - 0.8, 15, -2.4], [-10.2, 16.6, -0.4], [-10.2, 16.2, 2.6], [-10.3, 12, 4.6], [-10.4, 4, 4.9], [-12.4, 2.9, 5.2], [-15.6, 3.1, 5.8], [-17, 3, 6.8], [-17.5, 1.5, 8.5], [-20, 0.75, 9.9], [OUTLET + 4, 0.75, WALL - 4], [OUTLET + 1.7, 1.9, WALL - 5.3], [OUTLET + 0.6, 5.5, WALL - 4.3], [OUTLET + 0.2, 5.9, WALL - 2.4]]);
  const tube = (c: CatmullRomCurve3, r: number, material: MeshPhysicalMaterial, n: number): void => void kit.add(new TubeGeometry(c, n, r, 8), material, wires);
  tube(cord, 0.3, black, 110);
  tube(home, 0.3, black, 130);
  tube(toHeat, 0.12, copper, 20);
  tube(toTimer, 0.13, copper, 70);
  tube(toMagnet, 0.13, copper, 30);
  tube(path([[winding.points.at(-1)!.x, LOW, winding.points.at(-1)!.z], [-11.8, 2.5, -1.6], [-11.4, 2.36, 0.4], [-11.6, 2.5, 3.6], [-12.4, 2.9, 5]]), 0.12, copper, 30);

  kit.lid(shellNear, [0, 0, -3]);
  kit.bake();

  // Bread, sled and everything else move with these numbers.
  let now: Toaster = fresh();
  const want = wish();
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let [on, stuck, clean] = [false, false, false];
  let riding: number | null = null;
  let [flow, drift] = [0, 0];

  // --- current: glowing beads run along the wires ------------------------------------------------------------------------------------------------------------------------
  const STRIP = POST - TIP - 0.3;
  const front = (row: number) => line([HR, rowAt(row) + LIFT, -MICA - 0.09], [HL, rowAt(row), -MICA - 0.09]);
  const behind = (row: number) => line([HL, rowAt(row), -MICA + 0.09], [HR, rowAt(row) + 3 * LIFT, -MICA + 0.09]);
  type Way = { long: number; at: (t: number, out: Vector3) => Vector3 };
  const along = (c: CatmullRomCurve3): Way => ({ long: c.getLength(), at: (t, out) => c.getPointAt(clamp(t), out) });
  const strip = (i: number, back: boolean): Way => ({ long: STRIP, at: (t, out) => out.set(POST - STRIP * (back ? 1 - t : t), strips[i].strip.position.y + Math.tan(strips[i].strip.rotation.z) * -STRIP * (back ? 1 - t : t), SPOT) });
  const heat: Way[] = Array.from({ length: ROWS }, (_, i) => [{ long: HL - HR, at: front(i) }, { long: HL - HR, at: behind(i) }]).flat();
  const main = [along(cord), strip(1, false), strip(0, true), along(toHeat)];
  const side = [along(toTimer), along(toMagnet), along(winding)];
  // On the long heating wire they are far apart, otherwise they would hide its glow.
  const lanes = ([[main, 2.6], [heat, 13], [[along(home)], 2.6], [side, 2.6]] as [Way[], number][]).map(([list, gap]) => {
    const mesh = new InstancedMesh(new SphereGeometry(0.24, 10, 8), palette.solid('#FFD95A', 0.4, 0, { emissive: '#FFC933', emissiveIntensity: 1.3 }), Math.ceil(list.reduce((n, w) => n + w.long, 0) / gap) + 1);
    mesh.userData.moves = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.visible = false;
    wires.add(mesh);
    return { mesh, list, gap };
  });
  const [spot, matrix] = [new Vector3(), new Matrix4()];
  const beads = ({ mesh, list, gap }: (typeof lanes)[0], show: boolean): void => {
    mesh.visible = show;
    if (!show) return;
    let [n, from] = [0, 0];
    let at = flow % gap;
    for (const way of list) {
      for (; at < from + way.long && n < mesh.count; at += gap) mesh.setMatrixAt(n++, matrix.setPosition(way.at((at - from) / way.long, spot)));
      from += way.long;
    }
    for (; n < mesh.count; n++) mesh.setMatrixAt(n, matrix.makeScale(0, 0, 0));
    matrix.identity();
    mesh.instanceMatrix.needsUpdate = true;
  };

  // --- glow, steam and smoke ----------------------------------------------------------------------------------------------------------------------------------------------------
  const halos = LOAF.map((x) => {
    const halo = glow(24, '#FF7A2E');
    halo.mesh.position.set(x, FLOOR + 7.4, -MICA - 0.8);
    halo.mesh.raycast = () => {};
    root.add(halo.mesh);
    return halo;
  });
  const [mist, soot] = [new Specks(44, '#FFFFFF', '#E9EEF0', 1), new Specks(80, '#6B6864', '#4A4744', 1)];
  root.add(mist.points, soot.points);
  const puff = (specks: Specks, power: number, high: number, size: number, alpha: number): void => {
    for (let i = 0; i < specks.count; i++) {
      const t = (drift * 0.32 + i / specks.count) % 1;
      const side = LOAF[i % 2] + 4.2 * Math.sin(i * 7.3);
      const sway = Math.sin(i * 3.1 + t * 5) * 1.4 * t;
      specks.put(i, side + sway, TOP + 0.4 + t * high, Math.cos(i * 5.7) * 1.2 + sway * 0.6, size * (0.5 + 1.2 * t), power * alpha * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 1.2);
    }
    specks.points.visible = power > 0.01;
    specks.done();
  };

  const toned = (brown: number, pale: Color, out: Color): Color => {
    const b = clamp(brown, 0, 3);
    if (b < 1) return out.lerpColors(pale, GOLD, b);
    return b < 2 ? out.lerpColors(GOLD, DARK, b - 1) : out.lerpColors(DARK, COAL, b - 2);
  };
  const [PALE, PALER, RIND] = [new Color('#F1DDB0'), new Color('#F5E6C2'), new Color('#A8692F')];

  // The jump at the end of the ride: bread and sled for every sixtieth of a second.
  const jump: P2[] = [];
  {
    const w = { ...wish(), plug: false };
    let t: Toaster = { ...fresh(), y: -TRAVEL, bread: -TRAVEL };
    for (let i = 0; i < 40; i++) {
      jump.push([t.y, t.bread]);
      t = advance(t, w, 1 / 60);
    }
  }

  const LEAP = 0.96;
  const jumpAt = (t: number): P2 => jump[Math.round(clamp(t) * (jump.length - 1))];

  const track = new Track()
    .run(0.17, (t, out) => cord.getPointAt(t, out))
    .run(0.19, (t, out) => main[1].at(t, out))
    .run(0.21, (t, out) => main[2].at(t, out))
    .run(0.24, (t, out) => toHeat.getPointAt(t, out))
    .run(0.42, (t, out) => front(0)(t, out))
    .run(0.56, (t, out) => behind(0)(t, out))
    .run(0.76, (t, out) => toTimer.getPointAt(t, out))
    .run(0.86, (t, out) => toMagnet.getPointAt(t, out))
    .run(0.94, (t, out) => winding.getPointAt(t * 0.45, out))
    // The current is gone. The drop climbs on the iron plate and shoots up with it.
    .run(LEAP, (t, out) => winding.getPointAt(0.45, out).lerp(spot.set(ROD, HOLD + 0.8, NEAR - 0.9), t))
    .run(1, (t, out) => out.set(ROD, HOLD + 0.8 + TRAVEL + jumpAt(t)[0], NEAR - 0.9));

  const rideState = (s: number): Toaster => {
    const u = clamp((s - LEAP) / (1 - LEAP));
    const [y, bread] = u > 0 ? jumpAt(u) : [-TRAVEL * smooth(0.06, 0.14, s), -TRAVEL * smooth(0.06, 0.14, s)];
    const flows = s > 0.19;
    return { ...fresh(), y, bread, held: flows && u === 0, wire: flows ? 1090 - 500 * u : 293, brown: smooth(0.3, 0.95, s) * 0.95, damp: 1 - smooth(0.24, 0.5, s), charge: u > 0 ? 1 : smooth(0.24, LEAP, s), heat: 293 + 180 * smooth(0.2, 0.5, s) };
  };

  const current = (): boolean => (riding === null ? powered(now, { ...want, plug: on, stuck }) : now.held);
  const arrange = (): void => {
    const y = REST + now.y;
    kit.put(sled, 0, y);
    kit.put(plate, 0, y);
    kit.put(lever, 0, y);
    const away = now.swap > 0 ? 30 * Math.sin(Math.PI * smooth(0, 1, now.swap)) ** 1.4 : 0;
    for (const { slice, x } of breads) kit.put(slice, x, REST + now.bread + away, 0);
    coil.stretch(ANCHOR - y - 0.75);
    coilMesh.position.y = ANCHOR;
    // Both strips are bent down by the orange tongue.
    const tongue = y + 1.2;
    strips.forEach(({ strip: s, y: rest }, i) => {
      const end = i ? Math.min(rest, tongue - 0.31) : Math.min(rest, tongue - 0.05);
      kit.put(s, POST, rest, SPOT, Math.atan((rest - end) / STRIP));
    });
    kit.put(knob, CARD, KNOB, 0, mix(-2.2, 2.2, want.knob));
    kit.put(plug, OUTLET, 5.9, WALL - 1);
    const level = riding === null ? (1 - Math.exp(Math.log(1 - FULL) * now.charge)) / FULL : now.charge;
    store.scale.y = Math.max(0.001, level * (CAN_HIGH - CAN_LOW - 0.1));
    store.position.y = CAN_LOW + 0.05 + store.scale.y / 2;
    kit.setPhases(phases);

    const hot = glowing(now.wire);
    // What is black swallows the light.
    const char = clamp((now.brown - 1) / 2);
    for (const w of [wireFront, wireBack]) w.emissiveIntensity = 1.15 * hot;
    halos.forEach((h) => h.set(0.2 * hot * (1 - phases.apart) * (riding === null ? 1 : 0.5) * (1 - 0.8 * char)));
    bright.emissive.set('#FF5A10');
    bright.emissiveIntensity = 0.14 * hot;
    const live = current();
    copper.emissiveIntensity = live ? 0.35 : 0;
    toned(now.brown * 0.85, PALE, crumb.color);
    toned(now.brown * 1.12, PALER, middle.color);
    crust.color.lerpColors(RIND, COAL, char * 0.9);
    for (const m of [crumb, middle]) m.emissive.set('#FF6A20'), (m.emissiveIntensity = 0.16 * hot * clamp(-now.bread / TRAVEL) * (1 - char));
    for (const lane of lanes) beads(lane, live && phases.apart < 0.02);
    puff(mist, riding === null ? steam(now) * clamp(-now.bread / 3) * (1 - phases.apart) : 0, 10, 4.2, 0.24);
    puff(soot, riding === null ? smoke(now) * (1 - phases.apart) : 0, 15, 6.4, 0.3);
  };

  const step = (dt: number): boolean => {
    if (riding !== null) {
      flow += dt * 9;
      drift += dt;
      arrange();
      return now.held;
    }
    const w = { ...want, plug: on, stuck };
    if (clean && now.swap === 0) {
      // First the slices have to come up.
      if (now.y < -0.01) w.lever = 1;
      else if (now.bread <= now.y + 0.01) [clean, now.swap] = [false, 1];
    }
    if (calm(now, w) && !clean) return false;
    now = advance(now, w, dt);
    flow += dt * 9;
    drift += dt;
    arrange();
    return true;
  };

  arrange();

  return {
    root,
    home: { direction: [-2.6, 3.4, -8], target: [-4.5 * SCALE, 11 * SCALE, 0], size: [56 * SCALE, 27 * SCALE], apartZoom: 0.72, apartShift: [16 * SCALE, 5 * SCALE, 0] },
    footprint: [33 * SCALE, 18 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      on = next;
      arrange();
    },
    input(control, value) {
      if (control === 'hebel') want.lever = value;
      if (control === 'regler') want.knob = clamp(value);
      if (control === 'neu' && value) clean = true;
      arrange();
    },
    value: (control) => (control === 'regler' ? want.knob : control === 'hebel' ? want.lever : 0),
    step,
    setExperiment(next) {
      stuck = next;
    },
    sound: () => ({ tones: [], hiss: 0, knock: { count: now.knocks, hz: 1500, power: riding === null ? 0.5 * now.knock : 0 } }),
    pathAt: (t, v) => track.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        now = fresh();
      } else {
        riding = t;
        now = rideState(t);
      }
      arrange();
    },
  };
}

const [GOLD, DARK, COAL] = [new Color('#BC7A31'), new Color('#5A3017'), new Color('#120E0D')];

/** A coil spring that hangs down from its origin and can take any length. */
class Coil {
  readonly geometry = new BufferGeometry();
  private readonly at: BufferAttribute;
  private readonly out: BufferAttribute;
  private readonly steps: number;
  private long = NaN;
  constructor(private readonly turns: number, private readonly r: number, private readonly wire: number, private readonly round = 7) {
    this.steps = turns * 16;
    const n = (this.steps + 1) * round;
    this.at = new BufferAttribute(new Float32Array(n * 3), 3);
    this.out = new BufferAttribute(new Float32Array(n * 3), 3);
    const index: number[] = [];
    for (let i = 0; i < this.steps; i++) {
      for (let j = 0; j < round; j++) {
        const [a, b] = [i * round + j, i * round + ((j + 1) % round)];
        index.push(a, a + round, b, b, a + round, b + round);
      }
    }
    this.geometry.setAttribute('position', this.at);
    this.geometry.setAttribute('normal', this.out);
    this.geometry.setIndex(index);
  }
  stretch(long: number): void {
    if (Math.abs(long - this.long) < 1e-4) return;
    this.long = long;
    for (let i = 0; i <= this.steps; i++) {
      const t = i / this.steps;
      const a = t * this.turns * Math.PI * 2;
      // The ends run into the middle, where they hang on their hooks.
      const r = this.r * smooth(0, 0.05, Math.min(t, 1 - t));
      for (let j = 0; j < this.round; j++) {
        const b = (j / this.round) * Math.PI * 2;
        const [side, up] = [Math.cos(b), Math.sin(b)];
        const k = i * this.round + j;
        this.at.setXYZ(k, (r + this.wire * side) * Math.cos(a), -t * long + this.wire * up, (r + this.wire * side) * Math.sin(a));
        this.out.setXYZ(k, side * Math.cos(a), up, side * Math.sin(a));
      }
    }
    this.at.needsUpdate = this.out.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}
