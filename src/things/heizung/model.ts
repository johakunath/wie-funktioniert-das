import { BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P3 } from '../../engine/kit';
import { Specks, glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { WaterRods, heatColour } from '../../engine/warmfloor';
import { BAR, COIL, FLOOR, FLOW, House, PLACE, PUMP, RETURN, RUSH, SNAKE, SUPPLY, course, wishOf } from './motion';

const SCALE = 0.021; // one centimetre
const OUT = 1.75; // pipe outside
const CUT = COIL.z; // the boiler is cut through the middle of its coil
const CASE = { x0: 54, x1: 109, y0: 94, y1: 171, z0: 27, z1: 61 };
const WALL = { z0: 62, z1: 68, top: 178 };
const WINDOW = { x0: -84, x1: -28, y0: 78, y1: 146 };
const FAN: P3 = [78.9, 161.5, CUT];
const GLASS = { x: 9, zero: 90, degree: 3 }; // the thermometer: 8 degrees stand at `zero`
/** How far the layers of the floor sink when the thing is pulled apart. */
const SINK = { screed: -15, pipe: -29, foam: -42, slab: -56 };
/** The floor is opened in steps: tiles are gone in front of the first line, screed in front of the second. */
const STEP = { tiles: 36, screed: -12 };

const box = (x0: number, x1: number, y0: number, y1: number, r = 0): Corner[] => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];
const arc = (x: number, y: number, r: number, from: number, to: number, n = 20): Corner[] => Array.from({ length: n + 1 }, (_, i): Corner => [x + r * Math.cos(from + ((to - from) * i) / n), y + r * Math.sin(from + ((to - from) * i) / n)]);
const noise = (n: number): number => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const plaster = palette.shell('#EDE8DD', 0.9);
  const paint = palette.shell('#F4F4F1', 0.35, 0, { clearcoat: 0.6 });
  const wood = palette.solid('#B98A55', 0.6);
  const white = palette.solid('#F2F1EC', 0.5);
  const copper = palette.early(palette.shell('#C98353', 0.32, 0.8));
  const coilSkin = palette.early(palette.shell('#C7CDD0', 0.3, 0.85));
  const plastic = palette.early(palette.shell('#EFE9DA', 0.5));
  const brass = palette.early(palette.shell('#CDA24C', 0.35, 0.8));
  const chamberSkin = palette.shell('#9AA4A8', 0.4, 0.75);
  const cover = palette.shell('#5B6569', 0.45, 0.4);
  const stone = [palette.shell('#CDBDA3', 0.55, 0, { clearcoat: 0.25 }), palette.shell('#C5B499', 0.55, 0, { clearcoat: 0.25 }), palette.shell('#D3C5AD', 0.55, 0, { clearcoat: 0.25 })];
  const screed = palette.shell('#A9A69E', 0.95);
  const foam = palette.solid('#F0E3B4', 0.9);
  const foil = palette.solid('#C9CFD0', 0.35, 0.5);
  const concrete = palette.solid('#7F8483', 0.95);
  const yellow = palette.solid('#E3B832', 0.45, 0.1, { clearcoat: 0.4 });
  const orange = palette.solid('#E9862F', 0.5, 0, { clearcoat: 0.4 });
  const board = palette.solid('#2F6E4E', 0.55);
  const pane = palette.solid('#E3EEF0', 0.08, 0, { transparent: true, opacity: 0.22, depthWrite: false });
  const slab = (corners: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): void =>
    void kit.plate(shape(corners, ...holes.map((h) => [...h].reverse())), z1 - z0, material, parent, (z0 + z1) / 2, 0.08);
  const pipe = (points: P3[], r: number, material: MeshPhysicalMaterial, parent: Object3D, fine: number, around = 12): void =>
    void kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), fine, r, around), material, parent);

  // --- floor: concrete, foam, pipe, screed, tiles ----------------------------------------------------------------------------------------------------------------
  const [fx0, fx1, fz0, fz1] = [FLOOR.x0, FLOOR.x0 + FLOOR.nx * FLOOR.tile, FLOOR.z0, FLOOR.z0 + FLOOR.nz * FLOOR.tile];
  const layer = (y0: number, y1: number, z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D): void =>
    void kit.box([fx1 - fx0, y1 - y0, z1 - z0], material, parent, [(fx0 + fx1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], 0);
  layer(0, 6, fz0, fz1, concrete, kit.piece('decke', [0, SINK.slab, 0]));
  const insulation = kit.piece('daemmung', [0, SINK.foam, 0]);
  layer(6, 10.6, fz0, fz1, foam, insulation);
  layer(10.6, 10.85, fz0, fz1, foil, insulation);
  const [screedFar, screedNear] = [kit.piece('estrich', [0, SINK.screed, 0]), kit.piece('estrich', [0, SINK.screed, 0])];
  layer(10.9, 17, STEP.screed, fz1, screed, screedFar);
  layer(10.9, 17, fz0, STEP.screed, screed, screedNear);
  kit.lid(screedNear, [0, 0, -30]);
  const edge = (y0: number, y1: number, z: number, fill: MeshPhysicalMaterial, parent: Object3D): void => {
    const whole = box(fx0, fx1, y0, y1);
    kit.face(shape(whole), cut, parent, z - 0.03);
    kit.face(shape(inset(whole, 0.7)), fill, parent, z - 0.06);
  };
  edge(10.9, 17, STEP.screed, screed, screedFar);
  const [tilesFar, tilesNear] = [kit.piece('fliesen'), kit.piece('fliesen')];
  for (let i = 0; i < 9; i++)
    for (let k = 0; k < 5; k++) {
      const z1 = fz1 - k * 24;
      const z0 = Math.max(fz0, z1 - 24);
      kit.box([23.6, 1.2, z1 - z0 - 0.4], stone[Math.floor(noise(i * 7 + k) * 3)], k ? tilesNear : tilesFar, [fx0 + 12 + i * 24, 17.9, (z0 + z1) / 2], 0.25);
    }
  layer(17.32, 18.2, fz1 - 24, fz1, stone[1], tilesFar);
  layer(17.32, 18.2, fz0, fz1 - 24, stone[1], tilesNear);
  kit.lid(tilesNear, [0, 14, -46]);
  edge(17.3, 18.5, STEP.tiles, stone[1], tilesFar);

  // --- wall with window, winter outside ------------------------------------------------------------------------------------------------------------------------------
  const wall = kit.piece('wand');
  const hole = box(WINDOW.x0, WINDOW.x1, WINDOW.y0, WINDOW.y1);
  slab(box(fx0, fx1, 0, WALL.top), WALL.z0, WALL.z1, plaster, wall, hole);
  kit.box([fx1 - fx0 - 58, 7, 1.4], white, wall, [fx0 + (fx1 - fx0 - 58) / 2, 22, WALL.z0 - 0.7], 0.4);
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
  const thermometer = kit.piece('thermometer');
  slab(box(1, 24, 79, 154, 3), WALL.z0 - 1.8, WALL.z0 + 0.05, wood, thermometer);
  slab(box(2.4, 22.6, 80.4, 152.6, 2.4), WALL.z0 - 2.2, WALL.z0 - 1.7, white, thermometer);
  kit.ball(3, orange, thermometer, [GLASS.x, 86, WALL.z0 - 3.4]);
  kit.bar('y', 1.75, 62, pane, thermometer, [GLASS.x, 118, WALL.z0 - 3.4], 18);
  for (let t = 10; t <= 26; t += 1) kit.box([t % 5 ? 3 : 5.4, t % 5 ? 0.35 : 0.7, 0.3], black, thermometer, [GLASS.x + (t % 5 ? 4.6 : 5.8), GLASS.zero + (t - 8) * GLASS.degree, WALL.z0 - 2.3], 0);
  const column = new Group();
  thermometer.add(column);
  column.position.set(GLASS.x, 86, WALL.z0 - 3.4);
  const fluid = kit.add(new CylinderGeometry(1.15, 1.15, 1, 16).translate(0, 0.5, 0), orange, column);
  fluid.userData.moves = true;
  const dial = kit.piece('regler');
  slab(box(28, 45, 96, 118, 2.4), WALL.z0 - 2.6, WALL.z0 + 0.05, white, dial);
  for (let i = 0; i <= 8; i++) {
    const a = mix(1.25 * Math.PI, -0.25 * Math.PI, i / 8);
    kit.box([0.9, 0.9, 0.4], i > 5 ? orange : steelDark, dial, [36.5 - 7 * Math.cos(a), 107 + 7 * Math.sin(a), WALL.z0 - 2.8], 0.1);
  }
  const knob = kit.piece('regler');
  kit.turned('z', [[0, 4.8], [-2.4, 4.6], [-3, 4], [-3, 0]], white, knob, [0, 0, 0], 32);
  kit.box([0.9, 3.4, 0.5], orange, knob, [0, 2.4, -3.1], 0.15);
  // Mark on the thermometer: this warm it shall be.
  const wish = kit.piece('regler');
  slab([[0, 0], [5, -2.6], [5, 2.6]], WALL.z0 - 3, WALL.z0 - 2.3, orange, wish);
  const wires = kit.piece('steuerung', [0, -10, -24]);
  const cable = (points: P3[], r = 0.38): void => pipe(points, r, black, wires, 40, 6);
  cable([[36.5, 96.5, WALL.z0 - 0.7], [36.5, 91, WALL.z0 - 0.7], [40, 88.6, WALL.z0 - 0.7], [70, 88.6, WALL.z0 - 0.7], [78, 89.5, WALL.z0 - 1], [80, 97, 58]]);

  // --- slippers on the warm tiles ---------------------------------------------------------------------------------------------------------------------------------------------
  const slippers = kit.piece('schuhe');
  const felt = palette.solid('#7E6A8C', 0.95, 0, { side: DoubleSide });
  const fluff = palette.solid('#E9E2D4', 1);
  for (const [x, turn] of [[-6, 0.22], [8, 0.1]]) {
    const one = new Group();
    one.position.set(x, 18.5, 46);
    one.rotation.y = turn;
    slippers.add(one);
    const sole = new ExtrudeGeometry(shape([[-4, -10, 4], [4, -10, 4], [4.6, 3, 4], [4.4, 11, 4.4], [-4.4, 11, 4.4], [-4.6, 3, 4]]), { depth: 1.5, bevelEnabled: false, curveSegments: 10 });
    kit.add(sole.rotateX(-Math.PI / 2), wood, one);
    kit.add(new SphereGeometry(1, 24, 12, 0, Math.PI, 0, Math.PI / 2).scale(4.4, 5.4, 10.4), felt, one, [0, 1.4, -0.4], [0, Math.PI, 0]);
    kit.add(new TubeGeometry(new CatmullRomCurve3(arc(0, 0, 1, 0, Math.PI, 14).map(([u, v]) => new Vector3(4.35 * u, 1.5 + 5.2 * v, -0.4))), 20, 0.7, 8), fluff, one);
  }

  // --- pipes and distributor ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  pipe(SUPPLY, OUT, copper, kit.piece('vorlauf'), 110);
  pipe(RETURN.slice(0, -1).concat([[75, COIL.low, COIL.z]]), OUT, copper, kit.piece('ruecklauf'), 130);
  const manifold = kit.piece('verteiler');
  const bar = (x0: number, x1: number, y: number, z: number, taps: number[], open: number): void => {
    kit.bar('x', 2.7, x1 - x0, brass, manifold, [(x0 + x1) / 2, y, z], 20);
    for (const x of [x0, x1]) kit.bar('x', 3.1, 1.4, brass, manifold, [x, y, z], 6);
    for (const x of taps) {
      kit.bar('y', 2.2, 4.6, brass, manifold, [x, y - 3.8, z], 6);
      if (x !== open) kit.bar('y', 2.6, 1.6, steelDark, manifold, [x, y - 6.6, z], 16);
      kit.bar('y', 1, 3, steel, manifold, [x, y + 3.6, z], 12);
      kit.turned('y', [[0, 2.6], [2.4, 2.4], [2.8, 0]], x === open ? orange : black, manifold, [x, y + 4.6, z], 20);
    }
    for (const x of [x0 + 5, x1 - 5]) kit.box([1.6, 7.4, WALL.z0 - z], steelDark, manifold, [x, y, (WALL.z0 + z) / 2 + 1], 0.3);
  };
  bar(68, 103.5, BAR.supply, BAR.z, [86, 78, 71], 86);
  bar(60, 101, BAR.back, BAR.zBack, [98, 90, 78, 70], 98);
  const snake = kit.piece('heizrohr', [0, SINK.pipe, 0]);
  pipe(SNAKE, OUT, plastic, snake, 560, 10);
  for (let i = 0; i < 6; i++)
    for (const x of [-84, -36, 12, 60]) {
      const z = [42, 27, 12, -3, -18, -33][i];
      kit.box([2.4, 0.5, 5.6], steelDark, snake, [x, 14.6, z], 0.1);
      for (const s of [-1, 1]) kit.box([2.4, 3.6, 0.5], steelDark, snake, [x, 12.8, z + s * 2.5], 0.1);
    }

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
  kit.turned('y', [[113, 2.6], [110, 1.1], [108, 1.1]], steelDark, drain, [82, 0, 48], 20);
  pipe([[82, 108.6, 48], [82, 100, 49], [79, 94, 54], [76, 84, 59], [75, 70, 60], [75, 40, 60], [75, 18, 60]], 0.95, palette.solid('#8A9296', 0.6), drain, 60, 10);

  // --- pump and control ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [pumpFar, pumpNear] = [kit.piece('pumpe', [0, -2, -20]), kit.piece('pumpe', [0, -2, -20])];
  const pumpBox: Corner[] = arc(PUMP[0], PUMP[1], 5, 0, 2 * Math.PI, 32).slice(0, -1);
  const pumpIn: Corner[] = arc(PUMP[0], PUMP[1], 4.1, 0, 2 * Math.PI, 32).slice(0, -1);
  slab(pumpBox, PUMP[2] - 1, PUMP[2] + 3.4, cover, pumpFar, pumpIn);
  slab(pumpBox, PUMP[2] + 3.3, PUMP[2] + 4, cover, pumpFar);
  kit.face(shape(pumpBox, [...pumpIn].reverse()), cut, pumpFar, PUMP[2] - 1.04);
  slab(pumpBox, PUMP[2] - 4, PUMP[2] - 1, cover, pumpNear);
  kit.bar('z', 3.9, 8, steelDark, pumpNear, [PUMP[0], PUMP[1], PUMP[2] - 8], 28);
  kit.bar('z', 3.4, 0.8, steel, pumpNear, [PUMP[0], PUMP[1], PUMP[2] - 12.2], 28);
  kit.lid(pumpNear, [0, 0, -24]);
  const impeller = kit.piece('pumpe', [0, -2, -20]);
  kit.bar('z', 3.8, 0.4, white, impeller, [0, 0, 2.6], 28);
  kit.bar('z', 0.9, 6.5, steel, impeller, [0, 0, 0], 14);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI;
    kit.box([2.8, 0.45, 3.4], i ? white : orange, impeller, [2.4 * Math.cos(a), 2.4 * Math.sin(a), 0.9], 0.1, [0, 0, a - 0.5]);
  }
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
  const now = new House();
  const stream = new WaterRods(now.water, course, 1.02, drop);
  flow.add(stream.mesh);
  const heatMaterial = palette.solid('#FFFFFF', 0.8, 0, { transparent: true });
  const heat = new InstancedMesh(new BoxGeometry(FLOOR.tile - 0.25, 0.28, FLOOR.tile - 0.25), heatMaterial, FLOOR.nx * FLOOR.nz);
  heat.receiveShadow = true;
  const heatPiece = kit.piece('waerme', [0, SINK.screed * 0.5, 0]);
  heatPiece.add(heat);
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
  const warmth = new Specks(130, '#F2913A', '#F2913A', 0.85);
  const cold = new Specks(110, '#FFFFFF', '#DCE8EA', 1);
  const smoke = new Specks(26, '#FFFFFF', '#E4E8E8', 1);
  const snow = new Specks(46, '#FFFFFF', '#FFFFFF', 0.35);
  for (const s of [warmth, cold, smoke, snow]) root.add(s.points);

  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let lent = false;
  let riding: number | null = null;

  // --- the ride: the same calculation, recorded once -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const STOPS = [0, 0.1, 0.24, 0.38, 0.52, 0.66, 0.84, 1];
  const film: { house: House; way: number }[] = [];
  let hero = 0;
  let marks: number[] = [];
  const develop = (): void => {
    if (film.length) return;
    const h = new House();
    h.knob = 0.8;
    for (let i = 0; i < 48 * 60; i++) h.step(1 / 60);
    const start = PLACE.pump - 34;
    hero = h.water.warm.reduce((best, _, i) => (Math.abs(h.water.place(i) - start) < Math.abs(h.water.place(best) - start) ? i : best), 0);
    let way = start - PLACE.pump;
    const end = PLACE.back - 26 + course.long - PLACE.pump;
    while (way < end) {
      film.push({ house: h.copy(), way });
      h.step(1 / 60);
      way += (h.speed * FLOW * RUSH) / 60;
    }
    const from = course.long - PLACE.pump;
    const at = (w: number): number => film.findIndex((f) => f.way >= w);
    marks = [0, at(0), at(from + 24), at(from + PLACE.coil - 36), at(from + PLACE.floor - 62), at(from + PLACE.floor + 70), at(from + PLACE.floor + 640), film.length - 1];
  };
  const filmAt = (s: number): House => {
    develop();
    let i = 0;
    while (i < STOPS.length - 2 && s > STOPS[i + 1]) i++;
    const f = mix(marks[i], marks[i + 1], clamp((s - STOPS[i]) / (STOPS[i + 1] - STOPS[i])));
    const a = Math.min(film.length - 1, Math.floor(f));
    const h = film[a].house.copy();
    if (f > a) h.step((f - a) / 60);
    return h;
  };

  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const aim = new Vector3();
  const place = new Vector3();
  const size = new Vector3();
  const colour = new Color();

  const arrange = (): void => {
    const h = riding === null ? now : filmAt(riding);
    const { time, flame } = h;
    stream.water = h.water;
    stream.mesh.visible = phases.cut > 0.02;
    if (stream.mesh.visible) stream.draw((s) => (s > PLACE.floor && s < PLACE.back ? SINK.pipe * phases.apart : 0));

    // Warm floor
    heat.visible = phases.cut > 0.02;
    heatMaterial.opacity = mix(1, 0.5, phases.glass);
    heatMaterial.depthWrite = phases.glass < 0.3;
    const bare = 1 - phases.cut * (1 - clamp(phases.apart * 3));
    for (let k = 0; k < FLOOR.nz; k++)
      for (let i = 0; i < FLOOR.nx; i++) {
        const c = k * FLOOR.nx + i;
        const z = FLOOR.z0 + (k + 0.5) * FLOOR.tile;
        // Where the screed is taken away there is nothing to be warm.
        const there = z > STEP.screed || bare > 0.6 || phases.glass > 0.5;
        if (there) matrix.makeTranslation(FLOOR.x0 + (i + 0.5) * FLOOR.tile, 17.15, z);
        else matrix.makeScale(0, 0, 0);
        heat.setMatrixAt(c, matrix);
        heat.setColorAt(c, heatColour(h.floor.warm[c], colour));
      }
    heat.instanceMatrix.needsUpdate = true;
    heat.instanceColor!.needsUpdate = true;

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
    kit.put(impeller, PUMP[0], PUMP[1], PUMP[2], -h.way / 9);

    // Room
    fluid.scale.y = GLASS.zero - 86 + (h.room - 8) * GLASS.degree;
    kit.put(knob, 36.5, 107, WALL.z0 - 2.5, mix(0.75 * Math.PI, -0.75 * Math.PI, h.knob) * -1);
    kit.put(wish, GLASS.x + 9.4, GLASS.zero + (wishOf(h.knob) - 8) * GLASS.degree, 0);
    wish.visible = h.on;
    kit.put(hang, WINDOW.x0 + 1.7, WINDOW.y0 + 1.7, WALL.z0 - 1.2);
    sash.rotation.y = 1.25 * smooth(0.25, 1, h.sash);
    handle.rotation.z = (Math.PI / 2) * smooth(0, 0.25, h.sash);

    // What cannot be seen: warmth goes up, cold falls in
    const give = clamp((h.floor.mean() - h.room) / 9) * (1 - phases.apart);
    for (let i = 0; i < warmth.count; i++) {
      const t = (time * (0.07 + 0.05 * noise(i)) + noise(i + 90)) % 1;
      const [x, z] = [mix(-102, 50, noise(i + 11)) + 4 * Math.sin(time * 0.8 + i), mix(-40, 52, noise(i + 47)) + 3 * Math.cos(time * 0.7 + i * 2)];
      warmth.put(i, x, 19 + 80 * t, z, 3.6, 0.75 * give * Math.sin(Math.PI * t));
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
    for (const s of [warmth, cold, smoke, snow]) s.done();
    kit.setPhases(phases);
  };

  arrange();

  return {
    root,
    home: {
      direction: [3.4, 3.6, -8], target: [-4 * SCALE, 85 * SCALE, 8 * SCALE], size: [240 * SCALE, 215 * SCALE],
      apartZoom: 0.3, apartShift: [12 * SCALE, -18 * SCALE, 0],
    },
    footprint: [118 * SCALE, 66 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      lent = false;
      if (on) now.knob = now.knob || 0.7;
      else {
        now.knob = 0;
        now.window = false;
      }
    },
    input(control, value) {
      if (control === 'waerme') {
        now.knob = clamp(value);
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
      now.pump = !on;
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
      const h = filmAt(clamp(s));
      const w = h.water.place(hero);
      course.at(w, out);
      if (w > PLACE.floor && w < PLACE.back) out.y += SINK.pipe * phases.apart;
      return out.multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      riding = s;
      arrange();
    },
  };
}
