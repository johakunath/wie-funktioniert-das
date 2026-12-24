import { DodecahedronGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, MeshPhysicalMaterial, PlaneGeometry, Vector3, type BufferGeometry, type Group, type Mesh } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hose, Track, inset, line, shape, still, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks, glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { AXLES, CRANK, CYLINDER, ECCENTRIC_ROD, FULL, GEAR, LAP, PISTON_ROD, PORT, QUARTER, ROD, SMALL_CRANK, WHEEL, crosshead, gear, meet, parked, pin, port, room, step as advance, type Engine } from './motion';

const SCALE = 0.92; // one metre in the hall
const UP = 0.27; // rail top above the floor
const BOIL = 2; // height of the boiler axis
const R = 0.66; // its radius
const SHEET = 0.035;
const [BACK, NECK, PLATE, FRONT] = [-1.75, -0.5, 2.15, 3.1]; // back of the firebox, begin of the barrel, smokebox, its door
const LEVEL = 0.28; // water above the boiler axis
const CX = CYLINDER.x;
const Z = { track: 0.72, frame: 0.52, couple: 0.83, rod: 0.91, gear: 1.045 } as const;
const PORT_AT = 0.27; // inner edge of the ports, from the middle of the chest
const VY = GEAR.valve.y;
const DOME = 0.75;
const chance = (i: number): number => (Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1 * 0.5 + 0.5;

/** From the side: corners are [across, up]. The slab reaches from x0 to x1. */
const slab = (corners: Corner[], x0: number, x1: number, segments = 14, ...holes: Corner[][]): BufferGeometry =>
  new ExtrudeGeometry(shape(corners, ...holes), { depth: x1 - x0, bevelEnabled: false, curveSegments: segments }).rotateY(-Math.PI / 2).translate(x1, 0, 0);
/** Points of an arc, angles from the horizontal. */
const arc = (r: number, from: number, to: number, n = 16, cx = 0, cy = 0): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => [cx + r * Math.cos(mix(from, to, i / n)), cy + r * Math.sin(mix(from, to, i / n))]);

/** Small engine with three coupled axles, metres. It drives to the left (+x). */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = UP * SCALE;
  const green = palette.shell('#2F6B4F', 0.32, 0.05, { side: 2, clearcoat: 0.7 });
  const soot = palette.shell('#33393B', 0.6, 0.25, { side: 2 });
  const brassShell = palette.shell('#CFA24A', 0.28, 0.75, { side: 2 });
  const brass = palette.solid('#CFA24A', 0.28, 0.75, { side: 2 });
  const lining = palette.solid('#7F8B8E', 0.7, 0.2, { side: 2 });
  const spoke = palette.solid('#3E7D5D', 0.45, 0, { clearcoat: 0.4 });
  const bright = palette.solid('#D3D8DA', 0.24, 0.85);
  const gearSteel = palette.solid('#E0B34C', 0.3, 0.6);
  const frameBlack = palette.solid('#2B3133', 0.55, 0.2);
  const iron = palette.shell('#4A5357', 0.55, 0.3, { side: 2 });
  const ironCut = palette.solid('#9AA2A5', 0.75, 0.1, { side: 2 });
  const copper = palette.solid('#C67A4A', 0.42, 0.55, { side: 2 });
  const tubeSteel = palette.solid('#A9B1B4', 0.45, 0.5, { side: 2 });
  const wood = palette.solid('#8A6A4A', 0.85);
  const railSteel = palette.solid('#8E979A', 0.35, 0.7);
  const coal = palette.solid('#24282A', 0.45, 0.1, { flatShading: true });
  const embers = palette.solid('#FF7A24', 0.8, 0, { emissive: '#FF4A00', emissiveIntensity: 1.1, flatShading: true });
  const white = palette.solid('#F4F3EE', 0.4);
  const pipe = palette.early(palette.shell('#B9774A', 0.38, 0.5, { side: 2 }));
  const oldPipe = palette.early(palette.shell('#6E777B', 0.5, 0.3, { side: 2 }));
  const water = palette.solid('#4FA3C7', 0.15, 0, { transparent: true, opacity: 0.5, side: 2, depthWrite: false, clearcoat: 1 });
  const clear = (color: string): MeshPhysicalMaterial => palette.solid(color, 0.6, 0, { transparent: true, opacity: 0, side: 2, depthWrite: false, emissive: color, emissiveIntensity: 0.25 });
  const FRESH = '#F6A93B';
  const USED = '#A9C2CE';

  /** Section in the plane z: red edge, filling inside. */
  const section = (corners: Corner[], parent: Group, z: number, fill: MeshPhysicalMaterial = ironCut, rim = 0.014): void => {
    kit.face(shape(corners), cut, parent, z);
    kit.face(shape(inset(corners, rim)), fill, parent, z - 0.002);
  };
  const box = (x0: number, x1: number, y0: number, y1: number): Corner[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  /** Flat bar with an eye at both ends, from the origin along +x. */
  const link = (length: number, eye: number, waist: number, deep: number, material: MeshPhysicalMaterial, parent: Group, z: number, bolts = steelDark): void => {
    kit.plate(shape([[0, -waist], [length, -waist], [length, waist], [0, waist]]), deep, material, parent, z, Math.min(0.008, deep / 4));
    for (const x of [0, length]) {
      kit.bar('z', eye, deep * 1.15, material, parent, [x, 0, z], 20);
      kit.bar('z', eye * 0.55, deep * 1.6, bolts, parent, [x, 0, z], 12);
    }
  };
  const between = (group: Group, a: P2, b: P2, z = 0): void => kit.put(group, a[0], a[1], z, Math.atan2(b[1] - a[1], b[0] - a[0]));

  // Where things float to when it is pulled apart.
  const HIGH: P3 = [0, 1.75, 0.5];
  const NEAR: P3 = [0, 3.5, -0.9];

  // --- track -------------------------------------------------------------------------------------------------------------
  const track = kit.piece('gleis');
  for (const s of [-1, 1]) {
    kit.box([7.6, 0.03, 0.16], railSteel, track, [0.1, -0.125, s * Z.track], 0.004);
    kit.box([7.6, 0.1, 0.03], railSteel, track, [0.1, -0.075, s * Z.track], 0);
    kit.box([7.6, 0.045, 0.075], bright, track, [0.1, -0.0225, s * Z.track], 0.012);
  }

  // --- frame ----------------------------------------------------------------------------------------------------------------
  const frame = kit.piece('rahmen', [0, 0.75, 0]);
  const side: Corner[] = [[-3, 0.72], ...AXLES.flatMap((x): Corner[] => [[x - 0.2, 0.72], [x - 0.13, 0.4], [x + 0.13, 0.4], [x + 0.2, 0.72]]), [3.3, 0.72], [3.3, 1.2, 0.05], [-3, 1.2]];
  for (const s of [-1, 1]) {
    kit.plate(shape(side), 0.035, frameBlack, frame, s * Z.frame, 0.006);
    for (const x of AXLES) kit.box([0.24, 0.26, 0.1], steelDark, frame, [x, WHEEL, s * (Z.frame + 0.03)], 0.02);
    for (const [x, d] of [[3.36, 1], [-3.06, -1]]) {
      kit.bar('x', 0.06, 0.3, steelDark, frame, [x + d * 0.15, 0.98, s * 0.85], 20);
      kit.bar('x', 0.19, 0.045, steelDark, frame, [x + d * 0.32, 0.98, s * 0.85], 32);
    }
  }
  for (const x of [3.33, -3.03]) kit.box([0.06, 0.42, 2.44], frameBlack, frame, [x, 0.98, 0], 0.015);
  for (const x of [-2.4, 1.9, 2.95]) kit.box([0.04, 0.4, 1.04], frameBlack, frame, [x, 0.98, 0], 0);
  kit.box([0.85, 0.28, 0.9], frameBlack, frame, [CX, 1.26, 0], 0.02);
  for (const s of [-1, 1]) {
    // Bracket that carries the link, and the shaft of the reverser.
    kit.bar('z', 0.035, 0.46, steelDark, frame, [GEAR.link.x, GEAR.link.y, s * (Z.frame + 0.23)], 18);
    kit.box([0.12, 0.16, 0.05], steelDark, frame, [GEAR.link.x, GEAR.link.y, s * (Z.gear - 0.11)], 0.02);
    // Slide bars for the crosshead.
    kit.box([1.02, 0.045, 0.1], bright, frame, [1.74, WHEEL + 0.13, s * Z.rod], 0.008);
    kit.box([0.05, 0.5, 0.44], frameBlack, frame, [1.24, WHEEL + 0.32, s * (Z.frame + 0.2)], 0);
  }
  const SHAFT: P2 = [0.62, 1.3];
  kit.bar('z', 0.035, 2 * Z.gear, steelDark, frame, [SHAFT[0], SHAFT[1], 0], 18);
  const boards = [-1, 1].map((s) => {
    const board = kit.piece('rahmen', s < 0 ? [0, 0.75, -1.2] : [0, 0.75, 0.6]);
    kit.box([5.02, 0.03, 0.56], frameBlack, board, [0.76, 1.6, s * 0.95], 0.006);
    kit.box([5.02, 0.08, 0.02], green, board, [0.76, 1.565, s * 1.23], 0.004);
    return board;
  });
  kit.lid(boards[0], [0, 0, -0.5]);
  for (const s of [-1, 1]) {
    const lamp = kit.piece('laterne', [0.7, 0.75, 0]);
    kit.bar('x', 0.1, 0.16, black, lamp, [3.24, 1.36, s * 0.86], 24);
    kit.bar('x', 0.085, 0.012, white, lamp, [3.326, 1.36, s * 0.86], 24);
    kit.box([0.1, 0.12, 0.1], black, lamp, [3.24, 1.24, s * 0.86], 0.01);
  }

  // --- wheels: near crank along +x, the far one a quarter turn ahead --------------------------------------------------------------------
  const wheels = AXLES.map((_, axle) => {
    const set = kit.piece('raeder');
    kit.bar('z', 0.065, 2 * Z.track, steelDark, set, [0, 0, 0], 20);
    for (const s of [-1, 1]) {
      const z = s * Z.track;
      kit.turned('z', [[-0.06, 0.42], [-0.06, WHEEL], [0.045, WHEEL], [0.045, 0.53], [0.075, 0.53], [0.075, 0.42], [-0.06, 0.42]].map(([a, r]): P2 => [-a * s, r]), bright, set, [0, 0, z], 56);
      const turn = s < 0 ? 0 : QUARTER;
      for (let k = 0; k < 11; k++) {
        const a = turn + (k / 11) * Math.PI * 2;
        kit.box([0.34, 0.05, 0.045], spoke, set, [0.265 * Math.cos(a), 0.265 * Math.sin(a), z], 0, [0, 0, a]);
      }
      kit.bar('z', 0.11, 0.17, spoke, set, [0, 0, z], 28);
      const boss = kit.plate(shape([[-0.1, -0.11, 0.08], [CRANK + 0.09, -0.085, 0.08], [CRANK + 0.09, 0.085, 0.08], [-0.1, 0.11, 0.08]]), 0.08, spoke, set, 0, 0.01);
      boss.position.z = z + s * 0.045;
      boss.rotation.z = turn;
      const weight = kit.plate(shape([...arc(0.42, Math.PI - 0.75, Math.PI + 0.75, 14), [-0.24, 0, 0.1]]), 0.075, spoke, set, 0, 0.008);
      weight.position.z = z + s * 0.025;
      weight.rotation.z = turn;
      const [px, py] = [CRANK * Math.cos(turn), CRANK * Math.sin(turn)];
      const out = axle === 1 ? Z.gear - 0.05 : Z.couple + 0.05;
      kit.bar('z', 0.042, out - Z.track, bright, set, [px, py, (s * (out + Z.track)) / 2], 20);
      kit.bar('z', 0.055, 0.02, steelDark, set, [px, py, s * out], 20);
    }
    return set;
  });

  // --- rods and valve gear, both sides ------------------------------------------------------------------------------------------------------
  const works = [-1, 1].map((s) => {
    // The far side is hardly seen: one colour for each part there.
    const bolt = s < 0 ? steelDark : gearSteel;
    const plain = s < 0 ? steelDark : bright;
    const off = (z: number, y = 0): P3 => [0, y, s < 0 ? -z : z * 0.6];
    const couple = kit.piece('kuppelstange', off(0.55));
    kit.plate(shape([[-1.25, -0.035], [1.25, -0.035], [1.25, 0.035], [-1.25, 0.035]]), 0.045, bright, couple, 0, 0.01);
    for (const x of AXLES) kit.bar('z', 0.085, 0.06, bright, couple, [x, 0, 0], 28);
    const main = kit.piece('treibstange', off(1));
    kit.plate(shape([[0, -0.055], [ROD, -0.035], [ROD, 0.035], [0, 0.055]]), 0.055, bright, main, 0, 0.012);
    kit.box([0.2, 0.17, 0.075], bright, main, [0, 0, 0], 0.03);
    kit.bar('z', 0.065, 0.075, bright, main, [ROD, 0, 0], 24);
    const head = kit.piece('kolben', [0.25, 0, s < 0 ? -1.45 : 0.9]);
    kit.box([0.24, 0.14, 0.035], plain, head, [0, 0.02, 0.05], 0.015);
    kit.box([0.24, 0.14, 0.035], plain, head, [0, 0.02, -0.05], 0.015);
    kit.box([0.3, 0.05, 0.14], bright, head, [0, 0.08, 0], 0.012);
    kit.bar('z', 0.032, 0.15, plain, head, [0, 0, 0], 18);
    kit.bar('x', 0.032, PISTON_ROD - 0.1, s < 0 ? chrome : bright, head, [(PISTON_ROD + 0.1) / 2, 0, 0], 20);
    kit.bar('x', CYLINDER.bore - 0.003, CYLINDER.disc, bright, head, [PISTON_ROD, 0, 0], 48);
    for (const x of [-0.03, 0.03]) kit.bar('x', CYLINDER.bore, 0.016, plain, head, [PISTON_ROD + x, 0, 0], 48);
    const outer = s * (Z.gear - Z.rod);
    kit.box([0.05, GEAR.arm - 0.02, 0.03], plain, head, [0.03, -GEAR.arm / 2, outer * 0.62], 0.01);
    kit.bar('z', 0.03, 0.1, plain, head, [0.03, -GEAR.arm, outer * 0.8], 16);

    const far = (y: number, z: number): P3 => [0, y, s < 0 ? -z : z * 0.6];
    const small = kit.piece('steuerung', far(0, 1.5));
    const e: P2 = [GEAR.eccentric * Math.cos(SMALL_CRANK), GEAR.eccentric * Math.sin(SMALL_CRANK)];
    const reach = Math.hypot(e[0] - CRANK, e[1]);
    const arm = kit.plate(shape([[0, -0.03], [reach, -0.03], [reach, 0.03], [0, 0.03]]), 0.03, gearSteel, small, 0, 0.006);
    arm.position.set(CRANK, 0, 0);
    arm.rotation.z = Math.atan2(e[1], e[0] - CRANK);
    for (const [x, y] of [[CRANK, 0], e]) kit.bar('z', 0.045, 0.045, gearSteel, small, [x, y, 0], 20);
    kit.bar('z', 0.022, 0.07, bolt, small, [e[0], e[1], s * 0.045], 14);
    const push = kit.piece('steuerung', far(0, 1.7));
    link(ECCENTRIC_ROD, 0.045, 0.022, 0.028, gearSteel, push, 0, bolt);
    const swing = kit.piece('schwinge', far(0.1, 1.55));
    const curve = (u: number, x: number): Corner => [GEAR.radius - Math.sqrt(GEAR.radius ** 2 - u * u) + x, u];
    const us = Array.from({ length: 9 }, (_, i) => mix(-0.255, 0.255, i / 8));
    const slot = Array.from({ length: 9 }, (_, i) => mix(-0.225, 0.225, i / 8));
    kit.plate(shape([...us.map((u) => curve(u, 0.055)), ...[...us].reverse().map((u) => curve(u, -0.055))], [...slot.map((u) => curve(u, 0.024)), ...[...slot].reverse().map((u) => curve(u, -0.024))]), 0.04, gearSteel, swing, 0, 0.006);
    kit.plate(shape([[-0.03, -GEAR.link.tail - 0.035, 0.025], [0.03, -GEAR.link.tail - 0.035, 0.025], [0.06, -0.24], [-0.02, -0.24]]), 0.03, gearSteel, swing, 0, 0.005);
    kit.bar('z', 0.02, 0.09, bolt, swing, [0, -GEAR.link.tail, 0], 14);
    const stone = kit.piece('schwinge', far(0.1, 1.55));
    kit.box([0.042, 0.075, 0.07], bright, stone, [0, 0, 0], 0);
    kit.bar('z', 0.018, 0.12, plain, stone, [0, 0, 0], 14);
    const radius = kit.piece('steuerung', far(0.1, 1.85));
    link(GEAR.radius, 0.036, 0.018, 0.024, gearSteel, radius, 0, bolt);
    const lever = kit.piece('steuerung', far(0, 1.95));
    kit.plate(shape([[-0.022, -GEAR.below], [0.022, -GEAR.below], [0.034, GEAR.above], [-0.034, GEAR.above]]), 0.024, gearSteel, lever, 0, 0.005);
    for (const y of [-GEAR.below, 0, GEAR.above]) {
      kit.bar('z', 0.036, 0.03, gearSteel, lever, [0, y, 0], 18);
      kit.bar('z', 0.018, 0.07, bolt, lever, [0, y, 0], 12);
    }
    const union = kit.piece('steuerung', far(0, 1.95));
    link(GEAR.union, 0.034, 0.016, 0.024, gearSteel, union, 0, bolt);
    const valve = kit.piece('schieber', [0.25, 0.3, s < 0 ? -1.5 : 0.95]);
    const stemEnd = GEAR.valve.x - CX;
    kit.bar('x', 0.02, 0.33 - stemEnd, s < 0 ? chrome : steelDark, valve, [(stemEnd + 0.33) / 2, 0, 0], 16);
    for (const k of [-1, 1]) {
      kit.bar('x', 0.097, PORT + LAP, steelDark, valve, [k * (PORT_AT + (PORT - LAP) / 2), 0, 0], 36);
      for (const d of [-0.02, 0.02]) kit.bar('x', 0.099, 0.008, s < 0 ? bright : steelDark, valve, [k * (PORT_AT + (PORT - LAP) / 2) + d, 0, 0], 36);
    }
    const crank = kit.piece('steuerung', far(0.3, 1.2));
    link(0.26, 0.036, 0.022, 0.03, gearSteel, crank, 0, bolt);
    const hanger = kit.piece('steuerung', far(0.3, 1.3));
    link(0.26, 0.032, 0.014, 0.02, gearSteel, hanger, 0, bolt);
    return { s, couple, main, head, small, push, swing, stone, radius, lever, union, valve, crank, hanger };
  });
  // Reverser: a rod from the cab to the shaft.
  const upright = kit.piece('steuerung', [0, 0.3, -1.2]);
  link(0.2, 0.036, 0.022, 0.03, gearSteel, upright, 0);
  const LEVER = { x: -2.05, y: 1.55, long: 0.44 };
  const REACH = 2.62;
  const reachRod = kit.piece('steuerung', [0, 0.3, -1.4]);
  link(REACH, 0.03, 0.018, 0.022, gearSteel, reachRod, 0);
  const hand = kit.piece('fuehrerstand', [-1, 1.5, -1.2]);
  kit.box([0.04, LEVER.long + 0.6, 0.03], steelDark, hand, [0, 0.3 - LEVER.long / 2, 0], 0.01);
  kit.bar('y', 0.03, 0.14, black, hand, [0, 0.64, 0], 16);

  // --- cylinders and valve chests ----------------------------------------------------------------------------------------------------------------
  const bore: P2[] = [[-0.42, 0.034], [-0.42, 0.225], [0.42, 0.225], [0.42, 0], [0.34, 0], [0.34, CYLINDER.bore], [-0.34, CYLINDER.bore], [-0.34, 0.034]];
  const chest: P2[] = [[-0.5, 0.022], [-0.5, 0.14], [0.5, 0.14], [0.5, 0], [0.46, 0], [0.46, 0.1], [-0.46, 0.1], [-0.46, 0.022]];
  const half = (r: number, name: string, parent: Group): { mesh: Mesh; material: MeshPhysicalMaterial } => {
    const material = clear(name);
    const mesh = kit.add(slab([[0, -r], ...arc(r, -Math.PI / 2, Math.PI / 2, 14).map(([x, y]): Corner => [x, y]), [0, r]], 0, 1), material, parent);
    mesh.userData.moves = true;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    mesh.raycast = () => {};
    return { mesh, material };
  };
  const steam: { front: 1 | -1; mesh: Mesh; material: MeshPhysicalMaterial; channel: MeshPhysicalMaterial }[] = [];
  let chestSteam: { fresh: ReturnType<typeof half>; ends: ReturnType<typeof half>[] } | null = null;
  for (const s of [-1, 1]) {
    const apart: P3 = s < 0 ? [0.25, 0.1, -0.75] : [0.25, 0.1, 0.4];
    const nearly: P3 = s < 0 ? [0.25, 0.1, -2.1] : [0.25, 0.1, 0.9];
    const [body, cover] = [kit.piece('zylinder', apart), kit.piece('zylinder', nearly)];
    const [box1, box2] = [kit.piece('schieberkasten', apart), kit.piece('schieberkasten', nearly)];
    for (const [g, y, z] of [[body, WHEEL, Z.rod], [cover, WHEEL, Z.rod], [box1, VY, Z.gear], [box2, VY, Z.gear]] as const) kit.put(g, CX, y, s * z);
    kit.halves(bore, iron, body, cover, s < 0 ? cut : null, 40);
    kit.halves(chest, iron, box1, box2, s < 0 ? cut : null, 36);
    // Between the two bores: the block with the ways for the steam.
    const web = 0.978 - Z.rod;
    kit.box([0.84, 0.16, 0.2], iron, body, [0, 0.265, s < 0 ? 0.1 - web : -0.1 + web], 0);
    kit.box([0.84, 0.16, 0.1], iron, cover, [0, 0.265, s * (web + 0.05)], 0);
    for (const x of [-0.42, 0.42]) for (let k = 0; k < 8; k++) kit.bar('x', 0.013, 0.03, steelDark, body, [x + Math.sign(x) * 0.01, 0.2 * Math.sin((k + 0.5) * 0.785), 0.2 * Math.cos((k + 0.5) * 0.785)], 6);
    if (s < 0) {
      section(box(-0.42, 0.42, 0.19, 0.335), body, -web - 0.001);
      for (const front of [1, -1] as const) {
        // From the port in the chest slanting down to the end of the cylinder.
        const way: Corner[] = [[front * PORT_AT, VY - WHEEL - 0.095], [front * (PORT_AT + PORT), VY - WHEEL - 0.095], [front * 0.338, 0.15], [front * 0.298, 0.15]];
        kit.face(shape(way), black, body, -web - 0.006);
        const channel = clear(FRESH);
        const seen = kit.face(shape(way), channel, body, -web - 0.008);
        seen.userData.moves = true;
        seen.renderOrder = 3;
        steam.push({ front, ...half(CYLINDER.bore - 0.004, FRESH, body), channel });
      }
      chestSteam = { fresh: half(0.097, FRESH, box1), ends: [half(0.097, USED, box1), half(0.097, USED, box1)] };
      kit.lid(cover, [0, 0, -0.5]);
      kit.lid(box2, [0, 0, -0.5]);
    }
  }

  // --- boiler ------------------------------------------------------------------------------------------------------------------------------------------
  const [shellFar, shellNear] = [kit.piece('kessel', HIGH), kit.piece('kessel', NEAR)];
  for (const g of [shellFar, shellNear]) kit.put(g, 0, BOIL, 0);
  const ring = (x0: number, x1: number, r0: number, r1: number): P2[] => [[x0, r0], [x0, r1], [x1, r1], [x1, r0]];
  kit.halves(ring(NECK, PLATE, R - SHEET, R), green, shellFar, shellNear, cut, 48);
  // Around the firebox the shell goes straight down between the frame plates.
  const skirt = (r: number): Corner[] => [...arc(r, Math.PI / 2, 0, 18).map(([x, y]): Corner => [x, y]), [r, -0.36, 0.1], [r - 0.2, -0.6, 0.1], [r - 0.2, -1.03]];
  const wall: Corner[] = [...skirt(R), ...skirt(R - SHEET).reverse()];
  const flip = (corners: Corner[]): Corner[] => corners.map(([x, y, r]): Corner => (r ? [-x, y, r] : [-x, y]));
  kit.add(slab(wall, BACK, NECK), green, shellFar);
  kit.add(slab(flip(wall), BACK, NECK), green, shellNear);
  const endPlate: Corner[] = [...skirt(R - 0.002), [0, -1.03]];
  const throat: Corner[] = [[0, -0.55], [0.5, -0.4], [R - 0.21, -0.6], [R - 0.21, -1.03], [0, -1.03]];
  const door: Corner[] = [[-0.16, -0.62, 0.06], [0.16, -0.62, 0.06], [0.16, -0.34, 0.06], [-0.16, -0.34, 0.06]];
  for (const [g, f] of [[shellFar, (c: Corner[]) => c], [shellNear, flip]] as const) {
    kit.add(slab(f(endPlate), BACK, BACK + SHEET), green, g);
    kit.add(slab(f(throat), NECK - SHEET, NECK), green, g);
  }
  for (const c of [box(BACK, NECK, R - SHEET, R), box(BACK, BACK + SHEET, -0.34, R - SHEET), box(BACK, BACK + SHEET, -1.03, -0.62), box(NECK - SHEET, NECK, -1.03, -R + SHEET)]) kit.face(shape(c), cut, shellFar, -0.001);
  kit.turned('x', [[NECK, R - SHEET - 0.002], [PLATE, R - SHEET - 0.002]], lining, shellFar, [0, 0, 0], 40, -Math.PI / 2, Math.PI);
  for (const x of [-1.7, -0.52, 0.35, 1.25, 2.08]) {
    if (x > NECK - 0.1) kit.halves(ring(x, x + 0.05, R, R + 0.012), brassShell, shellFar, shellNear, null, 48);
    else {
      kit.add(slab([...skirt(R + 0.012), ...skirt(R).reverse()], x, x + 0.05), brassShell, shellFar);
      kit.add(slab(flip([...skirt(R + 0.012), ...skirt(R).reverse()]), x, x + 0.05), brassShell, shellNear);
    }
  }
  kit.lid(shellNear, [0, 0.2, -0.9]);

  // Firebox: a box of copper inside, with water all around.
  const firebox = kit.piece('feuerbuechse', [0, 0.95, -0.35]);
  kit.put(firebox, 0, BOIL, 0);
  const [F0, F1, TOP] = [-1.63, -0.62, 0.1];
  const inner = (o: number): Corner[] => [[0, TOP - o], [0.36 - o, TOP - 0.03 - o, 0.1], [0.4 - o, -0.4, 0.1], [0.34 - o, -1.03]];
  kit.add(slab([...inner(0), ...inner(0.025).reverse()], F0, F1), copper, firebox);
  for (const x of [F0, F1 - 0.025]) kit.add(slab([...inner(0.001), [0, -1.03]], x, x + 0.025), copper, firebox);
  for (const c of [box(F0, F1, TOP - 0.025, TOP), box(F0, F0 + 0.025, -0.34, TOP - 0.02), box(F0, F0 + 0.025, -1.03, -0.62), box(F1 - 0.025, F1, -1.03, TOP - 0.02)]) kit.face(shape(c), cut, firebox, -0.001);
  // The hole for the coal goes through both walls.
  for (const y of [-0.34, -0.62]) kit.box([F0 - BACK + 0.03, 0.02, 0.16], copper, firebox, [(BACK + F0) / 2 + 0.01, y, 0.08], 0);
  for (let k = 0; k < 9; k++) kit.box([0.05, 0.05, 0.33], steelDark, firebox, [F0 + 0.1 + k * 0.1, -1, 0.17], 0);
  const fire = kit.piece('feuer', [0, 0.95, -0.35]);
  kit.put(fire, 0, BOIL, 0);
  for (let i = 0; i < 46; i++) {
    const at: P3 = [mix(F0 + 0.08, F1 - 0.09, chance(i)), -0.93 + 0.1 * chance(i + 90), mix(0.015, 0.29, chance(i + 40))];
    const size = 0.07 + 0.05 * chance(i + 7);
    kit.add(new DodecahedronGeometry(size * 0.6, 0), chance(i + 3) > 0.45 ? embers : coal, fire, at, [i, i * 2.1, i * 0.7]);
  }

  // Tubes through the water. The row in the middle is cut open.
  const tubes = kit.piece('heizrohre', [0, 1.45, -0.75]);
  kit.put(tubes, 0, BOIL, 0);
  const draught = { value: 0 };
  const heat = { value: 1 };
  const gas = palette.liquid('#8E8279', '#F08A3A', heat, draught, 0.4);
  const rows = [-0.5, -0.39, -0.28, -0.17, -0.06, 0.04];
  for (const y of rows) {
    kit.halves(ring(F1, PLATE + 0.02, 0.029, 0.036), tubeSteel, tubes, null, tubeSteel, 14);
    // `halves` builds around the axis: move what it just made to its row.
    for (const child of tubes.children.slice(-3)) child.position.y += y;
    const strip = still(new PlaneGeometry(PLATE - F1, 0.056, 60, 1));
    const p = strip.getAttribute('position');
    for (let i = 0; i < p.count; i++) strip.getAttribute('along').setX(i, -p.getX(i) * 0.33 + y * 3.1);
    const mesh = kit.add(strip.rotateY(Math.PI), gas, tubes, [(PLATE + F1) / 2, y, -0.002]);
    mesh.userData.moves = true;
    mesh.castShadow = false;
    for (let k = 1; k <= 4; k++) {
      const z = k * 0.105 + (rows.indexOf(y) % 2) * 0.03 - 0.02;
      if (Math.hypot(y, z) < 0.55 && z < 0.36) kit.bar('x', 0.034, PLATE - F1, tubeSteel, tubes, [(PLATE + F1) / 2, y, z], 14);
    }
  }
  const pool = kit.piece('wasser', HIGH);
  kit.put(pool, 0, BOIL, 0);
  const wet: Corner[] = [[BACK + SHEET, LEVEL], [PLATE - 0.03, LEVEL], [PLATE - 0.03, -R + SHEET], [NECK - SHEET, -R + SHEET], [NECK - SHEET, -1.02], [F1, -1.02], [F1, TOP], [F0, TOP], [F0, -1.02], [BACK + SHEET, -1.02]];
  const seenWater = kit.face(shape(wet), water, pool, 0.0015);
  const top = kit.add(new PlaneGeometry(PLATE - BACK - 0.07, 0.56).rotateX(-Math.PI / 2), water, pool, [(PLATE + BACK) / 2, LEVEL, 0.28]);
  for (const mesh of [seenWater, top]) {
    mesh.userData.moves = true;
    mesh.castShadow = false;
    mesh.renderOrder = 2;
  }

  // --- smokebox, chimney, blast pipe ---------------------------------------------------------------------------------------------------------------------------
  const [smokeFar, smokeNear] = [kit.piece('rauchkammer', HIGH), kit.piece('rauchkammer', NEAR)];
  for (const g of [smokeFar, smokeNear]) kit.put(g, 0, BOIL, 0);
  kit.halves([[PLATE, R - SHEET], [PLATE, R + 0.004], [FRONT, R + 0.004], [FRONT + 0.03, 0.56], [FRONT + 0.09, 0.4], [FRONT + 0.11, 0], [FRONT + 0.08, 0], [FRONT, 0.54], [FRONT - 0.03, R - SHEET]], soot, smokeFar, smokeNear, cut, 48);
  kit.turned('x', [[PLATE - 0.015, 0], [PLATE - 0.015, R - SHEET]], lining, smokeFar, [0, 0, 0], 40, -Math.PI / 2, Math.PI);
  kit.face(shape(box(PLATE - 0.03, PLATE, 0.09, R - SHEET)), cut, smokeFar, -0.001);
  kit.face(shape(box(PLATE - 0.03, PLATE, -R + SHEET, -0.55)), cut, smokeFar, -0.001);
  kit.bar('x', 0.03, 0.08, brassShell, smokeNear, [FRONT + 0.13, 0, 0], 16);
  kit.box([0.02, 0.05, 0.4], brassShell, smokeNear, [FRONT + 0.15, 0, 0], 0.01, [0.6, 0, 0]);
  kit.lid(smokeNear, [0, 0.2, -0.9]);
  const [stackFar, stackNear] = [kit.piece('schornstein', [0, 2.1, 0.5]), kit.piece('schornstein', [0, 3.85, -0.9])];
  for (const g of [stackFar, stackNear]) kit.put(g, CX, 0, 0);
  kit.halves([[2.61, 0.17], [2.61, 0.3], [2.7, 0.21], [3.42, 0.235], [3.44, 0.275], [3.52, 0.275], [3.54, 0.22], [2.72, 0.17]], soot, stackFar, stackNear, cut, 36, 'y');
  kit.lid(stackNear, [0, 0.2, -0.9]);
  const blast = kit.piece('blasrohr', [0, 1.45, -0.6]);
  kit.put(blast, CX, 0, 0);
  kit.ball(0.125, steelDark, blast, [0, 1.33, 0.02]);
  kit.halves([[1.36, 0.11], [1.36, 0.14], [1.7, 0.12], [1.84, 0.085], [1.84, 0.06], [1.7, 0.09]], steelDark, blast, null, cut, 28, 'y');
  kit.halves([[2.28, 0.2], [2.28, 0.215], [2.45, 0.17], [2.62, 0.165], [2.62, 0.15], [2.45, 0.155]], steelDark, blast, null, cut, 28, 'y');

  // --- dome with the regulator ---------------------------------------------------------------------------------------------------------------------------------------
  const [domeFar, domeNear] = [kit.piece('dom', [0, 2.1, 0.5]), kit.piece('dom', [0, 3.85, -0.9])];
  for (const g of [domeFar, domeNear]) kit.put(g, DOME, 0, 0);
  kit.halves([[2.6, 0.25], [2.62, 0.36], [2.7, 0.29], [3.02, 0.28], [3.16, 0.21], [3.24, 0.09], [3.255, 0], [3.225, 0], [3.21, 0.08], [3.14, 0.185], [3.01, 0.25]], brassShell, domeFar, domeNear, cut, 40, 'y');
  kit.lid(domeNear, [0, 0.2, -0.9]);
  const stand = kit.piece('regler', [0, 2.2, -0.6]);
  kit.put(stand, DOME, 0, 0);
  kit.bar('y', 0.055, 0.42, copper, stand, [0, 2.67, 0.06], 24);
  kit.box([0.17, 0.2, 0.09], copper, stand, [0, 2.98, 0.055], 0.012);
  for (const y of [2.935, 3.005]) kit.box([0.11, 0.03, 0.012], black, stand, [0, y, 0.008], 0);
  const slide = kit.piece('regler', [0, 2.2, -0.85]);
  kit.box([0.14, 0.036, 0.016], gearSteel, slide, [0, -0.01, 0], 0.004);
  kit.box([0.14, 0.036, 0.016], gearSteel, slide, [0, 0.06, 0], 0.004);
  for (const x of [-0.062, 0.062]) kit.box([0.014, 0.1, 0.016], gearSteel, slide, [x, 0.025, 0], 0);
  kit.box([0.012, 0.5, 0.012], gearSteel, slide, [0.074, -0.2, 0], 0);
  const spindle = kit.piece('regler', [0, 2.2, -0.85]);
  kit.bar('x', 0.016, DOME + 0.09 + 1.98, gearSteel, spindle, [(DOME + 0.09 - 1.98) / 2, 0, 0], 14);
  kit.box([0.02, 0.02, 0.1], gearSteel, spindle, [DOME + 0.074, 0, -0.045], 0);
  kit.box([0.03, 0.04, 0.42], gearSteel, spindle, [-1.96, 0, -0.17], 0.01);

  // --- pipes ------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const pipes = kit.piece('dampfrohr', [0, 1.5, -0.3]);
  const olds = kit.piece('blasrohr', [0, 0.95, -0.2]);
  const freshPipes = [-1, 1].map((s) => {
    const hose = new Hose(kit, 'dampfrohr', 0.05, pipe, ['#FFE9B8', FRESH], pipes, 60);
    hose.lay([[DOME, 2.48, 0.06], [DOME + 0.12, 2.4, 0.06], [1.6, 2.4, 0.06], [2.22, 2.4, 0.03 + (s > 0 ? 0.03 : 0)], [2.4, 2.28, s * 0.3], [2.52, 1.85, s * 0.68], [2.62, 1.35, s * 0.97], [CX, VY + 0.12, s * (Z.gear - 0.02)]]);
    hose.press.value = 0.7;
    return hose;
  });
  const usedPipes = [-1, 1].flatMap((s) =>
    [1, -1].map((end) => {
      const hose = new Hose(kit, 'blasrohr', 0.05, oldPipe, ['#F3F7F8', USED], olds, 30);
      hose.lay([[CX + end * 0.42, VY + 0.08, s * (Z.gear - 0.03)], [CX + end * 0.42, VY + 0.26, s * (Z.gear - 0.12)], [CX + end * 0.33, 1.3, s * 0.6], [CX + end * 0.12, 1.33, s * 0.2], [CX, 1.33, s * 0.03]]);
      hose.press.value = 0.7;
      return hose;
    }),
  );

  // --- cab ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const cab = kit.piece('fuehrerhaus', [-1.1, 1.5, 0.5]);
  const cabNear = kit.piece('fuehrerhaus', [-1.1, 3.3, -0.9]);
  const [C0, C1] = [-3, BACK + 0.03];
  kit.box([C1 - C0, 0.04, 2.44], wood, cab, [(C0 + C1) / 2, 1.3, 0], 0.005);
  const window: Corner[] = [[C0 + 0.5, 2.42, 0.06], [C1 - 0.16, 2.42, 0.06], [C1 - 0.16, 2.95, 0.06], [C0 + 0.5, 2.95, 0.06]];
  const flank: Corner[] = [[C0, 1.32], [C1, 1.32], [C1, 3.12], [C0 + 0.35, 3.12], [C0 + 0.35, 2.3, 0.1], [C0, 2.2, 0.05]];
  kit.plate(shape(flank, window), 0.03, green, cab, 1.2, 0);
  kit.plate(shape(flank, window), 0.03, green, cabNear, -1.2, 0);
  const roofLine = (z: number): number => 3.12 + 0.24 * (1 - (z / 1.3) ** 2);
  const roof = (d: 1 | -1): Corner[] => {
    const zs = Array.from({ length: 13 }, (_, i) => (i / 12) * 1.3);
    return [...zs.map((z): Corner => [d * z, roofLine(z)]), ...zs.reverse().map((z): Corner => [d * z, roofLine(z) - 0.035])];
  };
  kit.add(slab(roof(1), C0 - 0.05, C1 + 0.12), soot, cab);
  kit.add(slab(roof(-1), C0 - 0.05, C1 + 0.12), soot, cabNear);
  kit.face(shape(box(C0 - 0.05, C1 + 0.12, 3.325, 3.36)), cut, cab, -0.001);
  // Front wall with the hole for the boiler and two round windows, back wall with the bunker.
  const frontWall = (d: 1 | -1): BufferGeometry => {
    const zs = Array.from({ length: 9 }, (_, i) => (i / 8) * 1.19);
    const round = skirt(R + 0.01).map(([x, y]): Corner => [d * x, BOIL + y]).filter(([, y]) => y > 1.32);
    return slab([...round, [d * (R - 0.19), 1.32], [d * 1.19, 1.32], ...zs.reverse().map((z): Corner => [d * z, roofLine(z) - 0.03])], C1 - 0.03, C1, 14, arc(0.17, 0, Math.PI * 1.9, 18, d * 0.78, 2.78).map(([x, y]): Corner => [x, y]));
  };
  kit.add(frontWall(1), green, cab);
  kit.add(frontWall(-1), green, cabNear);
  for (const [g, d] of [[cab, 1], [cabNear, -1]] as const) {
    kit.add(slab([[0, 1.32], [d * 1.19, 1.32], [d * 1.19, 2.2], [0, 2.2]], C0, C0 + 0.03), green, g);
    kit.box([0.04, 0.92, 0.04], green, g, [C0 + 0.37, 2.7, d * 1.18], 0);
    kit.add(slab([[0, 1.32], [d * 1.18, 1.32], [d * 1.18, 1.95], [0, 1.95]], C0 + 0.42, C0 + 0.45), soot, g);
  }
  kit.lid(cabNear, [0, 0.2, -0.9]);
  const heap = kit.piece('kohle', [-1.1, 1.5, 0]);
  for (let i = 0; i < 70; i++) {
    const [u, w] = [chance(i + 200), chance(i + 300)];
    const size = 0.1 + 0.07 * chance(i + 400);
    kit.add(new DodecahedronGeometry(size * 0.6, 0), coal, heap, [mix(C0 + 0.09, C0 + 0.37, u), 1.45 + 0.6 * chance(i + 500) - 0.15 * Math.abs(w - 0.3), mix(0.05, 1.1, w)], [i, i * 1.7, i * 0.9]);
  }
  const stand2 = kit.piece('fuehrerstand', [-1.1, 1.5, 0]);
  kit.add(slab([...door], BACK - 0.05, BACK - 0.02), steelDark, stand2, [0, BOIL, 0.33]);
  kit.bar('x', 0.13, 0.05, black, stand2, [C1 - 0.06, 2.78, 0.22], 32);
  kit.bar('x', 0.115, 0.01, white, stand2, [C1 - 0.088, 2.78, 0.22], 32);
  for (let k = 0; k <= 6; k++) {
    const a = mix(-2.2, 2.2, k / 6);
    kit.box([0.006, 0.026, 0.008], black, stand2, [C1 - 0.094, 2.78 + 0.095 * Math.cos(a), 0.22 + 0.095 * Math.sin(a)], 0, [a, 0, 0]);
  }
  const needle = kit.piece('fuehrerstand', [-1.1, 1.5, 0]);
  kit.box([0.006, 0.1, 0.012], black, needle, [0, 0.04, 0], 0);
  const whistle = kit.piece('pfeife', [0, 2.4, -0.3]);
  kit.turned('y', [[0, 0], [0, 0.03], [0.1, 0.03], [0.1, 0.055], [0.15, 0.055], [0.15, 0.02], [0.18, 0.02], [0.18, 0.055], [0.36, 0.055], [0.38, 0.02], [0.42, 0.012], [0.42, 0]], brass, whistle, [-1.3, BOIL + R, 0.16], 24);

  kit.bake();

  // --- sleepers run past below ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const SPACE = 0.6;
  const sleepers = new InstancedMesh(new RoundedBoxGeometry(0.24, 0.12, 2.3, 2, 0.015), wood, 14);
  sleepers.castShadow = sleepers.receiveShadow = true;
  sleepers.frustumCulled = false;
  track.add(sleepers);

  // --- what floats: flames, bubbles, clouds ---------------------------------------------------------------------------------------------------------------------------------------------------------
  const flames = new Specks(54, '#FFD35A', '#FF5A12', 0.9);
  fire.add(flames.points);
  const shineIn = glow(1.5, '#FF7A1C');
  shineIn.mesh.position.set((F0 + F1) / 2, -0.7, -0.05);
  fire.add(shineIn.mesh);
  const bubbles = new Specks(70, '#FFFFFF', '#CFEFFF', 0.25);
  pool.add(bubbles.points);
  const vapour = new Specks(90, '#FFF6DE', '#F6D49A', 1);
  pool.add(vapour.points);
  const smoke = new Specks(150, '#FFFFFF', '#AEB9BD', 1);
  root.add(smoke.points);
  // The used steam shoots up through the chimney.
  const jet = new Specks(40, '#FFFFFF', '#D5E0E4', 1);
  root.add(jet.points);

  // --- state -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  let engine: Engine = parked();
  let throttle = 0;
  let astern = false;
  let out = false;
  let on = false;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let clock = 0;
  /** Seconds since somebody touched a control. */
  let idle = 99;
  let whistling = 0;
  let puffed = 0;
  interface Puff { age: number; way: number; power: number; n: number; whistle?: boolean }
  const puffs: Puff[] = [];
  let count = 0;
  const m = new Matrix4();

  const arrange = (): void => {
    const { angle, notch } = engine;
    const y = WHEEL;
    AXLES.forEach((x, i) => kit.put(wheels[i], x, y, 0, angle));
    for (const w of works) {
      const { s } = w;
      const a = angle + (s < 0 ? 0 : QUARTER);
      const g = gear(a, notch);
      const p = pin(a);
      const xc = crosshead(a);
      const z = s * Z.gear;
      kit.put(w.couple, p[0], p[1], s * Z.couple);
      between(w.main, p, [xc, y], s * Z.rod);
      kit.put(w.head, xc, y, s * Z.rod);
      kit.put(w.small, 0, y, s * (Z.gear - 0.045), a);
      between(w.push, g.eccentric, g.tail, z);
      kit.put(w.swing, GEAR.link.x, GEAR.link.y, z, g.lean);
      kit.put(w.stone, g.block[0], g.block[1], z, g.lean);
      between(w.radius, g.block, g.top, z + s * 0.04);
      kit.put(w.lever, g.stem[0], g.stem[1], z + s * 0.012, Math.atan2(g.bottom[0] - g.stem[0], g.stem[1] - g.bottom[1]));
      between(w.union, g.arm, g.bottom, z + s * 0.04);
      kit.put(w.valve, CX + g.valve, VY, z);
      // The hanger lifts the block; the shaft follows from its length.
      const q = meet(SHAFT, 0.26, g.block, 0.26, 1);
      const tip = q[0] > SHAFT[0] ? q : meet(SHAFT, 0.26, g.block, 0.26, -1);
      between(w.crank, SHAFT, tip, z + s * 0.05);
      between(w.hanger, tip, g.block, z + s * 0.075);
      if (s < 0) {
        const lift = Math.atan2(tip[1] - SHAFT[1], tip[0] - SHAFT[0]) - Math.PI / 2;
        const low: P2 = [SHAFT[0] + 0.2 * Math.cos(lift), SHAFT[1] + 0.2 * Math.sin(lift)];
        between(upright, SHAFT, low, -(Z.gear + 0.05));
        const grip = meet([LEVER.x, LEVER.y], LEVER.long, low, REACH, -1);
        const held = grip[1] < LEVER.y ? grip : meet([LEVER.x, LEVER.y], LEVER.long, low, REACH, 1);
        between(reachRod, held, low, -(Z.gear + 0.08));
        kit.put(hand, LEVER.x, LEVER.y, -(Z.gear + 0.05), Math.atan2(held[1] - LEVER.y, held[0] - LEVER.x) + Math.PI / 2);
        // Steam in the near cylinder and its chest.
        const middle = xc + PISTON_ROD - CX;
        for (const c of steam) {
          const i = c.front === 1 ? 0 : 1;
          const [pressure, open] = [engine.chambers[i], port(g.valve, c.front)];
          const wall2 = c.front * 0.34;
          const face = middle + (c.front * CYLINDER.disc) / 2;
          c.mesh.position.set(Math.min(wall2, face), 0, 0.003);
          c.mesh.scale.x = Math.max(1e-3, Math.abs(wall2 - face));
          const fresh = open >= 0;
          const strength = fresh ? clamp(pressure / 7) : clamp(0.25 + pressure / 7) * clamp(Math.abs(engine.speed) + engine.regulator);
          c.material.color.set(fresh ? FRESH : USED);
          c.material.emissive.set(fresh ? FRESH : USED);
          c.material.opacity = 0.85 * strength;
          c.channel.color.copy(c.material.color);
          c.channel.emissive.copy(c.material.color);
          c.channel.opacity = Math.abs(open) > 0.02 ? 0.95 * strength : 0;
        }
        const [l, r] = [-(PORT_AT - LAP) + g.valve, PORT_AT - LAP + g.valve];
        chestSteam!.fresh.mesh.position.set(l, 0, 0.003);
        chestSteam!.fresh.mesh.scale.x = r - l;
        chestSteam!.fresh.material.opacity = 0.85 * clamp((engine.boiler * engine.regulator) / 6);
        chestSteam!.ends.forEach(({ mesh, material }, k) => {
          const d = k ? -1 : 1;
          const edge = d * (PORT_AT + PORT) + g.valve;
          mesh.position.set(Math.min(edge, d * 0.46), 0, 0.003);
          mesh.scale.x = Math.abs(d * 0.46 - edge);
          material.opacity = 0.2 + 0.65 * clamp(engine.blast * 1.4);
          material.opacity *= clamp(Math.abs(engine.speed) * 2);
        });
      }
    }
    const open = engine.regulator;
    kit.put(slide, DOME, 2.965 - 0.035 * (1 - open), -0.008);
    kit.put(spindle, 0, 2.43, -0.03);
    spindle.rotation.x = 0.5 - 0.9 * open;
    kit.put(needle, C1 - 0.097, 2.78, 0.22);
    needle.rotation.x = mix(-2.2, 2.2, engine.boiler / 15);
    for (let i = 0; i < 14; i++) {
      const x = ((((i * SPACE - engine.way) % (14 * SPACE)) + 14 * SPACE) % (14 * SPACE)) - 7 * SPACE + 0.1;
      const size = Math.max(1e-3, clamp((3.95 - Math.abs(x - 0.1)) / 0.35));
      sleepers.setMatrixAt(i, m.makeScale(size, 1, size).setPosition(x, -0.2, 0));
    }
    sleepers.instanceMatrix.needsUpdate = true;
    const f = engine.fire;
    shineIn.set(0.85 * f * (0.75 + 0.25 * engine.blast + 0.08 * Math.sin(clock * 9)));
    embers.emissiveIntensity = 1.1 * f;
    embers.color.setHSL(0.06, mix(0.1, 1, f), mix(0.13, 0.48, f));
    heat.value = f;
    for (let i = 0; i < flames.count; i++) {
      const life = (clock * (0.9 + 0.7 * chance(i)) + chance(i + 60)) % 1;
      const x = mix(F0 + 0.1, F1 - 0.1, chance(i + 20)) + life * 0.25;
      flames.put(i, Math.min(F1 - 0.06, x), -0.9 + life * (0.55 + 0.35 * chance(i + 5)), 0.03 + 0.24 * chance(i + 80), 0.26 * (1 - life * 0.6), f * 0.55 * Math.sin(Math.PI * Math.min(1, life * 1.1)));
    }
    flames.done();
    const boil = clamp((engine.boiler - 1) / 6);
    for (let i = 0; i < bubbles.count; i++) {
      const life = (clock * (0.45 + 0.3 * chance(i)) + chance(i + 33)) % 1;
      const x = mix(BACK + 0.1, PLATE - 0.15, chance(i + 11));
      const from = x < F1 ? TOP + 0.02 : -0.45 + 0.5 * chance(i + 22);
      bubbles.put(i, x + 0.02 * Math.sin(life * 9 + i), mix(from, LEVEL - 0.01, life), -0.01 + 0.4 * chance(i + 44) ** 2, 0.03 + 0.025 * life, boil * f * 0.85);
    }
    bubbles.done();
    for (let i = 0; i < vapour.count; i++) {
      // Steam drifts to the dome and rises in it.
      const life = (clock * 0.22 + chance(i + 70)) % 1;
      const from = mix(BACK + 0.2, PLATE - 0.2, chance(i + 71));
      const x = mix(from, DOME + (chance(i + 72) - 0.5) * 0.3, smooth(0.1, 0.75, life));
      vapour.put(i, x, LEVEL + 0.06 + 0.24 * smooth(0, 0.6, life) + 0.55 * smooth(0.65, 1, life), 0.03 + 0.2 * chance(i + 73), 0.3, 0.3 * boil * Math.sin(Math.PI * life));
    }
    vapour.done();
    const seen = 1 - smooth(0.05, 0.3, phases.apart);
    for (let i = 0; i < smoke.count; i++) {
      const p = puffs[i];
      // Part of a puff that has not left the chimney yet.
      if (!p || p.age < 0) {
        smoke.put(i, 0, 0, 0, 0, 0);
        continue;
      }
      const drift = (engine.way - p.way) * 0.55;
      if (p.whistle) {
        smoke.put(i, -1.3 - drift + 0.12 * (chance(p.n) - 0.5) * p.age, BOIL + R + 0.3 + 1.6 * (1 - Math.exp(-p.age * 2)), 0.16, 0.12 + 0.5 * p.age, 0.6 * seen * (1 - p.age / 1.1));
        continue;
      }
      const h = 1.35 * p.power * (1 - Math.exp(-p.age * 2.6)) + 0.22 * p.age;
      const w = (chance(p.n) - 0.5) * (0.25 + 0.45 * p.age);
      smoke.put(i, CX - drift + w, 3.5 + h * (0.75 + 0.5 * chance(p.n + 0.4)), (chance(p.n + 0.7) - 0.5) * (0.25 + 0.4 * p.age), 0.34 + 0.75 * Math.sqrt(p.age) * (0.6 + 0.4 * p.power), 0.62 * seen * p.power ** 0.4 * (1 - smooth(0.9, 2.6, p.age)));
    }
    smoke.done();
    for (let i = 0; i < jet.count; i++) {
      const life = (clock * 2.6 + chance(i + 900)) % 1;
      const wide = 0.13 * smooth(0.25, 0.6, life) * (chance(i + 901) - 0.5);
      jet.put(i, CX + wide, mix(1.42, 3.5, life), -0.01, 0.13 + 0.16 * smooth(0.2, 0.7, life), 0.5 * seen * clamp(engine.blast * 1.5));
    }
    jet.done();
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    clock += dt;
    if (riding !== null) {
      for (const p of puffs) p.age += dt;
      for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].age > 2.6) puffs.splice(i, 1);
      arrange();
      return true;
    }
    idle += dt;
    draught.value = (draught.value + dt * 0.33 * (0.25 + 4 * engine.blast) * engine.fire) % (Math.PI * 2);
    for (const h of freshPipes) h.flow(dt * 0.004 * Math.abs(engine.speed) * engine.regulator);
    for (const h of usedPipes) h.flow(dt * 0.02 * engine.blast);
    const before = engine;
    if (engine.speed !== 0 || engine.regulator !== throttle || throttle > 0 || engine.fire !== (out ? 0 : 1) || engine.boiler < FULL || engine.notch !== (astern ? -1 : 1) || engine.chambers.some((c) => c > 0.02)) {
      engine = advance(engine, dt, { regulator: throttle, astern, fireOut: out });
    } else if (engine.blast) engine = { ...engine, blast: 0 };
    whistling = Math.max(0, whistling - dt);
    if (engine.puffs !== before.puffs) for (let k = 0; k < 7; k++) puffs.push({ age: -0.02 * k, way: engine.way, power: engine.puff, n: ++count % 997 });
    if (whistling > 0 && Math.floor(clock * 30) !== puffed) {
      puffed = Math.floor(clock * 30);
      puffs.push({ age: 0, way: engine.way, power: 1, n: ++count % 997, whistle: true });
    }
    for (const p of puffs) p.age += dt;
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].age > (puffs[i].whistle ? 1.1 : 2.6)) puffs.splice(i, 1);
    if (puffs.length > smoke.count) puffs.splice(0, puffs.length - smoke.count);
    // The fire flickers for a while after somebody has played; then the picture may rest.
    const busy = engine.speed !== 0 || engine.regulator !== throttle || engine.notch !== before.notch || engine.boiler !== before.boiler || engine.fire !== before.fire || puffs.length > 0 || whistling > 0 || (on && idle < 12);
    if (busy) arrange();
    return busy;
  };

  // --- ride: a drop from the boiler to the cloud ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const inHall = ([x, y, z]: P3): P3 => [x, y, z];
  const PATH = { boil: 0.12, dome: 0.26, regulator: 0.32, pipe: 0.5, chest: 0.58, push: 0.76, leave: 0.81, away: 0.89 };
  const rideAngle = (s: number): number => -0.05 - (Math.PI * 0.86 - 0.05) * smooth(PATH.chest, PATH.push, s) - 0.75 * smooth(PATH.push, 1, s);
  const face = (s: number): number => crosshead(rideAngle(s)) + PISTON_ROD + CYLINDER.disc / 2;
  const path = new Track()
    .run(PATH.boil, (t, v) => v.set(mix(-0.3, 0.45, t), BOIL + mix(-0.33, LEVEL, smooth(0.35, 1, t)), -0.03))
    .run(PATH.dome, (t, v) => v.set(mix(0.45, DOME - 0.15, smooth(0, 0.6, t)), BOIL + LEVEL + mix(0, 0.8, t), -0.02))
    .run(PATH.regulator, (t, v) => v.set(mix(DOME - 0.15, DOME, smooth(0, 0.5, t)), mix(BOIL + LEVEL + 0.8, 2.5, smooth(0.4, 1, t)), mix(-0.02, 0.04, t)))
    .run(PATH.pipe, (t, v) => freshPipes[0].point(t, v))
    .run(PATH.chest, (t, v) => (t < 0.55 ? line(inHall([CX, VY + 0.12, -Z.gear + 0.02]), inHall([CX + PORT_AT + PORT / 2, VY, -Z.gear + 0.01]))(t / 0.55, v) : line(inHall([CX + PORT_AT + PORT / 2, VY, -Z.gear + 0.01]), inHall([CX + 0.32, WHEEL + 0.05, -Z.rod]))((t - 0.55) / 0.45, v)))
    .run(PATH.push, (t, v) => v.set(Math.min(CX + 0.32, face(mix(PATH.chest, PATH.push, t)) + 0.08), WHEEL + 0.05 * (1 - t), -Z.rod))
    .run(PATH.leave, (t, v) => (t < 0.5 ? line(inHall([face(PATH.push) + 0.08, WHEEL, -Z.rod]), inHall([CX + 0.315, WHEEL + 0.16, -Z.rod - 0.03]))(t * 2, v) : line(inHall([CX + 0.315, WHEEL + 0.16, -Z.rod - 0.03]), inHall([CX + 0.42, VY + 0.08, -Z.gear + 0.03]))(t * 2 - 1, v)))
    .run(PATH.away, (t, v) => usedPipes[0].point(t, v))
    .run(1, line([CX, 1.42, -0.02], [CX, 4.35, -0.05]));

  /** Bar in a cylinder at this angle when the engine pulls steadily. */
  const steady = (angle: number, front: 1 | -1): number => {
    const open = port(gear(angle, 1).valve, front);
    if (open !== 0) return open > 0 ? 7 : 0;
    // Shut: steam that spreads out on the way away from the end, a little air on the way back.
    const slope = crosshead(angle - 0.01) - crosshead(angle);
    return slope * front < 0 ? Math.min(7, (8 * 0.42) / room(angle, front) - 1) : 0.6;
  };

  return {
    root,
    home: { direction: [2.4, 2.3, -8], target: [0.12, 1.85, 0], size: [7.0, 4.5], apartZoom: 0.74, apartShift: [-0.3, 1.5, 0] },
    footprint: [3.6, 1.2],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(now) {
      on = now;
      idle = 0;
      if (!now) throttle = 0;
    },
    input(control, value) {
      idle = 0;
      if (control === 'regler') throttle = clamp(value);
      if (control === 'richtung' && value > 0.5) astern = !astern;
      if (control === 'pfeife' && value > 0.5) whistling = 0.9;
    },
    value: (control) => (control === 'regler' ? throttle : 0),
    step,
    setExperiment(now) {
      idle = 0;
      out = now;
      if (now && throttle < 0.3) throttle = 0.5;
    },
    pathAt: (t, v: Vector3) => path.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        engine = parked();
        throttle = 0;
        astern = false;
        puffs.length = 0;
      } else {
        if (riding === null) puffs.length = 0;
        const angle = rideAngle(t);
        const last = riding ?? 0;
        riding = t;
        out = false;
        const blow = smooth(PATH.push - 0.005, PATH.leave, t) * (1 - smooth(0.93, 1, t));
        engine = { ...parked(), angle, way: -(angle + 0.05) * WHEEL, speed: 0.6, regulator: 0.75, chambers: [steady(angle, 1), steady(angle, -1), 0, 0], blast: 0.8 * blow };
        if (last < 0.93 && t >= 0.93) for (let k = 0; k < 9; k++) puffs.push({ age: -0.03 * k, way: engine.way, power: 1, n: ++count % 997 });
      }
      arrange();
    },
    sound(): Sound {
      // It gets quiet when nobody plays any more, though it drives on.
      const near = 1 - smooth(14, 18, idle);
      const w = smooth(0, 0.08, whistling);
      return { tones: [{ hz: 587, power: 0.62 * w }, { hz: 740, power: 0.5 * w }], hiss: Math.min(1, near * engine.blast * 0.95 + 0.25 * w) };
    },
  };
}
