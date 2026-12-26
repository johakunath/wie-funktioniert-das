import { Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3, type Mesh, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks, glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { Rods, heatColour } from '../../engine/warmfloor';
import { Circulator, Thermometer, arc, box, noise, pipe as tube, slab as plate, slippers } from '../../engine/warmroom';
import { CELLS, COIL, House, INSIDE, OPEN, PLACE, PUMP, RAD, RETURN, ROOM, SUPPLY, VALVE, course, long, movedIn, spot, stopAt, tubeX, wishOf } from './motion';

const SCALE = 0.021; // one centimetre
const OUT = 1.75; // pipe outside
const CUT = COIL.z; // the boiler is cut through the middle of its coil
const CASE = { x0: 54, x1: 109, y0: 94, y1: 171, z0: 27, z1: 61 };
const WALL = { z0: 62, z1: 68, low: 10, top: 178 };
const WINDOW = { x0: -84, x1: -28, y0: 78, y1: 146 };
const FAN: P3 = [78.9, 161.5, CUT];
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -WALL.low * SCALE;
  const plaster = palette.shell('#EDE8DD', 0.9);
  const paint = palette.shell('#F4F4F1', 0.35, 0, { clearcoat: 0.6 });
  const wood = palette.solid('#B98A55', 0.6);
  const white = palette.solid('#F2F1EC', 0.5);
  const copper = palette.early(palette.shell('#C98353', 0.32, 0.8));
  const coilSkin = palette.early(palette.shell('#C7CDD0', 0.3, 0.85));
  const brass = palette.early(palette.shell('#CDA24C', 0.35, 0.8));
  const chamberSkin = palette.shell('#9AA4A8', 0.4, 0.75);
  const cover = palette.shell('#5B6569', 0.45, 0.4);
  const yellow = palette.solid('#E3B832', 0.45, 0.1, { clearcoat: 0.4 });
  const orange = palette.solid('#E9862F', 0.5, 0, { clearcoat: 0.4 });
  const board = palette.solid('#2F6E4E', 0.55);
  const pane = palette.solid('#E3EEF0', 0.08, 0, { transparent: true, opacity: 0.22, depthWrite: false });
  const slab = (corners: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh => plate(kit, corners, z0, z1, material, parent, ...holes);
  const pipe = (points: P3[], r: number, material: MeshPhysicalMaterial, parent: Object3D, fine: number, around = 12): Mesh => tube(kit, points, r, material, parent, fine, around);

  // --- floor: planks on concrete ------------------------------------------------------------------------------------------------------------------------------------
  const now = new House();
  const [fx0, fx1] = [ROOM.x0, ROOM.x1];
  const ground = kit.piece('boden');
  kit.box([fx1 - fx0, 5.2, ROOM.z1 - ROOM.z0], palette.solid('#8D918F', 0.95), ground, [0, 12.6, (ROOM.z0 + ROOM.z1) / 2], 0);
  const planks = ['#B98A55', '#AE7F4B', '#C2945F'].map((c) => palette.solid(c, 0.55, 0, { clearcoat: 0.2 }));
  for (let k = 0; k < 7; k++) {
    const z = ROOM.z0 + 6 + 12 * k;
    const joint = mix(fx0 + 50, fx1 - 50, noise(k + 3));
    for (const [a, b, n] of [[fx0, joint, 0], [joint, fx1, 1]]) kit.box([b - a - 0.35, 3.1, 11.7], planks[Math.floor(noise(k * 5 + n) * 3)], ground, [(a + b) / 2, 16.85, z], 0.25);
  }

  // --- wall with window, winter outside ------------------------------------------------------------------------------------------------------------------------------
  const wall = kit.piece('wand');
  const hole = box(WINDOW.x0, WINDOW.x1, WINDOW.y0, WINDOW.y1);
  slab(box(fx0, fx1, WALL.low, WALL.top), WALL.z0, WALL.z1, plaster, wall, hole);
  kit.box([fx1 - fx0, 5, 1.4], white, wall, [0, 21, WALL.z0 - 0.7], 0.4);
  const outside = kit.piece('draussen');
  const winter = [palette.solid('#C6D5D9', 0.9), palette.solid('#F6F8F8', 0.9), palette.solid('#4E7565', 0.9), palette.solid('#E2E9EA', 0.9)];
  slab(box(WINDOW.x0 - 9, WINDOW.x1 + 9, WINDOW.y0 - 9, WINDOW.y1 + 9), 86, 87.5, winter[0], outside);
  slab(box(WINDOW.x0 - 9, WINDOW.x1 + 9, WINDOW.y0 - 9, WINDOW.y1 + 9), WALL.z1, 86.1, white, outside, box(WINDOW.x0 - 7.5, WINDOW.x1 + 7.5, WINDOW.y0 - 7.5, WINDOW.y1 + 7.5));
  const [wx0, wx1, wy] = [WINDOW.x0 - 7.6, WINDOW.x1 + 7.6, WINDOW.y0 - 7.6];
  slab([[wx0, wy], [wx1, wy], [wx1, wy + 25, 9], [-52, wy + 34, 24], [wx0, wy + 22, 9]], 83.5, 86, winter[3], outside);
  slab([[wx0, wy], [wx1, wy], [wx1, wy + 14, 6], [-66, wy + 20, 20], [wx0, wy + 12, 6]], 77, 80, winter[1], outside);
  for (const [x, y, h] of [[-70, 96, 34], [-44, 102, 25]]) {
    kit.box([1.8, 8, 1], wood, outside, [x, y - 3, 82], 0.2);
    for (let i = 0; i < 3; i++) slab([[x - (10 - i * 2.4) * (h / 34), y + i * h * 0.25], [x + (10 - i * 2.4) * (h / 34), y + i * h * 0.25], [x, y + i * h * 0.25 + h * 0.46]], 81 - i * 0.3, 82.5 - i * 0.3, winter[2], outside);
  }
  const frame = kit.piece('fenster');
  slab(inset(hole, -2.6), WALL.z0 - 1.4, WALL.z0 + 0.1, white, frame, inset(hole, 1.6));
  slab(inset(hole, -0.05), WALL.z0, WALL.z1, white, frame, inset(hole, 1.6));
  kit.box([WINDOW.x1 - WINDOW.x0 + 10, 2, 11], white, frame, [(WINDOW.x0 + WINDOW.x1) / 2, WINDOW.y0 - 2.6, WALL.z0 - 4.5], 0.5);
  // The sash hangs on its right side, as seen from inside, and opens into the room.
  const hang = kit.piece('fenster');
  const sash = new Group();
  hang.add(sash);
  const [sw, sh] = [WINDOW.x1 - WINDOW.x0 - 3.4, WINDOW.y1 - WINDOW.y0 - 3.4];
  slab(box(0, sw, 0, sh, 0.5), -2.6, 0, white, sash, box(4.6, sw - 4.6, 4.6, sh - 4.6));
  slab(box(4.4, sw - 4.4, 4.4, sh - 4.4), -1.7, -0.9, pane, sash);
  slab(box(4.4, sw - 4.4, sh / 2 - 1, sh / 2 + 1), -2.4, -0.2, white, sash);
  kit.box([1.7, 6, 1.2], steel, sash, [sw - 2.3, sh / 2, -3], 0.4);
  const handle = new Group();
  handle.position.set(sw - 2.3, sh / 2, -4.4);
  sash.add(handle);
  kit.box([1.8, 10.5, 1.4], steel, handle, [0, -4.4, 0], 0.6);

  // --- thermometer and thermostat ----------------------------------------------------------------------------------------------------------------------------------------
  const thermometer = new Thermometer(kit, 'thermometer', [9, 90, WALL.z0], { from: 8, to: 27, degree: 3, every: 1 }, orange, pane);
  const arrow = kit.piece('thermostat');
  slab([[18.4, 0], [23.4, -2.6], [23.4, 2.6]], WALL.z0 - 3, WALL.z0 - 2.3, orange, arrow);
  const wires = kit.piece('steuerung', [0, -10, -24]);
  const cable = (points: P3[], r = 0.38): Mesh => pipe(points, r, black, wires, 40, 6);

  slippers(kit, 38, 14);

  // --- pipes ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const top = SUPPLY.findIndex(([x, y]) => x < 0 && y > 60);
  pipe([...SUPPLY.slice(0, top), [VALVE.x, 63.4, VALVE.z]], OUT, copper, kit.piece('vorlauf'), 150);
  pipe([[RAD.x + 2.4, RAD.low, RAD.z], ...RETURN.slice(1, -1), [75, COIL.low, COIL.z]], OUT, copper, kit.piece('ruecklauf'), 190);

  // --- radiator ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const pull: P3 = [0, 4, -40];
  const enamel = palette.shell('#F6F6F3', 0.3, 0, { clearcoat: 0.7 });
  const [radFar, radNear] = [kit.piece('heizkoerper', pull), kit.piece('heizkoerper', pull)];
  const [xl, xr] = [tubeX(RAD.many - 1) - 2.4, RAD.x + 2.4];
  const [thin, wide] = [RAD.tube + RAD.wall, RAD.head + RAD.wall];
  /** The same place in both halves, for a round part that is cut open. */
  const both = (x: number, y: number): [Group, Group] => {
    const pair: [Group, Group] = [new Group(), new Group()];
    for (const g of pair) g.position.set(x, y, RAD.z);
    radFar.add(pair[0]);
    radNear.add(pair[1]);
    return pair;
  };
  for (let i = 0; i < RAD.many; i++) {
    kit.halves([[RAD.low, RAD.tube], [RAD.high, RAD.tube], [RAD.high, thin], [RAD.low, thin]], enamel, ...both(tubeX(i), 0), null, 14, 'y');
    kit.bar('y', thin, RAD.high - RAD.low, enamel, radFar, [tubeX(i), (RAD.low + RAD.high) / 2, RAD.z + 6.4], 14);
  }
  for (const y of [RAD.low, RAD.high]) {
    kit.halves([[xl, 0], [xl, wide], [xr, wide], [xr, 1.4], [xr - 0.5, 1.4], [xr - 0.5, RAD.head], [xl + 0.5, RAD.head], [xl + 0.5, 0]], enamel, ...both(0, y), null, 20, 'x');
    kit.bar('x', wide, xr - xl, enamel, radFar, [(xl + xr) / 2, y, RAD.z + 6.4], 20);
    for (const x of [xl + 3.4, xr - 3.4]) kit.bar('z', 1.3, 6, enamel, radFar, [x, y, RAD.z + 4], 14);
  }
  kit.lid(radNear, [0, 0, -20]);
  const edge = (corners: Corner[], ...holes: Corner[][]): Mesh => kit.face(shape(corners, ...holes.map((h) => [...h].reverse())), cut, radFar, RAD.z - 0.05);
  const [yl, yh, w] = [RAD.low - wide, RAD.high + wide, RAD.wall];
  edge([[xr, RAD.high + 1.4], [xr, yh], [xl, yh], [xl, yl], [xr, yl], [xr, RAD.low - 1.4], [xr - w, RAD.low - 1.4], [xr - w, yl + w], [xl + w, yl + w], [xl + w, yh - w], [xr - w, yh - w], [xr - w, RAD.high + 1.4]]);
  edge(box(xr - w, xr, RAD.low + 1.4, RAD.high - 1.4));
  for (let i = 0; i < RAD.many - 1; i++) {
    const gap = box(tubeX(i + 1) + thin, tubeX(i) - thin, RAD.low + wide, RAD.high - wide);
    edge(inset(gap, -w), gap);
  }
  edge(box(xr - w - 0.01, xr - 0.98, RAD.low + wide, RAD.high - wide));
  for (const x of [xl + 9, xr - 9]) for (const y of [34, 60]) kit.box([2, 2.4, 5], steelDark, kit.piece('wand'), [x, y, 60], 0.2);
  const vent = kit.piece('entluefter', pull);
  kit.bar('x', 1.25, 2.2, brass, vent, [xl - 1, RAD.high, RAD.z], 6);
  kit.bar('x', 0.7, 2, steel, vent, [xl - 2.8, RAD.high, RAD.z], 4);
  kit.bar('y', 0.45, 1.6, brass, vent, [xl - 1.2, RAD.high - 1.6, RAD.z], 10);

  // --- valve and thermostat: x runs along their axis -------------------------------------------------------------------------------------------------------------------------------------------------
  const out: P3 = [6, 10, -52];
  const [valveFar, valveNear] = [kit.piece('ventil', out), kit.piece('ventil', out)];
  const [seat, z] = [VALVE.seat, VALVE.z];
  for (const g of [valveFar, valveNear]) kit.put(g, 0, VALVE.y, z);
  const body: P2[] = [[xr, 1.9], [seat - 1.8, 1.9], [seat - 1, 3], [-5.2, 3], [-5.2, 0.55], [-6, 0.55], [-6, 2.2], [seat, 2.2], [seat, 1.15], [seat - 0.8, 1.15], [seat - 0.8, 1.4], [xr, 1.4]];
  kit.halves(body, brass, valveFar, valveNear, null, 28, 'x');
  kit.face(shape(body.map(([a, b]): Corner => [a, b])), cut, valveFar);
  // Below, the pipe comes in: no wall there.
  kit.face(shape([[xr, -1.9], [seat - 1.8, -1.9], [seat - 1, -3], [-10.4, -3], [-10.4, -2.2], [seat, -2.2], [seat, -1.15], [seat - 0.8, -1.15], [seat - 0.8, -1.4], [xr, -1.4]]), cut, valveFar);
  kit.face(shape([[-7.6, -3], [-5.2, -3], [-5.2, -0.55], [-6, -0.55], [-6, -2.2], [-7.6, -2.2]]), cut, valveFar);
  kit.lid(valveNear, [0, 0, -16]);
  const headOut: P3 = [16, 10, -52];
  const [headFar, headNear] = [kit.piece('thermostat', headOut), kit.piece('thermostat', headOut)];
  for (const g of [headFar, headNear]) kit.put(g, 0, VALVE.y, z);
  const grip = palette.shell('#F2F1EC', 0.45, 0, { clearcoat: 0.3 });
  kit.halves([[-5, 0.8], [-5, 3.4], [-3.6, 4.9], [11.8, 4.7], [11.8, 4], [-3.4, 4.1], [-4.2, 3], [-4.2, 0.8]], grip, headFar, headNear, cut, 36, 'x');
  kit.lid(headNear, [0, 0, -16]);
  const cap = kit.piece('thermostat', [24, 10, -52]);
  kit.turned('x', [[11.9, 4.9], [13.2, 4.9], [13.9, 4.2], [13.9, 0], [11.9, 0]], white, cap, [0, 0, 0], 36);
  for (let i = 0; i < 18; i++) kit.box([1.6, 0.5, 0.9], white, cap, [12.6, 4.95 * Math.cos((i * Math.PI) / 9), 4.95 * Math.sin((i * Math.PI) / 9)], 0.1, [(i * Math.PI) / 9, 0, 0]);
  kit.box([0.5, 4.2, 1], orange, cap, [13.8, 2.6, 0], 0.15);
  // Inside: the liquid in its folded tin, held by the cap, and the pin that carries its push to the plate.
  const hold = kit.piece('fuehler', headOut);
  kit.bar('x', 3.7, 0.5, steel, hold, [0.25, 0, 0], 28);
  const thread = kit.bar('x', 0.8, 1, steel, hold, [0, 0, 0], 14);
  thread.geometry.translate(0.5, 0, 0);
  thread.userData.moves = true;
  const folds: P2[] = [[0, 0]];
  for (let i = 0; i <= 14; i++) folds.push([-i / 14, i === 0 || i === 14 ? 3 : i % 2 ? 3.4 : 2.7]);
  folds.push([-1, 0]);
  const liquid = kit.turned('x', folds.reverse(), orange, hold, [0, 0, 0], 28);
  liquid.userData.moves = true;
  const push = kit.piece('fuehler', headOut);
  kit.bar('x', 0.45, VALVE.front - seat - 0.4, steel, push, [(seat + 0.4 + VALVE.front) / 2, 0, 0], 12);
  kit.bar('x', 2.2, 0.5, steel, push, [VALVE.front - 0.25, 0, 0], 24);
  kit.bar('x', 1.55, 0.45, steelDark, push, [seat + 0.7, 0, 0], 24);
  kit.bar('x', 1.45, 0.5, black, push, [seat + 0.25, 0, 0], 24);
  const spring = kit.piece('fuehler', headOut);
  const wind: P3[] = Array.from({ length: 61 }, (_, i): P3 => [i / 60, 1.2 * Math.cos((i / 60) * 9 * Math.PI), 1.2 * Math.sin((i / 60) * 9 * Math.PI)]);
  const coilSpring = pipe(wind.map(([a, b, c]): P3 => [a * 2, b, c]), 0.17, steel, spring, 90, 6);
  coilSpring.userData.moves = true;

  // --- boiler: case ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [caseFar, caseNear] = [kit.piece('kasten', [52, 6, 0]), kit.piece('kasten', [52, 6, -46])];
  const whole = box(CASE.x0, CASE.x1, CASE.y0, CASE.y1, 2.6);
  const inner = box(CASE.x0 + 1.4, CASE.x1 - 1.4, CASE.y0 + 1.4, CASE.y1 - 1.4, 1.6);
  slab(whole, CUT, CASE.z1, paint, caseFar, inner);
  slab(inset(whole, 0.6), CASE.z1 - 1.2, CASE.z1, paint, caseFar);
  kit.face(shape(whole, [...inner].reverse()), cut, caseFar, CUT - 0.04);
  slab(whole, CASE.z0 + 1, CUT, paint, caseNear, inner);
  const eye: Corner[] = arc(COIL.x, 139, 4.4, 0, 2 * Math.PI, 28).slice(0, -1);
  slab(whole, CASE.z0, CASE.z0 + 1.4, paint, caseNear, eye);
  slab(arc(COIL.x, 139, 5.8, 0, 2 * Math.PI, 32).slice(0, -1), CASE.z0 - 0.8, CASE.z0 + 0.1, steel, caseNear, eye);
  kit.bar('z', 4.6, 0.4, black, caseNear, [COIL.x, 139, CASE.z0 + 1.3], 28);
  slab(box(66, 97, 103, 113, 1.6), CASE.z0 - 0.7, CASE.z0 + 0.1, cover, caseNear);
  const lamp = palette.solid('#7BE08A', 0.4, 0, { emissive: '#4FD067', emissiveIntensity: 0 });
  kit.bar('z', 1, 0.8, lamp, caseNear, [92, 108, CASE.z0 - 1], 16);
  for (const x of [72, 79]) kit.bar('z', 1.9, 1.6, steel, caseNear, [x, 108, CASE.z0 - 1.2], 20);
  const peep = glow(17, '#FF9A3C');
  peep.mesh.position.set(COIL.x, 139, CASE.z0 - 2);
  root.add(peep.mesh);
  kit.lid(caseNear, [0, 0, -40]);

  // --- chamber, coil, burner, fan ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [chamberFar, chamberNear] = [kit.piece('brennkammer', [-34, 2, -16]), kit.piece('brennkammer', [-34, 2, -16])];
  const [halfFar, halfNear] = [new Group(), new Group()];
  for (const g of [halfFar, halfNear]) g.position.set(COIL.x, 0, COIL.z);
  chamberFar.add(halfFar);
  chamberNear.add(halfNear);
  kit.halves([[113, 0], [113, 13.4], [152, 13.4], [152, 4.8], [151, 4.8], [151, 12.4], [114, 12.4], [114, 0]], chamberSkin, halfFar, halfNear, cut, 40, 'y');
  kit.lid(chamberNear, [0, 0, -26]);
  const coil = kit.piece('waermetauscher');
  const round: P3[] = [];
  for (let i = 0; i <= 170; i++) {
    const a = Math.PI + (i / 170) * COIL.turns * 2 * Math.PI;
    round.push([COIL.x + COIL.r * Math.cos(a), COIL.low + ((COIL.high - COIL.low) * i) / 170, COIL.z + COIL.r * Math.sin(a)]);
  }
  pipe(round, 1.3, coilSkin, coil, 200);
  const burner = kit.piece('brenner', [0, 32, 0]);
  const hot = palette.solid('#8C9296', 0.4, 0.7, { emissive: '#FF6A1A', emissiveIntensity: 0 });
  kit.bar('y', 3.3, 17, hot, burner, [COIL.x, 139.5, COIL.z], 28);
  kit.bar('y', 3.5, 0.8, steelDark, burner, [COIL.x, 131, COIL.z], 28);
  kit.bar('y', 4.5, 4, steelDark, burner, [COIL.x, 150, COIL.z], 28);
  const pin = kit.piece('zuendung', [0, 32, -12]);
  kit.rod([COIL.x + 6, 154.4, COIL.z - 1], [COIL.x + 4.7, 144, COIL.z - 1.6], 0.35, steel, pin, 8);
  kit.rod([COIL.x + 6, 154.6, COIL.z - 1], [COIL.x + 5.65, 151.4, COIL.z - 1.1], 0.95, white, pin, 12);

  const [fanFar, fanNear] = [kit.piece('geblaese', [-12, 40, 0]), kit.piece('geblaese', [-12, 40, -12])];
  const volute: Corner[] = [[7.6, -9.6], ...arc(0, 0, 7.6, 0, 1.6 * Math.PI, 30), [2.4, -9.6]].map(([x, y]): Corner => [x + FAN[0], y + FAN[1]]);
  const voluteIn = inset(volute, 0.7);
  // The outlet stays open at the bottom.
  voluteIn[0][1] = voluteIn[voluteIn.length - 1][1] = FAN[1] - 9.7;
  const rim: Corner[] = [...volute, ...[...voluteIn].reverse()];
  slab(rim, FAN[2] - 1, FAN[2] + 4.6, cover, fanFar);
  slab(volute, FAN[2] + 4.5, FAN[2] + 5.3, cover, fanFar);
  kit.face(shape(rim), cut, fanFar, FAN[2] - 1.05);
  slab(rim, FAN[2] - 4.6, FAN[2] - 1, cover, fanNear);
  slab(volute, FAN[2] - 5.3, FAN[2] - 4.5, cover, fanNear);
  kit.bar('z', 3.4, 5, steelDark, fanNear, [FAN[0], FAN[1], FAN[2] - 7.6], 24);
  kit.lid(fanNear, [0, 0, -26]);
  const wheel = kit.piece('geblaese', [-12, 40, 0]);
  kit.bar('z', 6, 0.5, white, wheel, [0, 0, 3.6], 32);
  kit.bar('z', 1.5, 8, steel, wheel, [0, 0, 0], 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI;
    kit.box([4, 0.45, 6.4], i ? white : orange, wheel, [4 * Math.cos(a), 4 * Math.sin(a), 0.4], 0.1, [0, 0, a + 0.5]);
  }

  // --- gas ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const gas = kit.piece('gasrohr', [-14, 8, 0]);
  pipe([[57.5, 84, WALL.z0], [57.5, 84, 58], [57.5, 86, 54], [57.5, 92, 53], [57.5, 120, 53]], 1.4, yellow, gas, 40);
  kit.bar('z', 2.6, 0.8, steel, gas, [57.5, 84, WALL.z0 - 0.4], 20);
  pipe([[57.5, 128, 53], [57.5, 155, 53], [58.5, 160, 53.5], [63, FAN[1], 54], [67, FAN[1], 54]], 1.1, yellow, gas, 40);
  // Air is drawn in here, the gas joins it in the narrow part.
  kit.turned('x', [[60, 3.4], [64, 1.9], [68, 1.9], [73, 3], [80, 3]], cover, gas, [0, FAN[1], 54], 24);
  kit.bar('z', 3, 8, cover, gas, [FAN[0], FAN[1], 51.2], 24);
  const valve = kit.piece('gasventil', [-20, 0, -12]);
  kit.box([7.4, 9, 9], steelDark, valve, [58.6, 124, 52.5], 0.8);
  const coilLamp = palette.solid('#E9862F', 0.4, 0, { emissive: '#FF8A1F', emissiveIntensity: 0 });
  kit.bar('z', 2.6, 5, coilLamp, valve, [58.6, 124, 45.6], 20);
  kit.bar('z', 1, 6, steel, valve, [58.6, 124, 45], 12);

  // --- waste gas ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const flue = kit.piece('abgasrohr', [12, 20, 0]);
  const smokePipe = palette.shell('#D5DADB', 0.4, 0.4);
  pipe([[92, 118, 50], [97, 118.2, 53], [100.5, 121, 54.6], [101.4, 127, 55], [101.4, 140, 55], [101.4, 184, 55]], 3.2, smokePipe, flue, 60, 18);
  for (const y of [128, 158, 173]) kit.bar('y', 3.7, 2.4, smokePipe, flue, [101.4, y, 55], 24);
  kit.turned('y', [[0, 0], [2.4, 5.6], [2.8, 5.6], [5.4, 0]], cover, flue, [101.4, 186, 55], 24);
  for (const a of [0, 1, 2]) kit.bar('y', 0.4, 5, steelDark, flue, [101.4 + 2.7 * Math.cos(a * 2.1), 185, 55 + 2.7 * Math.sin(a * 2.1)], 8);
  const drain = kit.piece('kondensat', [0, -16, -20]);
  kit.turned('y', [[113, 2.6], [110, 1.1], [108, 1.1], [108, 0.9], [110, 0.9], [113, 2.35], [113, 2.6]], steelDark, drain, [82, 0, 48], 20);
  pipe([[82, 108.6, 48], [82, 100, 49], [79, 94, 54], [76, 84, 59], [75, 70, 60], [75, 40, 60], [75, 18, 60]], 0.95, palette.solid('#8A9296', 0.6), drain, 60, 10);

  // --- pump and control ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const pump = new Circulator(kit, PUMP, cover, orange);
  kit.box([22, 11, 0.8], board, wires, [87, 103, 57], 0.1);
  for (const [x, y, w, h] of [[81, 104, 5, 4], [89, 105, 4, 4], [94, 101, 3, 5], [86, 100, 4, 2]]) kit.box([w, h, 1.2], black, wires, [x, y, 56.3], 0.2);
  kit.bar('z', 0.7, 0.6, lamp, wires, [96, 107, 56.4], 12);
  cable([[77, 100, 57], [72, 98, 55], [68, 99, 49], [66, 100, 42 - 6]]);
  cable([[77, 105, 57], [70, 112, 57], [63, 118, 57], [59, 120, 51]]);
  cable([[90, 108.5, 57], [92, 111, 58], [98.4, 120, 58.5], [97.4, 150, 58], [92, 156, 50], [90.2, 155, COIL.z - 1]]);

  kit.bake();

  // --- everything that lives -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const drop = palette.solid('#FFFFFF', 0.25);
  const flow = kit.piece('wasser');
  const pool = kit.piece('wasser', pull);
  const RODS = { tube: 11, head: 2 };
  const inside = new InstancedMesh(new CylinderGeometry(1, 1, 1, 8), drop, RAD.many * (RODS.tube + 2 * RODS.head));
  inside.frustumCulled = false;
  inside.setColorAt(0, new Color());
  pool.add(inside);
  const stream = new Rods(course, now.water.warm.length, 1.02, drop);
  flow.add(stream.mesh);
  const flameMaterial = [palette.solid('#FFC23A', 0.6, 0, { emissive: '#FFA81E', emissiveIntensity: 1.1, transparent: true, opacity: 0.85 }), palette.solid('#FFF8DC', 0.6, 0, { emissive: '#FFF1B8', emissiveIntensity: 1.3 })];
  const FLAMES = { rows: 6, round: 14 };
  const cone = new SphereGeometry(1, 8, 8).translate(0, 0.8, 0);
  const fire = kit.piece('flamme', [0, 32, 0]);
  const flames = flameMaterial.map((m) => {
    const mesh = new InstancedMesh(cone, m, FLAMES.rows * FLAMES.round);
    mesh.frustumCulled = false;
    fire.add(mesh);
    return mesh;
  });
  const shine = glow(44, '#FF8A2A');
  shine.mesh.position.set(COIL.x, 139, COIL.z - 5);
  fire.add(shine.mesh);
  const [rising, sinking] = [new Specks(120, '#F2913A', '#F2913A', 0.85), new Specks(120, '#4D9AA0', '#4D9AA0', 0.85)];
  const bubbles = new Specks(24, '#FFFFFF', '#FFFFFF', 0.2);
  const cold = new Specks(110, '#FFFFFF', '#DCE8EA', 1);
  const smoke = new Specks(26, '#FFFFFF', '#E4E8E8', 1);
  const snow = new Specks(46, '#FFFFFF', '#FFFFFF', 0.35);
  for (const s of [rising, sinking, bubbles, cold, smoke, snow]) root.add(s.points);

  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let lent = false;
  let riding: number | null = null;

  // --- the ride: the same calculation, recorded once -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const STOPS = [0, 0.1, 0.24, 0.38, 0.55, 0.68, 0.84, 1];
  const film: House[] = [];
  let start = 0;
  let marks: number[] = [];
  const develop = (): void => {
    if (film.length) return;
    const h = new House();
    h.knob = 0.85;
    for (let i = 0; i < 17 * 60; i++) h.step(1 / 60);
    // Begin on a piece of water a little before the pump.
    const wanted = PLACE.pump - 34;
    start = h.water.warm.reduce((best, _, i) => (Math.abs(h.water.place(i) - wanted) < Math.abs(best - wanted) ? h.water.place(i) : best), 0) - course.long;
    h.way = 0;
    while (start + h.way < PLACE.inlet + INSIDE + 110) {
      film.push(h.copy());
      h.step(1 / 60);
    }
    const at = (way: number): number => film.findIndex((f) => start + f.way >= way);
    marks = [0, at(PLACE.pump - course.long), at(24), at(PLACE.coil - 36), at(PLACE.valve - 5), at(PLACE.inlet + INSIDE * 0.04), at(PLACE.inlet + INSIDE * 0.55), film.length - 1];
  };
  const filmAt = (s: number): House => {
    develop();
    let i = 0;
    while (i < STOPS.length - 2 && s > STOPS[i + 1]) i++;
    const f = mix(marks[i], marks[i + 1], clamp((s - STOPS[i]) / (STOPS[i + 1] - STOPS[i])));
    const a = Math.min(film.length - 1, Math.floor(f));
    const h = film[a].copy();
    if (f > a) h.step((f - a) / 60);
    return h;
  };

  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const aim = new Vector3();
  const place = new Vector3();
  const size = new Vector3();
  const scale = new Vector3();
  const colour = new Color();
  /** Way of the air: up from the radiator, under the ceiling to the boiler, down, and over the floor back again. */
  const corner = (i: number, k: number): P3 => {
    const [x, deep, side] = [mix(xl + 2, xr - 2, noise(i + 11)), mix(-18, 40, noise(i + 47)), mix(8, 48, noise(i + 23))];
    return ([[x, 26, 46], [x, 72, 46], [x * 0.98, 118, 42], [x * 0.8, 158 + 12 * noise(i), 34], [mix(x, side, 0.6), 166 + 8 * noise(i), deep], [side, 120, deep], [side, 34, deep], [mix(side, x, 0.5), 23, mix(deep, 30, 0.5)]] as P3[])[((k % 8) + 8) % 8];
  };
  const drift = (i: number, t: number, to: Vector3): void => {
    const k = Math.floor(t * 8);
    const u = t * 8 - k;
    const [a, b, c, d] = [corner(i, k - 1), corner(i, k), corner(i, k + 1), corner(i, k + 2)];
    const at = (q: number): number => b[q] + 0.5 * u * (c[q] - a[q] + u * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + u * (3 * (b[q] - c[q]) + d[q] - a[q])));
    to.set(at(0), at(1), at(2));
  };

  const arrange = (): void => {
    const h = riding === null ? now : filmAt(riding);
    const { time, flame } = h;
    stream.mesh.visible = inside.visible = phases.cut > 0.02;
    if (stream.mesh.visible) {
      stream.draw(h.water.gone, (i, s, out) => {
        out.warm = h.water.warm[i];
        // In the valve the water goes round the plate and then through the hole.
        if (s < PLACE.valve - 5 || s > PLACE.outlet - 1) return;
        if (phases.apart > 0.02 || s > PLACE.inlet - 1) out.long = out.thick = 0;
        else if (s > PLACE.valve - 2 && s < PLACE.inlet - 8.5) Object.assign(out, { long: 0.55, thick: 0.5, up: -1.6 * smooth(0, 2, PLACE.inlet - 8.5 - s) });
      });
      let n = 0;
      const rod = (x: number, y: number, flat: boolean, t: number, r: number, size: number): void => {
        place.set(x, y, RAD.z);
        quaternion.setFromUnitVectors(up, aim.set(flat ? 1 : 0, flat ? 0 : 1, 0));
        inside.setMatrixAt(n, matrix.compose(place, quaternion, scale.set(r * size, flat ? 2.5 : 3, r * size)));
        inside.setColorAt(n++, heatColour(t, colour));
      };
      const deep = RAD.high - RAD.low;
      for (let c = 0; c < RAD.many; c++) {
        for (let k = 0; k < RODS.tube; k++) {
          const y = RAD.high - ((((k + 0.5) * deep) / RODS.tube + movedIn.tube(h, c)) % deep);
          // Where there is air, only the first tube has water: it falls down in a thin stream.
          rod(tubeX(c), y, false, h.radiator.tube(c, y), 1.05, Math.max(clamp((h.level - y) / 3), c ? 0 : 0.5 * h.valve));
        }
        if (c < RAD.many - 1)
          for (const [row, y, side] of [[0, RAD.high, -1], [CELLS + 1, RAD.low, 1]])
            for (let k = 0; k < RODS.head; k++) {
              const t = ((k + 0.5) / RODS.head + movedIn.head(h, c) / RAD.gap) % 1;
              const along = side < 0 ? t : 1 - t;
              rod(tubeX(c) - along * RAD.gap, y, true, mix(h.radiator.at(c, row), h.radiator.at(c + 1, row), along), 1.35, clamp((h.level - y) / 1.5));
            }
      }
      inside.count = n;
      inside.instanceMatrix.needsUpdate = true;
      inside.instanceColor!.needsUpdate = true;
    }

    // Flame: many small ones all round the burner.
    fire.visible = flame > 0.01;
    for (let r = 0; r < FLAMES.rows; r++)
      for (let q = 0; q < FLAMES.round; q++) {
        const i = r * FLAMES.round + q;
        const a = ((q + (r % 2) / 2) / FLAMES.round) * 2 * Math.PI;
        const flicker = 0.85 + 0.15 * Math.sin(time * 21 + i * 2.4) + 0.08 * Math.sin(time * 37 + i * 5.1);
        const long = flicker * (0.55 + 1.35 * flame);
        aim.set(Math.cos(a), 0.5, Math.sin(a)).normalize();
        quaternion.setFromUnitVectors(up, aim);
        place.set(COIL.x + 3.1 * Math.cos(a), 133 + r * 2.55, COIL.z + 3.1 * Math.sin(a));
        flames[0].setMatrixAt(i, matrix.compose(place, quaternion, size.set(0.72, long, 0.72)));
        flames[1].setMatrixAt(i, matrix.compose(place, quaternion, size.set(0.42, long * 0.55, 0.42)));
      }
    for (const mesh of flames) mesh.instanceMatrix.needsUpdate = true;
    shine.set(0.55 * flame * phases.cut);
    peep.set(0.9 * flame * (1 - phases.cut));
    hot.emissiveIntensity = 0.35 * flame;
    lamp.emissiveIntensity = h.on ? 1.4 : 0;
    coilLamp.emissiveIntensity = flame > 0.01 ? 1.1 : 0;

    // Fan and pump
    kit.put(wheel, FAN[0], FAN[1], FAN[2], -h.burnt / 900);
    pump.turn(h.spin);

    // Thermostat: the liquid gets longer with the warmth of the room, the knob moves what holds it.
    const stop = stopAt(h.knob);
    const gap = OPEN * h.valve;
    kit.put(push, gap, VALVE.y, VALVE.z);
    kit.put(hold, stop, VALVE.y, VALVE.z);
    kit.put(cap, 0, VALVE.y, VALVE.z);
    kit.put(spring, -4.1, VALVE.y, VALVE.z);
    cap.rotation.x = mix(-0.75, 0.75, h.knob) * Math.PI;
    liquid.scale.x = Math.min(long(h.room), stop - VALVE.front - gap);
    thread.position.x = 0.5;
    thread.scale.x = 12 - stop;
    coilSpring.scale.x = (VALVE.front - 0.5 + gap + 4.1) / 2;
    kit.put(arrow, 0, thermometer.height(wishOf(h.knob)), 0);
    arrow.visible = h.on;

    // Room
    thermometer.set(h.room);
    kit.put(hang, WINDOW.x0 + 1.7, WINDOW.y0 + 1.7, WALL.z0 - 1.2);
    sash.rotation.y = 1.25 * smooth(0.25, 1, h.sash);
    handle.rotation.z = (Math.PI / 2) * smooth(0, 0.25, h.sash);

    // What cannot be seen: warmth goes up, cold falls in
    const blow = clamp(h.power / 450) * (1 - phases.apart);
    for (let i = 0; i < rising.count; i++) {
      const t = (h.wind * (0.075 + 0.03 * noise(i)) + noise(i + 90)) % 1;
      drift(i, t, place);
      const wobble = 2.5 * Math.sin(time * 0.9 + i * 1.7);
      const shown = 0.8 * blow;
      rising.put(i, place.x + wobble, place.y, place.z, 3.8, shown * smooth(0, 0.07, t) * (1 - smooth(0.38, 0.62, t)));
      sinking.put(i, place.x + wobble, place.y, place.z, 3.8, shown * smooth(0.45, 0.68, t) * (1 - smooth(0.93, 1, t)));
    }
    // Air in the radiator: bubbles climb where the water falls in, and it hisses out at the small valve.
    const gurgle = h.air > 0.05 && h.airy ? h.valve * phases.cut * (1 - phases.apart) : 0;
    const hiss = !h.airy && h.air > 0 && h.air < 1 ? 1 : 0;
    for (let i = 0; i < bubbles.count; i++) {
      const t = (time * (0.5 + 0.4 * noise(i)) + noise(i + 7)) % 1;
      if (hiss) bubbles.put(i, xl - 3.5 - 16 * t, RAD.high + 7 * t * (noise(i + 4) - 0.3), RAD.z - 3 * t, 2 + 5 * t, 0.8 * (1 - t));
      else bubbles.put(i, tubeX(i % 2) + 0.5 * Math.sin(time * 7 + i), mix(RAD.low + 2, h.level, t), RAD.z - 1.4, 0.8 + 0.8 * noise(i + 1), 0.95 * gurgle);
    }
    const draught = h.sash * (1 - phases.apart);
    for (let i = 0; i < cold.count; i++) {
      const t = (time * (0.2 + 0.1 * noise(i)) + noise(i + 60)) % 1;
      const fall = clamp(t / 0.62);
      cold.put(i, mix(WINDOW.x0 + 6, WINDOW.x1 - 4, noise(i + 5)) + (noise(i + 8) - 0.5) * 60 * t * t, mix(mix(WINDOW.y0 + 6, WINDOW.y1 - 16, noise(i + 31)), 24 + 8 * noise(i + 70), smooth(0, 1, fall)), 66 - 26 * fall - 74 * Math.max(0, t - 0.4) * noise(i + 3), 9 + 12 * t, 0.42 * draught * Math.sin(Math.PI * t));
    }
    for (let i = 0; i < smoke.count; i++) {
      const t = (time * 0.3 + i / smoke.count) % 1;
      smoke.put(i, 101.4 + (4 + 16 * t) * t * Math.sin(i * 1.9) - 14 * t * t, 186 + 32 * t, 55 + 5 * t * Math.cos(i * 2.7), 5 + 15 * t, 0.42 * clamp(flame * 1.6) * Math.sin(Math.PI * Math.min(1, t * 1.03)) * (1 - phases.apart));
    }
    for (let i = 0; i < snow.count; i++) {
      const t = (time * (0.09 + 0.03 * noise(i)) + noise(i + 20)) % 1;
      snow.put(i, mix(WINDOW.x0 - 4, WINDOW.x1 + 4, noise(i + 2)) + 2 * Math.sin(time * 0.6 + i), WINDOW.y1 + 5 - 78 * t, 72 + 9 * noise(i + 6), 1.5 + noise(i), 0.95);
    }
    for (const s of [rising, sinking, bubbles, cold, smoke, snow]) s.done();
    kit.setPhases(phases);
  };

  /** Where the knob goes when it is switched on again, also after a ride. */
  let wish = 0.7;
  arrange();

  return {
    root,
    home: {
      direction: [1.5, 2.7, -8], target: [2 * SCALE, 92 * SCALE, 22 * SCALE], size: [226 * SCALE, 202 * SCALE],
      apartZoom: 0.3, apartShift: [12 * SCALE, -18 * SCALE, 0],
    },
    footprint: [118 * SCALE, 54 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      lent = false;
      if (on) now.knob = now.knob || wish;
      else {
        now.knob = 0;
        now.window = false;
      }
    },
    input(control, value) {
      if (control === 'waerme') {
        now.knob = clamp(value);
        wish = now.knob || 0.7;
        lent = false;
      }
      if (control === 'fenster' && value) now.window = !now.window;
    },
    value: (control) => (control === 'waerme' ? now.knob : 0),
    step(dt) {
      if (riding !== null || now.idle) return false;
      now.step(dt);
      arrange();
      return true;
    },
    setExperiment(on) {
      now.airy = on;
      if (on && !now.on) {
        now.knob = 0.8;
        lent = true;
      } else if (!on && lent) {
        now.knob = 0;
        lent = false;
      }
    },
    tap(part) {
      if (part !== 'fenster') return false;
      now.window = !now.window;
      return true;
    },
    pathAt(s, out) {
      spot(start + filmAt(clamp(s)).way, out);
      return out.multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      riding = s;
      arrange();
    },
  };
}
