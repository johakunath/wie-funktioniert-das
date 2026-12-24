import { CatmullRomCurve3, Color, InstancedMesh, Matrix4, Path, Quaternion, Shape, SphereGeometry, TubeGeometry, Vector3, type ShaderMaterial } from 'three';
import { Hose, Track, inset, line, outline, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BIN, LEAN, MANY, REACH, RUG, SOCK, TUBE, feed, heap, parked, step as advance, tip, type Cleaner, type Grain } from './motion';

const SCALE = 5; // one metre in the hall
const JOINT = 0.062; // height of the joint above the floor
const AXIS: P2 = [0.478, 0.172]; // middle of the fan
const WHEEL_R = 0.062;
const IN_Z = 0.044; // the air comes in on the far side of the bin
const LEAVES = 5.35; // where the air leaves the round wall, as an angle
const HALF = 0.115; // half width of the body
const BODY: Corner[] = [[0.258, 0.05, 0.012], [0.645, 0.05, 0.03], [0.645, 0.255, 0.05], [0.6, 0.3, 0.05], [0.258, 0.3, 0.012]];

/** Canister vacuum cleaner without a bag, metres. The nozzle is on the right, the motor on the left. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#2F8C7E', 0.35, 0, { side: 2, clearcoat: 0.6 });
  const dark = palette.shell('#3C474B', 0.55, 0, { side: 2 });
  const tubeMetal = palette.shell('#C4CACC', 0.22, 0.85, { side: 2 });
  const grey = palette.shell('#A9B3B4', 0.5, 0, { side: 2 });
  const hoseSkin = palette.early(palette.shell('#4A5558', 0.6, 0));
  const clear = palette.solid('#CFE3E4', 0.08, 0, { transparent: true, opacity: 0.24, side: 2, depthWrite: false });
  const filling = palette.solid('#5E6B6F', 0.7, 0, { side: 2 });
  const sieve = palette.solid('#8E999B', 0.4, 0.6, { side: 2 });
  const hole = palette.solid('#30393C', 0.8);
  const paper = palette.solid('#F2EFE4', 0.9, 0, { side: 2 });
  const yellow = palette.solid('#F0B429', 0.35, 0, { clearcoat: 0.4 });
  const copper = palette.solid('#B87345', 0.38, 0.7, { side: 2 });
  const rubber = palette.solid('#2B3336', 0.85);
  const wool = palette.solid('#C9B79C', 0.95);
  const woolDark = palette.solid('#A8906E', 0.95);
  const floor = palette.solid('#8F6F4E', 0.6);
  const stripeA = palette.solid('#E9E2CF', 0.95);
  const stripeB = palette.solid('#3F7F93', 0.95);

  // --- floor and rug -------------------------------------------------------------------------------------------------------
  const ground = kit.piece(null, [0, -0.1, 0]);
  for (let k = 0; k < 5; k++) kit.box([1.58, 0.02, 0.105], floor, ground, [-0.08, 0, -0.21 + k * 0.107], 0.002);
  const rug = kit.piece('teppich', [0, -0.05, 0]);
  kit.box([0.62, 0.012, 0.36], wool, rug, [-0.53, 0.0165, 0.005], 0.004);
  for (const z of [-0.12, -0.06, 0.07, 0.13]) kit.box([0.58, 0.002, 0.014], woolDark, rug, [-0.53, 0.023, z], 0);
  for (let k = 0; k < 34; k++) for (const side of [-1, 1]) kit.box([0.022, 0.004, 0.004], wool, rug, [-0.53 + side * 0.32, 0.014, -0.165 + k * 0.0103], 0.001);

  // --- nozzle: a wide mouth, cut across --------------------------------------------------------------------------------------
  const head = kit.piece('duese', [0, 0.02, 0]);
  const headNear = kit.piece('duese', [0, 0.02, 0]);
  const wide = 0.125;
  const left: Corner[] = [[0.013, 0.012], [0.05, 0.012], [0.056, 0.02], [0.05, 0.042], [0.022, 0.054], [0.018, 0.054], [0.018, 0.042], [0.013, 0.03]];
  const right = left.map(([x, y]): Corner => [-x, y]).reverse();
  for (const side of [left, right]) {
    kit.plate(shape(side), wide, dark, head, wide / 2, 0);
    kit.plate(shape(side), wide, dark, headNear, -wide / 2, 0);
    kit.face(shape(side), cut, head, -0.0005);
    kit.face(shape(inset(side, 0.0035)), filling, head, -0.0009);
  }
  for (const group of [head, headNear]) {
    const s = group === head ? 1 : -1;
    kit.box([0.1, 0.034, 0.006], dark, group, [0, 0.03, s * wide], 0.002);
    // Brushes on both sides of the mouth.
    for (const x of [-0.024, 0.024]) kit.box([0.008, 0.007, wide - 0.004], rubber, group, [x, 0.0095, (s * wide) / 2], 0.001);
    kit.box([0.036, 0.004, 0.08], dark, group, [0, 0.044, s * 0.085], 0.001);
  }
  kit.lid(headNear, [0, 0, -0.16]);
  const joint = kit.piece('duese', [0.02, 0.05, 0]);
  const jointNear = kit.piece('duese', [0.02, 0.05, 0]);
  kit.halves([[-0.014, 0.0205], [-0.006, 0.0275], [0.03, 0.0275], [0.046, 0.0225], [0.046, 0.0195], [-0.014, 0.0175]], dark, joint, jointNear, cut, 28, 'y');
  kit.lid(jointNear, [0, 0, -0.16]);

  // --- tube with handle -------------------------------------------------------------------------------------------------------
  const lean = -Math.atan2(LEAN[0], LEAN[1]);
  const tube = kit.piece('rohr', [0.05, 0.14, 0]);
  const tubeNear = kit.piece('rohr', [0.05, 0.14, 0]);
  kit.halves([[0.03, 0.0175], [0.03, 0.0195], [0.36, 0.0195], [0.36, 0.0215], [0.4, 0.0215], [0.4, 0.0195], [TUBE - 0.1, 0.0195], [TUBE - 0.1, 0.0175]], tubeMetal, tube, tubeNear, cut, 30, 'y');
  kit.lid(tubeNear, [0, 0, -0.16]);
  const handle = kit.piece('griff', [0.1, 0.26, 0]);
  const handleNear = kit.piece('griff', [0.1, 0.26, 0]);
  kit.halves([[TUBE - 0.12, 0.0197], [TUBE - 0.12, 0.024], [TUBE - 0.1, 0.0265], [TUBE - 0.02, 0.0255], [TUBE, 0.024], [TUBE, 0.0175], [TUBE - 0.1, 0.0175], [TUBE - 0.1, 0.0197]], dark, handle, handleNear, cut, 30, 'y');
  kit.lid(handleNear, [0, 0, -0.16]);
  const grip = new CatmullRomCurve3([[-0.024, TUBE - 0.11, 0], [-0.062, TUBE - 0.085, 0], [-0.068, TUBE - 0.045, 0], [-0.05, TUBE - 0.012, 0], [-0.022, TUBE - 0.012, 0]].map((p) => new Vector3(...(p as P3))));
  kit.add(new TubeGeometry(grip, 30, 0.0095, 12), dark, handle);

  const sock = kit.piece('socke', [0.05, 0.14, -0.2]);
  for (let k = 0; k < 7; k++) kit.turned('y', [[k * 0.013 - 0.045, 0.0145], [k * 0.013 - 0.0385, 0.0168], [k * 0.013 - 0.032, 0.0145]], k % 2 ? stripeA : stripeB, sock, [0, SOCK + 0.05, 0], 24);
  kit.ball(0.0155, stripeB, sock, [0, SOCK + 0.006, 0], [1, 0.8, 1]);
  kit.ball(0.0155, stripeA, sock, [0, SOCK + 0.1, 0], [1, 0.9, 1]);

  // --- hose ------------------------------------------------------------------------------------------------------------------
  const hose = new Hose(kit, 'schlauch', 0.021, hoseSkin, ['#A9CFC8', '#5DA398'], kit.piece(null, [0, 0.36, 0]), 84, 4);
  hose.group.children[1].visible = false;
  const layHose = (nozzle: number): void => {
    const [hx, hy] = [nozzle + LEAN[0] * TUBE, JOINT + LEAN[1] * TUBE];
    const end: P3 = [BIN.x - 0.06, BIN.top - 0.012, IN_Z];
    const mid = (hx + end[0]) / 2;
    hose.lay([[hx - LEAN[0] * 0.012, hy - LEAN[1] * 0.012, 0], [hx + LEAN[0] * 0.05, hy + LEAN[1] * 0.045, 0], [mix(hx, mid, 0.62) + 0.01, hy + 0.075, 0.01], [mix(mid, end[0], 0.45), hy - 0.02, 0.03], [end[0] - 0.085, end[1] + 0.09, IN_Z], [end[0] - 0.05, end[1] + 0.012, IN_Z], end]);
  };

  // --- bin with the whirl ----------------------------------------------------------------------------------------------------
  const bin = kit.piece('behaelter', [-0.02, 0, -0.12]);
  const binNear = kit.piece('behaelter', [-0.02, 0, -0.12]);
  const [wallIn, wallOut] = [BIN.r + 0.006, BIN.r + 0.01];
  kit.halves([[0.078, wallIn], [0.078, wallOut], [0.335, wallOut], [0.335, wallIn]], clear, bin, binNear, null, 48, 'y');
  // Its near half is as clear as the far one. Once cut open it is simply gone.
  const binEdge = kit.piece('behaelter', [-0.02, 0, -0.12]);
  for (const s of [-1, 1]) kit.face(shape([[s * wallIn, 0.078], [s * wallOut, 0.078], [s * wallOut, 0.335], [s * wallIn, 0.335]]), cut, binEdge);
  const bottom = kit.piece('behaelter', [-0.02, -0.03, -0.12]);
  kit.turned('y', [[0.062, 0], [0.062, wallOut + 0.004], [0.08, wallOut + 0.004], [0.08, 0]], grey, bottom, [0, 0, 0], 48);
  kit.box([0.03, 0.02, 0.03], yellow, bottom, [-wallOut - 0.006, 0.074, 0], 0.004);
  const core = kit.piece('sieb', [-0.02, 0.09, -0.12]);
  const coreNear = kit.piece('sieb', [-0.02, 0.09, -0.12]);
  kit.halves([[0.19, 0.029], [0.19, 0.032], [0.335, 0.032], [0.335, 0.029]], sieve, core, coreNear, cut, 36, 'y');
  kit.halves([[0.178, 0.03], [0.165, 0.046], [0.168, 0.048], [0.192, 0.033], [0.192, 0.0]], grey, core, coreNear, cut, 36, 'y');
  const dots = new InstancedMesh(new SphereGeometry(0.0026, 8, 6), hole, 14 * 10);
  const place = new Matrix4();
  for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) {
    const a = ((i + (j % 2) / 2) / 14) * Math.PI;
    dots.setMatrixAt(i * 10 + j, place.makeTranslation(Math.cos(a) * 0.0318, 0.2 + j * 0.0125, Math.sin(a) * 0.0318));
  }
  core.add(dots);
  kit.lid(coreNear, [0, 0, -0.2]);
  const cap = kit.piece('deckel', [-0.02, 0.17, 0]);
  const capNear = kit.piece('deckel', [-0.02, 0.17, 0]);
  // The way over the bin to the filter, cut lengthwise.
  const roof: Corner[] = [[-0.086, 0.335], [-0.086, 0.372, 0.02], [-0.05, 0.395, 0.02], [0.15, 0.395, 0.03], [0.17, 0.36, 0.02], [0.17, 0.302], [0.162, 0.302], [0.162, 0.358, 0.02], [0.142, 0.386, 0.03], [-0.05, 0.386, 0.015], [-0.078, 0.367, 0.015], [-0.078, 0.343], [-0.03, 0.343], [-0.03, 0.335]];
  const sill: Corner[] = [[0.03, 0.335], [0.03, 0.343], [0.094, 0.343], [0.094, 0.302], [0.086, 0.302], [0.086, 0.335]];
  for (const [group, s] of [[cap, 1], [capNear, -1]] as const) {
    for (const corners of [roof, sill]) kit.plate(shape(corners), 0.05, paint, group, s * 0.025, 0);
    kit.turned('y', [[0.335, 0], [0.335, wallOut + 0.004], [0.352, wallOut + 0.004], [0.368, wallOut - 0.012], [0.368, 0.05]], paint, group, [0, 0, 0], 30, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    kit.plate(shape([[-0.05, 0.345], [-0.05, 0.395, 0.02], [0.15, 0.395, 0.03], [0.17, 0.36, 0.02], [0.17, 0.302], [0.09, 0.302], [0.09, 0.345]]), 0.008, paint, group, s * 0.054, 0.002);
  }
  for (const corners of [roof, sill]) kit.face(shape(corners), cut, cap, -0.0005);
  kit.lid(capNear, [0, 0, -0.2]);
  // Where the hose goes in: on the far side, so that the air has to run in a circle.
  kit.turned('x', [[-0.076, 0.0215], [-0.076, 0.027], [-0.04, 0.027], [-0.04, 0.0215]], dark, bin, [0, BIN.top - 0.012, IN_Z], 28);

  // --- body --------------------------------------------------------------------------------------------------------------------
  const body = kit.piece('gehaeuse', [0.2, 0.26, 0.1]);
  const bodyNear = kit.piece('gehaeuse', [0.2, 0.26, 0.1]);
  const skinWall = 0.006;
  const smaller: Corner[] = [[0.264, 0.056, 0.008], [0.639, 0.056, 0.026], [0.639, 0.2525, 0.045], [0.5975, 0.294, 0.046], [0.264, 0.294, 0.008]];
  const band = (): Shape => {
    const s = shape(BODY);
    s.holes.push(outline(smaller, new Path()));
    return s;
  };
  // An opening for the air from above, and slots for the air that leaves.
  kit.plate(band(), HALF, paint, body, HALF / 2, 0);
  kit.plate(shape(BODY), skinWall, paint, body, HALF, 0.002);
  kit.plate(band(), HALF, paint, bodyNear, -HALF / 2, 0);
  kit.plate(shape(BODY), skinWall, paint, bodyNear, -HALF, 0.002);
  kit.face(band(), cut, body, -0.0006);
  for (let k = 0; k < 6; k++) for (const s of [1, -1]) kit.box([0.004, 0.006, 0.07], black, s > 0 ? body : bodyNear, [0.6455, 0.15 + k * 0.013, s * 0.045], 0.001);
  for (const [group, s] of [[body, 1], [bodyNear, -1]] as const) {
    kit.box([0.37, 0.022, 0.008], dark, group, [0.45, 0.076, s * (HALF + 0.004)], 0.003);
    for (let k = 0; k < 5; k++) kit.box([0.05, 0.004, 0.003], black, group, [0.59 - k * 0.002, 0.16 + k * 0.012, s * (HALF + 0.003)], 0.001);
  }
  kit.box([0.16, 0.012, 0.03], dark, body, [0.45, 0.33, 0], 0.005);
  for (const x of [0.38, 0.52]) kit.box([0.016, 0.04, 0.028], dark, body, [x, 0.312, 0], 0.004);
  kit.bar('y', 0.017, 0.008, yellow, body, [0.45, 0.301, 0.07], 28);
  kit.lid(bodyNear, [0, 0, -0.26]);
  // Partitions: they lead the air through the filter and into the middle of the fan.
  const walls: Corner[][] = [
    [[0.345, 0.262], [0.345, 0.294], [0.351, 0.294], [0.351, 0.262]],
    [[0.345, 0.056], [0.345, 0.08], [0.351, 0.08], [0.351, 0.056]],
  ];
  for (const corners of walls) {
    kit.plate(shape(corners), HALF - 0.004, grey, body, HALF / 2, 0);
    kit.face(shape(corners), cut, body, -0.0006);
  }

  const filter = kit.piece('filter', [0.2, 0.58, 0]);
  const pleats: Corner[] = [];
  const FOLDS = 11;
  for (let k = 0; k <= FOLDS * 2; k++) pleats.push([k % 2 ? 0.368 : 0.33, 0.086 + (k / (FOLDS * 2)) * 0.17]);
  for (let k = FOLDS * 2; k >= 0; k--) pleats.push([(k % 2 ? 0.368 : 0.33) + 0.0035, 0.086 + (k / (FOLDS * 2)) * 0.17 + 0.0005]);
  kit.plate(shape(pleats), HALF - 0.01, paper, filter, HALF / 2 - 0.003, 0);
  const filterNear = kit.piece('filter', [0.2, 0.58, 0]);
  kit.plate(shape(pleats), HALF - 0.01, paper, filterNear, -HALF / 2 + 0.003, 0);
  for (const y of [0.081, 0.261]) {
    kit.box([0.044, 0.007, HALF - 0.008], yellow, filter, [0.35, y, HALF / 2 - 0.003], 0.001);
    kit.box([0.044, 0.007, HALF - 0.008], yellow, filterNear, [0.35, y, -HALF / 2 + 0.003], 0.001);
  }
  kit.lid(filterNear, [0, 0, -0.26]);

  // --- fan and motor -------------------------------------------------------------------------------------------------------------
  const snail = kit.piece('gehaeuse', [0.2, 0.26, 0.1]);
  const curl = (off: number): P2[] => Array.from({ length: 41 }, (_, k) => {
    const t = k / 40;
    const a = 0.75 + t * (LEAVES - 0.75);
    const r = WHEEL_R + 0.006 + 0.03 * t + off;
    return [AXIS[0] + Math.cos(a) * r, AXIS[1] + Math.sin(a) * r];
  });
  const [inn, out] = [curl(0), curl(0.005)];
  // At its end the wall runs straight on to the slots.
  const tail = (p: P2[]): P2[] => {
    const [x, y] = p[p.length - 1];
    return [...p, [0.638, y - ((0.638 - x) * Math.cos(LEAVES)) / Math.sin(LEAVES)]];
  };
  const curlShape = new Shape();
  tail(inn).forEach(([x, y], i) => (i ? curlShape.lineTo(x, y) : curlShape.moveTo(x, y)));
  tail(out).reverse().forEach(([x, y]) => curlShape.lineTo(x, y));
  curlShape.closePath();
  kit.plate(curlShape, 0.03, grey, snail, 0.013, 0);
  kit.face(curlShape, cut, snail, -0.0025);
  const wheel = kit.piece('geblaeserad', [-0.02, 0, -0.3]);
  kit.bar('z', WHEEL_R, 0.003, yellow, wheel, [0, 0, 0.014], 48);
  kit.turned('z', [[-0.012, 0], [-0.01, 0.007], [0.012, 0.016], [0.0125, 0]], yellow, wheel, [0, 0, 0], 28);
  for (let k = 0; k < 9; k++) {
    const blade: Corner[] = [];
    const edge: Corner[] = [];
    for (let j = 0; j <= 8; j++) {
      const r = mix(0.02, WHEEL_R - 0.001, j / 8);
      const a = (k / 9) * Math.PI * 2 - 1.25 * (j / 8) ** 1.1;
      blade.push([Math.cos(a) * r, Math.sin(a) * r]);
      edge.unshift([Math.cos(a) * r - Math.sin(a) * 0.0022, Math.sin(a) * r + Math.cos(a) * 0.0022]);
    }
    kit.plate(shape([...blade, ...edge]), 0.017, yellow, wheel, 0.004, 0);
  }
  const motor = kit.piece('motor', [0.17, 0, -0.1]);
  const [mx, my] = AXIS;
  kit.turned('z', [[0.03, 0.01], [0.03, 0.045], [0.034, 0.048], [0.096, 0.048], [0.1, 0.04], [0.1, 0]], steelDark, motor, [mx, my, 0], 40);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    kit.box([0.012, 0.006, 0.05], copper, motor, [mx + Math.cos(a) * 0.046, my + Math.sin(a) * 0.046, 0.065], 0.002, [0, 0, a]);
  }
  for (const s of [-1, 1]) kit.box([0.02, 0.012, 0.02], black, motor, [mx + s * 0.05, my, 0.088], 0.002);
  const shaft = kit.piece('motor', [0.17, 0, -0.24]);
  kit.bar('z', 0.0045, 0.07, chrome, shaft, [0, 0, 0.03], 16);
  kit.bar('z', 0.007, 0.004, steel, shaft, [0, 0, -0.0135], 6);

  // --- wheels, cable ----------------------------------------------------------------------------------------------------------------
  const wheelFar = kit.piece('raeder', [0.32, -0.02, 0.24]);
  const wheelNear = kit.piece('raeder', [0.32, -0.02, 0]);
  for (const [group, z] of [[wheelFar, HALF + 0.02], [wheelNear, -HALF - 0.02]] as const) {
    kit.turned('z', [[-0.014, 0], [-0.014, 0.05], [-0.012, 0.062], [0.012, 0.062], [0.014, 0.05], [0.014, 0]], dark, group, [0.555, 0.072, z], 40);
    kit.turned('z', [[-0.009, 0.0615], [-0.006, 0.0655], [0.006, 0.0655], [0.009, 0.0615]], dark, group, [0.555, 0.072, z], 40);
    kit.bar('z', 0.026, 0.034, paint, group, [0.555, 0.072, z], 28);
  }
  kit.lid(wheelNear, [0, 0, -0.3]);
  const caster = kit.piece('raeder', [-0.02, -0.05, 0]);
  kit.box([0.1, 0.012, 0.09], dark, caster, [0.2, 0.056, 0.02], 0.004);
  for (const z of [-0.018, 0.058]) kit.bar('z', 0.02, 0.014, dark, caster, [0.2, 0.031, z], 28);
  const cable = kit.piece('kabel', [0.2, 0, 0.1]);
  const cord = new CatmullRomCurve3([[0.64, 0.075, 0.07], [0.68, 0.07, 0.075], [0.7, 0.03, 0.1], [0.68, 0.014, 0.16], [0.6, 0.014, 0.21], [0.5, 0.014, 0.2], [0.4, 0.014, 0.21]].map((p) => new Vector3(...(p as P3))));
  kit.add(new TubeGeometry(cord, 60, 0.0036, 8), rubber, cable);
  kit.box([0.05, 0.02, 0.026], rubber, cable, [0.375, 0.02, 0.21], 0.006);
  for (const z of [0.201, 0.219]) kit.bar('x', 0.0024, 0.03, chrome, cable, [0.338, 0.02, z], 10);

  // --- dirt ----------------------------------------------------------------------------------------------------------------------------
  const looks = [
    { part: 'fussel', colour: '#8D9496', geometry: new SphereGeometry(1, 8, 6), size: [0.0105, 0.006, 0.0085] },
    { part: 'kruemel', colour: '#B9793A', geometry: new SphereGeometry(1, 6, 4), size: [0.0062, 0.005, 0.0055] },
    { part: 'perlen', colour: '#E0483B', geometry: new SphereGeometry(1, 12, 9), size: [0.0062, 0.0062, 0.0062] },
  ] as const;
  const dirt = looks.map(({ part, geometry, size, colour }, kind) => {
    const material = palette.solid(kind === 2 ? '#FFFFFF' : colour, kind === 2 ? 0.25 : 0.95);
    const mesh = new InstancedMesh(geometry.scale(size[0], size[1], size[2]), material, MANY[kind]);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    if (kind === 2) for (let i = 0; i < MANY[2]; i++) mesh.setColorAt(i, new Color(['#F0B429', '#2E7FB8', '#6A4C93', '#E9E2CF'][i % 4]));
    const group = kit.piece(part, [0, 0, 0]);
    group.add(mesh);
    return mesh;
  });

  // --- the way of the air ------------------------------------------------------------------------------------------------------------------
  const NEAR = -0.004;
  let nozzleAt = parked().nozzle;
  const alongTube = (s: number, v: Vector3): Vector3 => v.set(nozzleAt + LEAN[0] * s, JOINT + LEAN[1] * s, 0);
  const TURNS = 3.25;
  const helix = (t: number, v: Vector3): Vector3 => {
    const a = Math.PI / 2 - t * TURNS * Math.PI * 2;
    return v.set(BIN.x + Math.cos(a) * BIN.r * 0.93, mix(BIN.top, 0.15, t), Math.sin(a) * BIN.r * 0.93);
  };
  const back = helix(1, new Vector3());
  const lengths = { tube: TUBE - 0.02, hose: 0.62, whirl: TURNS * 2 * Math.PI * BIN.r };
  const steps: [number, (t: number, v: Vector3) => Vector3][] = [
    [0.11, (t, v) => v.set(nozzleAt + mix(0.1, 0, smooth(0, 0.85, t)), mix(RUG + 0.004, 0.05, smooth(0.6, 1, t)), 0)],
    [lengths.tube, (t, v) => alongTube(t * lengths.tube, v)],
    [lengths.hose, (t, v) => hose.point(t, v)],
    [lengths.whirl, helix],
    [0.07, (t, v) => v.set(mix(back.x, BIN.x, smooth(0, 1, t)), mix(back.y, 0.205, t), mix(back.z, NEAR, t))],
    [0.16, line([BIN.x, 0.205, NEAR], [BIN.x, 0.364, NEAR])],
    [0.12, line([BIN.x, 0.364, NEAR], [BIN.x + 0.127, 0.364, NEAR])],
    [0.09, line([BIN.x + 0.127, 0.364, NEAR], [0.299, 0.275, NEAR])],
    [0.08, line([0.299, 0.275, NEAR], [0.31, 0.19, NEAR])],
    [0.08, line([0.31, 0.19, NEAR], [0.39, 0.175, NEAR])],
    [0.085, (t, v) => v.set(mix(0.39, AXIS[0], t), AXIS[1], mix(NEAR, -0.022, Math.sin((t * Math.PI) / 2)))],
    [0.16, (t, v) => {
      const a = Math.PI + t * 4.6;
      const r = mix(0.004, WHEEL_R + 0.008, t);
      return v.set(AXIS[0] + Math.cos(a) * r, AXIS[1] + Math.sin(a) * r, mix(-0.022, -0.004, smooth(0, 0.4, t)));
    }],
    [0.3, (t, v) => {
      const a = mix(Math.PI + 4.6, LEAVES + 2 * Math.PI, t);
      const r = mix(WHEEL_R + 0.008, WHEEL_R + 0.022, t);
      return v.set(AXIS[0] + Math.cos(a) * r, AXIS[1] + Math.sin(a) * r, NEAR);
    }],
  ];
  const gone = steps[steps.length - 1][1](1, new Vector3());
  steps.push([0.2, line([gone.x, gone.y, NEAR], [0.78, gone.y + 0.13, NEAR])]);
  const total = steps.reduce((sum, [l]) => sum + l, 0);
  const track = new Track();
  const ends: number[] = [];
  steps.reduce((sum, [l, f]) => {
    const to = (sum + l) / total;
    ends.push(to);
    track.run(to, f);
    return sum + l;
  }, 0);
  const AIR = 150;
  const field = new Specks(AIR * 2 + 40, '#3C6A74', '#3C6A74', 0.3);
  root.add(field.points);
  const tint = (field.points.material as ShaderMaterial).uniforms;
  const [dayDot, nightDot] = [new Color('#4E7F88'), new Color('#D6F2EE')];

  kit.bake();

  // --- state ----------------------------------------------------------------------------------------------------------------------------------
  let cleaner: Cleaner = parked();
  let drive = 0;
  let wish = cleaner.nozzle;
  let blocked = false;
  let riding = false;
  let air = 0; // how clearly the air is drawn
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let laid = NaN;
  let crest = 0;
  const at = new Vector3();
  const m = new Matrix4();
  const q = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const turnAxis = new Vector3(0.3, 0.8, 0.5).normalize();

  const lay = (): void => {
    if (laid === cleaner.nozzle) return;
    laid = nozzleAt = cleaner.nozzle;
    layHose(laid);
    let [best, high] = [0, 0];
    for (let i = 0; i <= 30; i++) if (hose.point(i / 30, at).y > high) [best, high] = [i / 30, at.y];
    crest = lengths.tube + best * lengths.hose;
  };

  const spot = (g: Grain, v: Vector3): Vector3 => {
    const rest = RUG + [0.005, 0.004, 0.006][g.kind];
    if (g.place === 'rug') return v.set(g.x, rest, g.z);
    if (g.place === 'fall') return v.set(g.x, rest + (g.t < 0 ? 0.24 : 0.24 * (1 - g.t * g.t)), g.z);
    if (g.place === 'lift') return v.set(mix(g.x, cleaner.nozzle, g.t), mix(rest, 0.056, g.t * g.t), g.z * (1 - g.t));
    if (g.place === 'way') return g.s < lengths.tube ? alongTube(g.s, v) : hose.point((g.s - lengths.tube) / lengths.hose, v);
    if (g.place === 'whirl') return v.set(BIN.x + Math.cos(g.a) * (BIN.r - 0.003), g.y, Math.sin(g.a) * (BIN.r - 0.003));
    const [x, y, z] = heap(g.n);
    return v.set(BIN.x + x, BIN.low - 0.008 + y, z);
  };

  const arrange = (): void => {
    lay();
    for (const group of [head, headNear]) kit.put(group, nozzleAt, 0.012);
    for (const group of [joint, jointNear, tube, tubeNear, handle, handleNear, sock]) kit.put(group, nozzleAt, JOINT, 0, lean);
    for (const group of [bin, binNear, binEdge, bottom, core, coreNear, cap, capNear]) kit.put(group, BIN.x, 0);
    kit.put(wheel, AXIS[0], AXIS[1], 0, cleaner.angle);
    kit.put(shaft, AXIS[0], AXIS[1], 0, cleaner.angle);
    const used = [0, 0, 0];
    cleaner.grains.forEach((g, k) => {
      spot(g, at);
      // Not all in one line.
      if (g.place === 'way') at.add(new Vector3(Math.sin(k * 1.9) * 0.007, 0, Math.cos(k * 2.7) * 0.007));
      const spin = g.place === 'rug' || g.place === 'bin' ? k : k + (g.s + g.a + g.t) * 9;
      m.compose(at, q.setFromAxisAngle(turnAxis, spin), one);
      dirt[g.kind].setMatrixAt(used[g.kind]++, m);
    });
    for (const mesh of dirt) mesh.instanceMatrix.needsUpdate = true;

    const show = air * (1 - Math.min(1, phases.apart * 4));
    field.points.visible = show > 0.01;
    if (field.points.visible) {
      (tint.uColor.value as Color).copy(dayDot).lerp(nightDot, phases.glass);
      (tint.uShade.value as Color).copy(tint.uColor.value as Color);
      for (let i = 0; i < AIR * 2; i++) {
        const s = ((i / 2 / AIR + cleaner.travelled / total) % 1 + 1) % 1;
        track.at(s, at);
        // The first piece comes in from both sides, on the rug.
        if (s < ends[0] && i % 2) at.x = 2 * nozzleAt - at.x;
        const loose = s > ends[0] && s < ends[2] ? 0.011 : s > ends[4] ? 0.013 : 0.004;
        at.x += Math.sin(i * 1.7) * loose;
        at.y += Math.sin(i * 2.9) * loose * 0.8;
        at.z += Math.sin(i * 4.1) * 0.004;
        const edge = smooth(0, 0.015, s) * (1 - smooth(0.965, 1, s));
        field.put(i, at.x, at.y, at.z, 0.0105, 0.75 * edge * show);
      }
      for (let i = 0; i < 40; i++) field.put(AIR * 2 + i, 0, 0, 0, 0, 0);
      field.done();
    }
    kit.setPhases(phases);
    sock.visible = cleaner.sock > 0.05;
    binNear.visible = phases.cut < 0.5 || phases.apart > 0.3;
    binEdge.visible = !binNear.visible;
    for (const mesh of dirt) mesh.parent!.visible = phases.apart < 0.5;
  };

  const step = (dt: number): boolean => {
    const before = cleaner;
    lay();
    cleaner = advance(cleaner, dt, { drive: riding ? 1 : drive, nozzle: wish, sock: blocked, way: lengths.tube + lengths.hose, crest, again: riding });
    const want = clamp(cleaner.flow / 8);
    const airBefore = air;
    air = Math.abs(want - air) < 0.01 ? want : air + (want - air) * (1 - Math.exp(-dt / 0.3));
    const moves =
      cleaner.speed > 0 ||
      before.speed > 0 ||
      air !== airBefore ||
      cleaner.nozzle !== before.nozzle ||
      cleaner.sock !== before.sock ||
      cleaner.grains.some((g) => g.place !== 'rug' && g.place !== 'bin');
    if (moves) arrange();
    return moves;
  };

  arrange();

  // --- ride: we are the air, a crumb flies with us ---------------------------------------------------------------------------------------------
  const RIDE: P2[] = [[0, 0.004], [0.07, ends[0]], [0.24, ends[1]], [0.38, ends[2]], [0.58, ends[3]], [0.66, ends[5]], [0.74, ends[7]], [0.81, ends[9]], [0.94, ends[12]], [1, 0.99]];
  const onTrack = (s: number): number => {
    const i = Math.max(1, RIDE.findIndex(([to], k) => k > 0 && s <= to));
    const [a, b] = [RIDE[i - 1], RIDE[i]];
    return mix(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0])));
  };

  return {
    root,
    home: { direction: [-1.2, 1.9, -8], target: [-0.66, 1.75, 0], size: [8.2, 4.3], apartZoom: 0.34, apartShift: [0.6, 0.75, 0] },
    footprint: [4, 1.5],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      if (!on) drive = 0;
    },
    input(control, value) {
      if (control === 'kraft') drive = clamp(value);
      if (control === 'duese') wish = mix(REACH[1], REACH[0], clamp(value));
      if (control === 'dreck' && value > 0.5) cleaner = tip(cleaner);
    },
    value: (control) => (control === 'kraft' ? drive : control === 'duese' ? (wish - REACH[1]) / (REACH[0] - REACH[1]) : 0),
    step,
    setExperiment(on) {
      blocked = on;
      if (on) drive = 1;
    },
    pathAt(s, v) {
      lay();
      return track.at(onTrack(s), v).multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      if (riding === (s !== null)) return;
      riding = s !== null;
      cleaner = { ...parked(), speed: riding ? 1 : 0 };
      drive = 0;
      wish = cleaner.nozzle;
      if (riding) {
        blocked = false;
        // The first crumbs are already on their way.
        cleaner = feed(cleaner);
        for (let i = 0; i < 240; i++) step(1 / 60);
      }
      arrange();
    },
  };
}
