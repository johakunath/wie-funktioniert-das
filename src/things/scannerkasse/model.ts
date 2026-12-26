import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, NormalBlending, TubeGeometry, Vector3, type MeshPhysicalMaterial } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { APOTHEM, BACK, BEEP, BINS, DEG, FACETS, HIGH, LASER, MODULE, PACK, SIDE, Till, WARES, WHEEL, WIDE, WINDOW, beamAt } from './motion';

const SCALE = 0.1;
/** Counter: half its width, front, back, and the wall inside that carries the machinery. */
const TABLE = { x: 20, front: -8, back: 26, thick: 1.4, floor: -18.4, wall: 8 };
/** The packet leans back, so that its stripes can be seen. */
const LEAN = -40 * DEG;
const LENS: P2 = [7.6, -8.4];
/** From the middle of the window through the lens. */
const LOOK = Math.atan2(LENS[1] - HIGH, LENS[0]);
const EYE: P2 = [LENS[0] + 3.6 * Math.cos(LOOK), LENS[1] + 3.6 * Math.sin(LOOK)];
const BOARD = { x: 17, low: 13.6, high: 26.4, z: 24 };
const HILLS = { low: 17.2, tall: 4.8, count: 440, wide: 31, half: 5.2 };
/** Where the packets wait: on the side, the low one in front. */
const SHELF: P3[] = [[26.2, 0, 8.2], [26.2, 0, 17.6], [26.2, 0, -1.2]];
const SIDE_END = 32;
/** Seven strokes of a digit: top, right up, right down, bottom, left down, left up, middle. */
const STROKES = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];

/** The till of a supermarket with a laser under the glass. Centimetres; the glass lies at 0. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -TABLE.floor * SCALE;
  const start = new Till();
  const pale = palette.shell('#E7E2D6', 0.6);
  const top = palette.shell('#C08A55', 0.6);
  const inner = palette.shell('#8E999C', 0.7);
  const solidPale = palette.solid('#E7E2D6', 0.6);
  const glass = palette.solid('#CFE6E4', 0.05, 0, { transparent: true, opacity: 0.3, clearcoat: 1, depthWrite: false });
  const mirror = palette.solid('#EEF3F4', 0.05, 1);
  const brass = palette.solid('#D3A64B', 0.35, 0.6);
  const orange = palette.solid('#E9782E', 0.45);
  const board = palette.solid('#2F7D54', 0.6);
  const paper = palette.solid('#FBFAF5', 0.85);
  const ink = palette.solid('#15191A', 0.9);
  const [INK, ORANGE] = [new Color('#15191A'), new Color('#F08A24')];
  const piece = kit.piece.bind(kit);

  // --- counter ----------------------------------------------------------------------------------------------------------------------------------
  const { x: X, front, back, thick, floor, wall } = TABLE;
  const [desk, deskNear, edgeNear] = [piece('tisch'), piece('tisch'), piece('tisch')];
  // Table top: in front of the cut it goes with the near half.
  const G = WINDOW + 0.5;
  kit.box([2 * X, thick, back - 7], top, desk, [0, -thick / 2, (back + 7) / 2], 0.12);
  for (const s of [-1, 1]) {
    kit.box([X - G, thick, 7], top, desk, [s * (X + G) / 2, -thick / 2, 3.5], 0);
    kit.box([X - G, thick, 6], top, deskNear, [s * (X + G) / 2, -thick / 2, -3], 0);
    kit.box([1, -floor - thick, back], pale, desk, [s * (X - 0.8), (floor - thick) / 2, back / 2], 0);
    kit.box([1, -floor - thick, -front - 1], pale, edgeNear, [s * (X - 0.8), (floor - thick) / 2, (front + 1) / 2], 0);
  }
  kit.box([2 * X, thick, 2], top, deskNear, [0, -thick / 2, -7], 0.12);
  kit.box([2 * X - 0.6, 1, back], pale, desk, [0, floor + 0.5, back / 2], 0);
  kit.box([2 * X - 0.6, 1, -front - 1], pale, edgeNear, [0, floor + 0.5, (front + 1) / 2], 0);
  kit.box([2 * X - 0.6, -floor - thick, 0.8], pale, deskNear, [0, (floor - thick) / 2, front + 0.9], 0.1);
  kit.box([2 * X - 1.6, -floor - thick, 0.8], pale, desk, [0, (floor - thick) / 2, back - 0.6], 0.1);
  kit.box([2 * X - 2.6, -floor - thick - 1, 0.6], inner, desk, [0, (floor - thick + 1) / 2, wall], 0);
  // Beside it a closed cupboard, where the packets wait.
  const [mid, breadth] = [(X + SIDE_END) / 2, SIDE_END - X];
  kit.box([breadth, thick, back - front], top, desk, [mid, -thick / 2, (back + front) / 2], 0.12);
  kit.box([breadth - 0.4, -floor - thick, back - front - 0.8], solidPale, desk, [mid, (floor - thick) / 2, (back + front) / 2], 0.1);
  kit.box([breadth - 1.8, 7.2, 0.3], solidPale, desk, [mid, -6, front + 0.35], 0.1);
  kit.box([breadth - 1.8, 7.2, 0.3], solidPale, desk, [mid, -13.8, front + 0.35], 0.1);
  for (const y of [-3.6, -11.4]) kit.box([3.4, 0.4, 0.5], steel, desk, [mid, y, front + 0.1], 0.15);
  // Air slots and a skirting board on the front.
  for (let i = 0; i < 7; i++) kit.box([5, 0.35, 0.1], black, deskNear, [-12.5, -6 - i * 0.9, front + 0.47], 0.04);
  kit.box([2 * X - 0.4, 1.6, 0.3], steelDark, deskNear, [0, floor + 0.8, front + 0.45], 0.06);
  // Cut face: a frame, open where the glass is.
  const t = 1;
  for (const s of [-1, 1]) {
    const side: Corner[] = [[s * G, 0], [s * X, 0], [s * X, -thick], [s * (X - 0.3), -thick], [s * (X - 0.3), floor], [0, floor], [0, floor + t], [s * (X - 0.3 - t), floor + t], [s * (X - 0.3 - t), -thick], [s * G, -thick]];
    kit.face(shape(side), cut, desk, -0.03);
  }
  kit.lid(deskNear, [0, 0, -9]);
  kit.lid(edgeNear, [0, 0, -9]);

  const [pane, paneNear] = [piece('glas', [0, 2.2, 0]), piece('glas', [0, 2.2, 0])];
  for (const [g, z0, z1] of [[pane, 0, 7], [paneNear, -6, 0]] as const) {
    const m = kit.box([2 * WINDOW, 0.5, z1 - z0], g === paneNear ? glass.clone() : glass, g, [0, -0.3, (z0 + z1) / 2], 0);
    m.castShadow = false;
    m.userData.moves = true;
    m.renderOrder = 6;
    for (const s of [-1, 1]) kit.box([0.5, 0.7, z1 - z0], steel, g, [s * (WINDOW + 0.25), -0.3, (z0 + z1) / 2], 0);
  }
  kit.box([2 * G, 0.7, 0.4], steel, paneNear, [0, -0.3, -6.1], 0.05);
  kit.box([2 * G, 0.7, 0.4], steel, pane, [0, -0.3, 6.9], 0.05);
  kit.lid(paneNear, [0, 0, -9]);

  // --- laser -------------------------------------------------------------------------------------------------------------------------------------------
  const [laser, laserNear] = [piece('laser', [0, 2, -1]), piece('laser', [0, 5.5, -3])];
  const barrel: P2[] = [[-6.2, 1.0], [-6.2, 1.35], [-0.6, 1.35], [-0.6, 1.1], [0, 1.1], [0, 0.35], [-0.3, 0.35], [-0.3, 0.8], [-1.1, 0.8], [-1.1, 1.0]];
  for (const g of [laser, laserNear]) g.position.set(0, 0, 0);
  kit.halves(barrel.map(([x, r]): P2 => [x + LASER.x, r]), brass, laser, laserNear, cut, 32);
  kit.turned('x', [[-6.4, 0], [-6.4, 1], [-5.7, 1], [-5.7, 0.55], [-4.6, 0.55], [-4.6, 0]], steel, laser, [LASER.x, 0, 0], 28);
  kit.box([0.35, 0.3, 0.5], orange, laser, [LASER.x - 4.4, 0, 0], 0.04);
  kit.turned('x', [[-1.95, 0], [-1.8, 0.5], [-1.6, 0.8], [-1.4, 0.8], [-1.2, 0.5], [-1.1, 0]], glass, laser, [LASER.x, 0, 0], 28);
  kit.lid(laserNear, [0, 0, -5]);
  const stand = piece('laser', [0, 0, 0]);
  kit.box([4.4, 0.8, 5], steelDark, stand, [LASER.x - 3.4, LASER.y - 1.7, 2.8], 0.1);
  kit.box([4.4, 4.2, 0.7], steelDark, stand, [LASER.x - 3.4, LASER.y - 0.2, wall - 0.9], 0.1);

  // --- mirror wheel and motor ---------------------------------------------------------------------------------------------------------------------
  const wheel = piece('spiegelrad', [0, 1, -6]);
  const corner = APOTHEM / Math.cos(Math.PI / FACETS);
  const ring = (r: number, off = 0): Corner[] => Array.from({ length: FACETS }, (_, i): Corner => [r * Math.cos(((i + 0.5) * 2 * Math.PI) / FACETS + off), r * Math.sin(((i + 0.5) * 2 * Math.PI) / FACETS + off)]);
  const circle = (r: number, n = 28): Corner[] => Array.from({ length: n }, (_, i): Corner => [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI)]);
  kit.plate(shape(ring(corner)), 2.2, mirror, wheel, 0.2, 0);
  for (const z of [-0.98, 1.38]) kit.plate(shape(ring(corner - 0.22)), 0.2, steelDark, wheel, z, 0.03);
  kit.plate(shape(circle(0.75)), 0.4, orange, wheel, -1.2, 0.08);
  kit.bar('z', 0.24, 0.5, chrome, wheel, [0, 0, -1.4], 16);
  // One mirror is marked, so that the turning can be seen.
  kit.box([0.9, 0.5, 0.08], orange, wheel, [1.65, 0, -1.1], 0.03);
  const motor = piece('motor', [0, 0, 0]);
  kit.turned('z', [[1.7, 0], [1.7, 0.6], [2.3, 0.6], [2.3, 2], [2.6, 2.2], [6.4, 2.2], [6.8, 2], [6.8, 0]], steelDark, motor, [0, 0, 0], 40);
  for (let i = 0; i < 10; i++) kit.box([0.25, 0.12, 2.6], steel, motor, [2.2 * Math.cos((i / 10) * 2 * Math.PI), 2.2 * Math.sin((i / 10) * 2 * Math.PI), 4.5], 0, [0, 0, (i / 10) * 2 * Math.PI + Math.PI / 2]);
  kit.box([5.6, 5.6, 0.7], steel, motor, [0, 0, 7.3], 0.2);

  // --- lens and light sensor ------------------------------------------------------------------------------------------------------------------------
  const lens = piece('linse', [0, 2, -3]);
  const tilt = new Group();
  tilt.rotation.z = LOOK;
  lens.add(tilt);
  kit.turned('x', [[-0.75, 0], [-0.62, 1], [-0.3, 2], [0, 2.4], [0.3, 2], [0.62, 1], [0.75, 0]], palette.solid('#BFE0E2', 0.05, 0, { transparent: true, opacity: 0.55, clearcoat: 1, depthWrite: false }), tilt, [0, 0, 0], 40);
  kit.turned('x', [[-0.35, 2.3], [-0.35, 2.75], [0.35, 2.75], [0.35, 2.3], [-0.35, 2.3]], black, tilt, [0, 0, 0], 40);
  kit.box([0.6, 0.8, 5.2], black, tilt, [0, 0, 5.2], 0.1);
  const eye = piece('auge', [1.4, 1.2, -1]);
  const eyeTilt = new Group();
  eyeTilt.rotation.z = LOOK;
  eye.add(eyeTilt);
  kit.turned('x', [[0, 0], [0, 0.75], [0.15, 1.05], [1.1, 1.05], [1.1, 0]], steel, eyeTilt, [0, 0, 0], 32);
  kit.box([0.12, 0.9, 0.9], palette.solid('#3A2F63', 0.15, 0.2), eyeTilt, [-0.04, 0, 0], 0.02);
  kit.box([0.5, 2.6, 2.6], board, eyeTilt, [1.35, 0, 0.3], 0.05);
  kit.box([0.6, 0.7, 6], steelDark, eyeTilt, [1.7, 0, 4], 0.1);

  // --- computer ----------------------------------------------------------------------------------------------------------------------------------------
  const chips = piece('rechner', [0, 0, -3]);
  const B: P3 = [13, -15, 5.4];
  kit.box([10, 4, 0.35], board, chips, B, 0.06);
  kit.box([2.6, 2.6, 0.5], black, chips, [B[0] - 0.6, B[1], B[2] - 0.35], 0.06);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) kit.box([0.14, 0.4, 0.1], steel, chips, [B[0] - 1.6 + i * 0.29, B[1] + s * 1.45, B[2] - 0.25], 0);
  for (const [x, y, w, h] of [[-3.6, 0.9, 1.5, 1], [-3.6, -0.7, 1.5, 1], [2.7, 1, 1.6, 0.9]]) kit.box([w, h, 0.4], black, chips, [B[0] + x, B[1] + y, B[2] - 0.3], 0.05);
  for (let i = 0; i < 4; i++) kit.bar('z', 0.36, 0.9, i % 2 ? brass : steel, chips, [B[0] + 1.8 + i * 0.85, B[1] - 1, B[2] - 0.5], 16);
  for (const s of [-1, 1]) kit.bar('z', 0.25, 2, steelDark, chips, [B[0] + s * 4.5, B[1], wall - 1.4], 10);
  const wires = piece('kabel', [0, 0, 0]);
  const cable = (points: P3[], r = 0.2): void => void kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, r, 8), black, wires);
  const eyeBack: P3 = [EYE[0] + 1.6 * Math.cos(LOOK), EYE[1] + 1.6 * Math.sin(LOOK), 1];
  cable([eyeBack, [eyeBack[0] + 0.8, eyeBack[1] - 0.6, 2.5], [B[0] - 1.6, B[1] + 2.6, 5], [B[0] - 1.4, B[1] + 1.8, 5.2]]);
  cable([[B[0] + 3, B[1] + 1.8, 5.2], [16.6, -11, 5.6], [17.6, -5, 6.4], [17.8, -2.2, 6.8]]);
  cable([[LASER.x - 6.4, LASER.y, 0], [LASER.x - 7.4, LASER.y - 0.8, 2.5], [LASER.x - 6.5, -16.4, 6.6], [0, -16.9, 7.2], [B[0] - 5, B[1] - 1, 5.6]]);
  // Cable up to the screen.
  cable([[17.8, 0, 22.5], [17.8, 6, 24.4], [16.2, 11, BOARD.z + 1.4], [14, 16, BOARD.z + 1.3]], 0.25);

  const speaker = piece('lautsprecher', [0, 0, -2]);
  const HORN: P3 = [15.4, -5.6, 3.4];
  kit.turned('z', [[0.3, 0.9], [-0.9, 2], [-1.1, 2.3], [-1.1, 2.6], [-0.8, 2.6], [0.8, 1.4], [2, 1.4], [2, 0.9], [0.3, 0.9]], steelDark, speaker, HORN, 40);
  kit.box([1.2, 1.2, 3], steelDark, speaker, [HORN[0], HORN[1], 6.3], 0.1);
  const cone = piece('lautsprecher', [0, 0, -5]);
  kit.turned('z', [[0.2, 0], [0.2, 0.7], [-0.8, 2], [-1, 2.15], [-0.95, 2], [0, 0.7], [-0.5, 0.4], [-0.65, 0]], inner, cone, [0, 0, 0], 40);

  // --- rail with the cradle that holds the packet ----------------------------------------------------------------------------------------------------
  const rail = piece('schlitten', [0, 0, 0]);
  const RAIL: P2 = [1.6, 10.6];
  kit.bar('x', 0.4, 2 * X - 3, chrome, rail, [0, ...RAIL], 20);
  for (const s of [-1, 1]) kit.box([1.2, 2.4, 1.6], steelDark, rail, [s * (X - 1.8), 1.1, RAIL[1]], 0.15);
  const cradle = piece('schlitten', [0, 5.5, 0]);
  kit.box([2.6, 1.6, 1.8], orange, cradle, [0, ...RAIL], 0.25);
  const rack = new Group();
  rack.position.set(0, HIGH, 0);
  rack.rotation.x = LEAN;
  cradle.add(rack);
  const under = -PACK.deep / 2 - 0.2;
  for (const s of [-1, 1]) {
    kit.box([0.9, 0.3, 11], steelDark, rack, [s * 3.6, under, 5.4], 0.08);
    kit.box([0.9, 0.9, 0.25], steelDark, rack, [s * 3.6, under + 0.35, -0.16], 0.06);
  }
  kit.box([8, 0.3, 1.4], steelDark, rack, [0, under - 0.05, 9.4], 0.08);
  kit.rod([0, RAIL[0] + 0.6, RAIL[1]], [0, HIGH + under * Math.cos(LEAN) - 9.2 * Math.sin(LEAN) - 0.3, under * Math.sin(LEAN) + 9.2 * Math.cos(LEAN)], 0.5, steelDark, cradle, 16);

  // --- three packets ------------------------------------------------------------------------------------------------------------------------------------
  // Each stands around the middle of its stripes: x across, y towards its picture, z away from the stripes.
  const card = [palette.solid('#F2B632', 0.6), palette.solid('#3E9C86', 0.6), palette.solid('#8463B4', 0.6)];
  const packs = WARES.map((w, k) => {
    const g = piece('ware', [0, 6, 0]);
    const { wide, deep: d } = PACK;
    kit.box([wide, d, w.long], card[k], g, [0, 0, w.long / 2], 0.12);
    // Picture on the front, plain and without any name.
    const face = d / 2 + 0.02;
    kit.box([wide - 1.4, 0.06, w.long - 4], paper, g, [0, face, w.long / 2 + 0.6], 0.02);
    const z = w.long / 2 + 0.6;
    if (k === 0) {
      const slice = (r: number, h: number, m: MeshPhysicalMaterial): void => void kit.bar('y', r, 0.1, m, g, [0, face + h, z], 48);
      slice(3.1, 0.05, orange);
      slice(2.75, 0.09, paper);
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * 2 * Math.PI;
        kit.add(new BoxGeometry(1.7, 0.1, 0.95), orange, g, [1.6 * Math.cos(a), face + 0.12, z - 1.6 * Math.sin(a)], [0, a, 0]);
      }
    } else if (k === 1) {
      for (let i = 0; i < 5; i++) {
        const [cx, cz] = [-2.6 + (i % 2) * 2.7 + (i > 2 ? 1 : 0), z - 4.4 + i * 2.2];
        const curl = Array.from({ length: 41 }, (_, j) => new Vector3(cx + j * 0.075, face + 0.2 + 0.12 * Math.sin(j * 0.9), cz + 0.5 * Math.cos(j * 0.9)));
        kit.add(new TubeGeometry(new CatmullRomCurve3(curl), 90, 0.17, 6), card[0], g);
      }
    } else {
      const dough = palette.solid('#C98B4A', 0.8);
      for (const [cx, cz, r] of [[-1.5, -1.6, 1.9], [1.6, 1.2, 2.1]]) {
        kit.bar('y', r, 0.3, dough, g, [cx, face + 0.12, z + cz], 36);
        for (let i = 0; i < 9; i++) kit.bar('y', 0.22, 0.12, black, g, [cx + r * 0.72 * Math.sqrt((i + 0.4) / 9) * Math.cos(i * 2.4), face + 0.3, z + cz + r * 0.72 * Math.sqrt((i + 0.4) / 9) * Math.sin(i * 2.4)], 10);
      }
    }
    // Label with the stripes, on the bottom.
    const label = piece('streifen', [0, 6, 0]);
    kit.box([WIDE + 1.5, 4.9, 0.06], paper, label, [0, 0, -0.03], 0);
    [...w.code.matchAll(/1+/g)].forEach((m) => {
      const [i, n] = [m.index, m[0].length];
      const guard = i < 3 || i > 91 || (i > 44 && i < 50);
      kit.box([n * MODULE, guard ? 4.2 : 3.8, 0.03], ink, label, [WIDE / 2 - (i + n / 2) * MODULE, guard ? 0 : 0.2, -0.07], 0);
    });
    return { g, label };
  });

  // --- screen --------------------------------------------------------------------------------------------------------------------------------------------
  const screen = piece('bildschirm', [0, 3, 0]);
  const midY = (BOARD.low + BOARD.high) / 2;
  kit.box([2 * BOARD.x + 1.6, BOARD.high - BOARD.low + 1.6, 1.4], solidPale, screen, [0, midY, BOARD.z + 0.8], 0.35);
  kit.box([2 * BOARD.x, BOARD.high - BOARD.low, 0.2], palette.solid('#1C2A2E', 0.35), screen, [0, midY, BOARD.z], 0.05);
  for (const s of [-1, 1]) kit.box([1.6, BOARD.low, 1.2], steelDark, screen, [s * 11, BOARD.low / 2, BOARD.z + 0.9], 0.15);
  kit.box([HILLS.wide + 0.6, 0.1, 0.1], steel, screen, [0, HILLS.low - 0.1, BOARD.z - 0.15], 0);

  kit.bake();

  // --- everything that lives ------------------------------------------------------------------------------------------------------------------------------
  const lit = (color: string, opacity = 1, additive = false): MeshBasicMaterial => new MeshBasicMaterial({ color, transparent: opacity < 1 || additive, opacity, depthWrite: !(opacity < 1 || additive), blending: additive ? AdditiveBlending : NormalBlending, side: DoubleSide });
  // Hills and valleys.
  const hills = piece('kurve', [0, 3, 0]);
  const step1 = HILLS.wide / HILLS.count;
  const bars = new InstancedMesh(new BoxGeometry(step1 * 1.02, 1, 0.12).translate(0, 0.5, 0), palette.solid('#7FD6C2', 0.5, 0, { emissive: '#7FD6C2', emissiveIntensity: 0.5 }), HILLS.count);
  // Digits: the price on top, the number of the stripes below.
  const digits = piece('bildschirm', [0, 3, 0]);
  const numbers = piece('nummer', [0, 3, 0]);
  const strokes = (n: number, parent: Group, color: string): InstancedMesh => {
    const m = new InstancedMesh(new BoxGeometry(1, 1, 0.12), palette.solid(color, 0.5, 0, { emissive: color, emissiveIntensity: 0.6 }), n * 7);
    parent.add(m);
    return m;
  };
  const price = strokes(3, digits, '#F6EFD9');
  const number = strokes(13, numbers, '#F2B632');
  hills.add(bars);
  for (const m of [bars, price, number]) {
    m.userData.moves = true;
    m.frustumCulled = false;
  }
  const comma = new Mesh(new BoxGeometry(0.35, 0.7, 0.12), price.material);
  comma.position.set(1.35, 23.1, BOARD.z - 0.2);
  comma.userData.moves = true;
  digits.add(comma);
  const m4 = new Matrix4();
  /** Writes one digit; null leaves it dark. The left of the screen is +x. */
  const write = (mesh: InstancedMesh, k: number, digit: string | null, x: number, y: number, h: number): void => {
    const on = digit === null ? '0000000' : digit === '-' ? '0000001' : STROKES[Number(digit)];
    const [w, d] = [h * 0.5, h * 0.12];
    const places: [number, number, boolean][] = [[0, h, true], [-w / 2, h * 0.75, false], [-w / 2, h * 0.25, false], [0, 0, true], [w / 2, h * 0.25, false], [w / 2, h * 0.75, false], [0, h / 2, true]];
    places.forEach(([px, py, flat], i) => {
      if (on[i] === '1') m4.makeScale(flat ? w - d * 0.5 : d, flat ? d : h / 2 - d * 0.5, 1).setPosition(x + px, y + py, BOARD.z - 0.2);
      else m4.makeScale(0, 0, 0);
      mesh.setMatrixAt(k * 7 + i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Light: from the laser to the wheel, on to the packet, and what comes back.
  const RED = '#FF6A4D';
  const rays = piece('strahl', [0, 0, 0]);
  const ray = (r: number, opacity: number): Mesh => {
    const m = new Mesh(new BoxGeometry(1, r, r).translate(0.5, 0, 0), lit(RED, opacity, false));
    m.userData.moves = true;
    m.renderOrder = 8;
    rays.add(m);
    return m;
  };
  const [first, second] = [ray(0.2, 1), ray(0.2, 1)];
  const scatter = Array.from({ length: 6 }, () => ray(0.07, 0.6));
  const caught = [ray(0.12, 0.8), ray(0.12, 0.8), ray(0.12, 0.8), ray(0.12, 0.8)];
  const lay = (m: Mesh, [x0, y0]: P2, [x1, y1]: P2): void => {
    m.position.set(x0, y0, 0);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    m.scale.x = Math.max(0.001, Math.hypot(x1 - x0, y1 - y0));
  };
  // All the places the beam passes, as the eye sees it in reality.
  const fanShape = new BufferGeometry();
  const reach = (HIGH - LASER.y) / -LASER.y;
  fanShape.setAttribute('position', new BufferAttribute(new Float32Array([0, LASER.y, 0.05, -WINDOW * reach, HIGH, 0.05, WINDOW * reach, HIGH, 0.05]), 3));
  const fan = new Mesh(fanShape, lit(RED, 0.13));
  fan.userData.moves = true;
  fan.renderOrder = 7;
  rays.add(fan);
  const dot = glow(1.5, RED);
  dot.mesh.position.z = -0.35;
  dot.mesh.rotation.y = Math.PI;
  rays.add(dot.mesh);
  // Small lamp beside the glass: green when a number was read.
  const lamp = piece('lampe', [0, 2.2, 0]);
  const LAMP: P3 = [WINDOW + 2.6, 0.15, 4];
  const bulb = palette.solid('#4C6B58', 0.3, 0, { clearcoat: 1, emissive: '#4FE08A', emissiveIntensity: 0 });
  const knob = kit.turned('y', [[-0.2, 0], [-0.2, 1], [0.1, 1], [0.35, 0.8], [0.5, 0.4], [0.55, 0]], bulb, lamp, LAMP, 28);
  knob.userData.moves = true;

  let state = start;
  let rider: Till | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;

  const pose = (k: number, u: number, x: number): void => {
    // Between its place on the counter (0) and the cradle (1), in a bow.
    const { g, label } = packs[k];
    const [sx, , sz] = SHELF[k];
    const v = smooth(0, 1, u);
    for (const q of [g, label]) {
      kit.put(q, mix(sx, x, v), mix(0.08, HIGH, v) + 9 * Math.sin(Math.PI * v), mix(sz, 0, v));
      q.rotation.x = mix(-Math.PI / 2, LEAN, v);
    }
  };

  function arrange(): void {
    for (const g of [desk, edgeNear, pane, paneNear, stand, chips, wires, speaker, rail, screen, hills, digits, numbers, rays, lamp]) kit.put(g, 0, 0);
    // Pulled apart, the front folds down like a flap around its lower edge.
    const fold = (-phases.apart * Math.PI) / 2;
    kit.put(deskNear, 0, floor - floor * Math.cos(fold) + front * Math.sin(fold), front - floor * Math.sin(fold) - front * Math.cos(fold));
    deskNear.rotation.x = fold;
    for (const g of [laser, laserNear]) kit.put(g, 0, LASER.y);
    kit.put(motor, WHEEL.x, WHEEL.y);
    kit.put(wheel, WHEEL.x, WHEEL.y, 0, state.turn);
    kit.put(lens, LENS[0], LENS[1]);
    kit.put(eye, EYE[0], EYE[1]);
    const shake = state.beep > 0 ? 0.12 * Math.sin(state.beep * 260) : 0;
    kit.put(cone, HORN[0], HORN[1], HORN[2] + shake);
    const { place, change } = state;
    kit.put(cradle, place, 0);
    packs.forEach((_, k) => {
      const u = k === state.ware ? smooth(0.45, 1, change) : k === state.last && change < 1 ? 1 - smooth(0, 0.55, change) : 0;
      pose(k, u, place);
    });
    ink.color.copy(state.orange ? ORANGE : INK);

    // The light.
    const { beam, lit: shining } = state;
    const shows = shining && phases.apart < 0.05;
    rays.visible = shows;
    if (shows) {
      const { back } = state;
      const hits = beam.out && Math.abs(beam.spot - place) < PACK.wide / 2;
      const from: P2 = [beam.x, LASER.y];
      lay(first, [LASER.x - 1.1, LASER.y], from);
      // What misses the glass ends on the counter or the floor.
      const far = beam.out ? (hits ? HIGH : HIGH + 5) : beam.dy > 0.05 ? Math.min(-1.4, LASER.y + (beam.dy / Math.abs(beam.dx || 1e-6)) * (beam.dx > 0 ? 18.7 - beam.x : beam.x + 18.7)) : LASER.y;
      const end: P2 = beam.dy > 0.05 ? [beam.x + ((far - LASER.y) * beam.dx) / beam.dy, far] : [Math.sign(beam.dx) * 18.7, LASER.y];
      lay(second, from, end);
      const spot: P2 = [beam.spot, HIGH];
      scatter.forEach((m, i) => {
        m.visible = hits;
        const a = (-90 + (i - 2.5) * 24) * DEG;
        lay(m, spot, [spot[0] + 4 * back * Math.cos(a), spot[1] + 4 * back * Math.sin(a)]);
        (m.material as MeshBasicMaterial).opacity = 0.7 * back;
      });
      caught.forEach((m, i) => {
        m.visible = hits && back > 0.01;
        const s = i % 2 ? 1 : -1;
        const rim: P2 = [LENS[0] - s * 1.9 * Math.sin(LOOK), LENS[1] + s * 1.9 * Math.cos(LOOK)];
        if (i < 2) lay(m, spot, rim);
        else lay(m, rim, [EYE[0], EYE[1]]);
        (m.material as MeshBasicMaterial).opacity = 0.85 * back;
      });
      dot.mesh.visible = hits;
      dot.mesh.position.x = spot[0];
      dot.mesh.position.y = spot[1];
      dot.set(0.25 + 0.75 * back);
      fan.visible = state.motor && state.hand === null && riding === null;
    }

    // The screen.
    const per = (BINS * HILLS.half) / SIDE / HILLS.count;
    const first1 = (BINS * (1 - HILLS.half / SIDE)) / 2;
    for (let i = 0; i < HILLS.count; i++) {
      let sum = 0;
      const n = Math.ceil(per);
      for (let j = 0; j < n; j++) sum += state.curve[Math.min(BINS - 1, Math.floor(first1 + i * per + j))];
      m4.makeScale(1, Math.max(0.02, (sum / n) * HILLS.tall), 1).setPosition((i + 0.5) * step1 - HILLS.wide / 2, HILLS.low, BOARD.z - 0.2);
      bars.setMatrixAt(i, m4);
    }
    bars.instanceMatrix.needsUpdate = true;
    const cents = state.price === null ? null : String(state.price).padStart(3, '0');
    [2.8, -0.2, -2.4].forEach((x, i) => write(price, i, cents ? cents[i] : '-', x, 23.1, 2.5));
    for (let i = 0; i < 13; i++) write(number, i, state.number ? state.number[i] : null, 14.4 - i * 2.4, 14.6, 1.7);
    comma.visible = cents !== null;
    bulb.emissiveIntensity = state.number ? 1.1 : 0;
    kit.setPhases(phases);
    // Small edges beside the flap would only stand in the way.
    if (phases.apart > 0.02) edgeNear.visible = false;
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    state.step(dt);
    if (state.calm) {
      if (rested) return false;
      rested = true;
    } else rested = false;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride: with the light, from the laser to the price ---------------------------------------------------------------------------------------------
  /** Wheel angle at which the light falls on a broad white gap near the middle. */
  const gap = (() => {
    let [best, wide] = [0, 0];
    for (const m of WARES[0].code.matchAll(/0+/g)) {
      const u = WIDE / 2 - (m.index + m[0].length / 2) * MODULE;
      if (m[0].length > wide && u > -2 && u < 1) [best, wide] = [u, m[0].length];
    }
    let turn = 120 * DEG;
    while (beamAt(turn).spot > best) turn += 0.01 * DEG;
    return { turn, u: best };
  })();
  function pathAt(s: number, target: Vector3): Vector3 {
    const b = beamAt(gap.turn);
    const line: [number, P3][] = [
      [0, [LASER.x - 1.4, LASER.y, -0.6]],
      [0.2, [b.x, LASER.y, -0.6]],
      [0.36, [b.x + (-LASER.y * b.dx) / b.dy, 0, -0.6]],
      [0.46, [gap.u, HIGH - 0.3, -0.7]],
      [0.6, [gap.u, HIGH - 0.3, -0.7]],
      [0.7, [LENS[0], LENS[1], -0.6]],
      [0.76, [EYE[0], EYE[1], -0.8]],
      [0.88, [B[0] - 0.6, B[1], B[2] - 1.4]],
      [0.92, [18.4, -4, 3]],
      [0.95, [18.4, 8, 14]],
      [1, [6.4, 24.4, BOARD.z - 1]],
    ];
    let i = 0;
    while (i < line.length - 2 && s > line[i + 1][0]) i++;
    const u = clamp((s - line[i][0]) / (line[i + 1][0] - line[i][0]));
    const [p, q] = [line[i][1], line[i + 1][1]];
    return target.set(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u)).multiplyScalar(SCALE).add(root.position);
  }

  const S = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [2.2, 3.4, -8],
      target: [S(5), S(24), S(6)],
      size: [S(60), S(57)],
      cutZoom: -0.08,
      cutShift: [S(-2.5), S(0.5), S(-2)],
      apartZoom: 0.15,
      apartShift: [0, S(-1), S(-8)],
    },
    footprint: [S(32), S(20)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      state.motor = value;
      if (!value) state.hand = null;
      rested = false;
    },
    input(control, value) {
      if (control === 'ware') state.goal = clamp(value);
      if (control === 'naechste' && value) state.next();
      if (control === 'spiegel') state.hand = Number.isNaN(value) ? null : -value * 2 * Math.PI;
      rested = false;
    },
    value: (control) => (control === 'ware' ? state.goal : control === 'spiegel' ? -state.turn / (2 * Math.PI) : 0),
    step,
    setExperiment(value) {
      state.orange = value;
      state.clear();
      if (value) state.goal = 0.5;
      rested = false;
    },
    sound(): Sound {
      return { tones: [{ hz: BEEP.hz, power: riding === null && state.beep > 0 ? 0.8 : 0 }], hiss: 0 };
    },
    pathAt: (s, target) => pathAt(clamp(s), target),
    ride(s) {
      if (s === null) state = start;
      else {
        rider ??= new Till();
        state = rider;
        state.motor = true;
        state.slide = state.goal = 0.5;
        state.turn = gap.turn;
        state.beam = beamAt(gap.turn);
        // The hills up to where the light is, all of them once the number is known.
        const all = s > 0.8;
        for (let i = 0; i < BINS; i++) {
          const u = ((i + 0.5) / BINS) * 2 * SIDE - SIDE;
          state.curve[i] = all && Math.abs(u) < PACK.wide / 2 ? curveAt(u) : 0;
        }
        state.number = s > 0.86 ? WARES[0].number : null;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}

/** What the light sensor sees of the first packet when it lies in the middle. */
function curveAt(u: number): number {
  const at = (WIDE / 2 - u) / MODULE;
  if (at < -10 || at > 105) return BACK.box;
  return WARES[0].code[Math.floor(at)] === '1' ? BACK.black : BACK.paper;
}
