import { CatmullRomCurve3, Color, InstancedMesh, Matrix4, SphereGeometry, TubeGeometry, Vector3, type Group, type ShaderMaterial } from 'three';
import { Hose, Track, inset, shape, type Corner, type Kit, type P3 } from '../../engine/kit';
import { Specks, glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { KITCHEN, WAY, calm, gas, lamp, parked, placeAt, settled, step as advance, type Fridge } from './motion';

const SCALE = 3.6; // one metre in the hall
const HALF = 0.28; // half width
const FRONT = -0.25;
const BACK = 0.3;
const TOP = 1.22;
const HINGE: P3 = [-0.28, 0, HALF];
const POT: P3 = [0.185, 0.05, 0]; // compressor
const CRANK = 0.013;
const ROD = 0.036;
const SHELF = 0.73;
const STOOL: P3 = [-0.86, 0.5, -0.12];
const PLACE: P3 = [-0.07, SHELF + 0.004, 0.0];
const COLD_X = 0.236;
const WARM_X = 0.35;

/** Walls of the housing in the plane of the cut, the door side is open. */
const WALLS: Corner[] = [[FRONT, 0.04], [0.05, 0.04], [0.05, 0.245], [BACK, 0.245], [BACK, TOP, 0.012], [FRONT, TOP], [FRONT, 1.172], [0.255, 1.172], [0.255, 0.292], [0.003, 0.292], [0.003, 0.088], [FRONT, 0.088]];
const SIDE: Corner[] = [[FRONT, 0.04], [0.05, 0.04], [0.05, 0.245], [BACK, 0.245], [BACK, TOP, 0.012], [FRONT, TOP]];

/** Fridge, metres. We look at it from the side: the door is on the right, the back on the left. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  const enamel = palette.shell('#EDEEEA', 0.35, 0, { side: 2, clearcoat: 0.5 });
  const liner = palette.shell('#F6F7F4', 0.5, 0, { side: 2 });
  const foam = palette.solid('#E6D9A8', 0.95, 0, { side: 2 });
  const grey = palette.shell('#8C989B', 0.5, 0.2, { side: 2 });
  const clear = palette.solid('#CDE4E2', 0.08, 0, { transparent: true, opacity: 0.35, side: 2, depthWrite: false });
  const alu = palette.solid('#C3CBCD', 0.35, 0.8, { side: 2 });
  const coldSkin = palette.early(palette.shell('#AEB9BC', 0.3, 0.7));
  const warmSkin = palette.early(palette.shell('#33393B', 0.5, 0.2));
  const wire = palette.solid('#33393B', 0.6, 0.2);
  const pot = palette.shell('#2C3335', 0.45, 0.2, { side: 2, clearcoat: 0.4 });
  const copper = palette.solid('#B87345', 0.38, 0.7, { side: 2 });
  const yellow = palette.solid('#F0B429', 0.4, 0, { clearcoat: 0.4 });
  const teal = palette.solid('#2F8C7E', 0.45, 0, { clearcoat: 0.3 });
  const milk = palette.solid('#F7F6EF', 0.6);
  const green = palette.solid('#7FA845', 0.5, 0, { clearcoat: 0.4 });
  const carrot = palette.solid('#E88332', 0.6);
  const orange = palette.solid('#EE8A2B', 0.4, 0);
  const glassGreen = palette.solid('#4E8C6A', 0.15, 0, { clearcoat: 0.8 });
  const egg = palette.solid('#E3BE94', 0.7);
  const wood = palette.solid('#B98B58', 0.65);
  const tile = palette.solid('#AEB7B6', 0.6);
  const seam = palette.solid('#8B9695', 0.8);
  const bulb = palette.solid('#FFF6DC', 0.4, 0, { emissive: '#FFD98A', emissiveIntensity: 0 });

  const ground = kit.piece(null, [0, -0.06, 0]);
  kit.box([1.84, 0.02, 0.86], seam, ground, [-0.17, 0.002, 0], 0.003);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) kit.box([0.296, 0.012, 0.276], tile, ground, [-0.93 + i * 0.304, 0.01, -0.284 + j * 0.284], 0.003);

  // --- housing ---------------------------------------------------------------------------------------------------------------
  const body = kit.piece('gehaeuse', [0, 0, 0.35]);
  const bodyNear = kit.piece('gehaeuse', [0, 0, -0.2]);
  for (const [group, s] of [[body, 1], [bodyNear, -1]] as const) {
    kit.plate(shape(WALLS), HALF - 0.04, liner, group, (s * (HALF - 0.04)) / 2, 0);
    kit.plate(shape(SIDE), 0.04, enamel, group, s * (HALF - 0.02), 0.004);
    kit.box([BACK - FRONT, 0.012, HALF - 0.002], enamel, group, [(FRONT + BACK) / 2, TOP + 0.003, (s * HALF) / 2], 0.004);
    for (const x of [-0.2, 0.0]) kit.bar('y', 0.018, 0.03, black, group, [x, 0.029, s * (HALF - 0.05)], 18);
    kit.bar('y', 0.018, 0.045, black, group, [0.27, 0.036, s * (HALF - 0.05)], 18);
    kit.box([0.25, 0.008, 0.05], grey, group, [0.17, 0.055, s * (HALF - 0.05)], 0.002);
  }
  kit.face(shape(WALLS), cut, body, -0.0006);
  kit.face(shape(inset(WALLS, 0.0075)), foam, body, -0.0014);
  kit.lid(bodyNear, [0, 0, -0.55]);

  const shelves = kit.piece('fach', [-0.02, 0, 0.12]);
  const shelvesNear = kit.piece('fach', [-0.02, 0, 0.12]);
  for (const y of [0.47, SHELF, 0.97]) for (const [group, s] of [[shelves, 1], [shelvesNear, -1]] as const) {
    kit.box([0.42, 0.006, 0.236], clear, group, [-0.03, y - 0.003, s * 0.118], 0.001);
    kit.box([0.008, 0.014, 0.236], alu, group, [-0.238, y - 0.003, s * 0.118], 0.002);
  }
  kit.lid(shelvesNear, [0, 0, -0.55]);

  // --- food ---------------------------------------------------------------------------------------------------------------------
  const food = kit.piece('essen', [-0.05, 0.02, -0.12]);
  kit.box([0.072, 0.17, 0.072], milk, food, [0.09, 0.475 + 0.085, 0.13], 0.003);
  kit.plate(shape([[0.054, 0.645], [0.126, 0.645], [0.09, 0.69]]), 0.07, milk, food, 0.13, 0);
  kit.box([0.0735, 0.05, 0.0735], teal, food, [0.09, 0.55, 0.13], 0.002);
  kit.bar('y', 0.031, 0.06, milk, food, [-0.02, 0.503, 0.11], 24, 0.036);
  kit.bar('y', 0.037, 0.004, teal, food, [-0.02, 0.535, 0.11], 24);
  kit.bar('y', 0.031, 0.06, milk, food, [-0.1, 0.503, 0.16], 24, 0.036);
  kit.bar('y', 0.037, 0.004, yellow, food, [-0.1, 0.535, 0.16], 24);
  // A wedge of cheese with holes, apples, eggs, a melon.
  kit.plate(shape([[-0.19, 0.975], [-0.05, 0.975], [-0.19, 1.045]]), 0.09, yellow, food, 0.12, 0.003);
  for (const [x, y] of [[-0.16, 1.0], [-0.125, 0.992], [-0.168, 1.024]]) kit.bar('z', 0.008, 0.002, carrot, food, [x, y, 0.075], 16);
  for (const [x, z] of [[0.03, 0.1], [0.1, 0.15], [0.05, 0.19]]) {
    kit.ball(0.034, green, food, [x, 1.006, z], [1, 0.92, 1]);
    kit.rod([x, 1.034, z], [x + 0.006, 1.052, z], 0.002, steelDark, food, 6);
  }
  const drawer = kit.piece('gemuese', [-0.32, 0.0, -0.06]);
  kit.box([0.21, 0.006, 0.2], clear, drawer, [-0.12, 0.096, 0.115], 0);
  for (const x of [-0.225, -0.016]) kit.box([0.005, 0.15, 0.2], clear, drawer, [x, 0.17, 0.115], 0);
  kit.box([0.21, 0.15, 0.005], clear, drawer, [-0.12, 0.17, 0.215], 0);
  kit.box([0.012, 0.018, 0.12], teal, drawer, [-0.232, 0.235, 0.115], 0.004);
  for (let k = 0; k < 5; k++) {
    const [z, y] = [0.05 + (k % 3) * 0.05, 0.116 + Math.floor(k / 3) * 0.032];
    kit.turned('x', [[-0.205, 0], [-0.19, 0.006], [-0.07, 0.017], [-0.06, 0.013], [-0.058, 0]], carrot, drawer, [0, y, z], 16);
    for (const a of [-0.3, 0, 0.3]) kit.rod([-0.06, y, z], [-0.03, y + 0.02 + a * 0.02, z + a * 0.05], 0.0025, green, drawer, 6);
  }
  const eggs = kit.piece('essen', [-0.05, 0.02, -0.12]);
  for (let k = 0; k < 4; k++) kit.ball(0.02, egg, eggs, [0.05 + (k % 2) * 0.05, 0.322, 0.06 + Math.floor(k / 2) * 0.055], [1, 1.25, 1]);
  kit.box([0.12, 0.016, 0.13], alu, eggs, [0.075, 0.302, 0.088], 0.004);

  // --- door ---------------------------------------------------------------------------------------------------------------------
  const door = kit.piece('tuer', [-0.42, 0, 0]);
  const doorNear = kit.piece('tuer', [-0.42, 0, 0]);
  const [d0, d1] = [-0.028, 0.024]; // from the hinge
  const doorShape: Corner[] = [[d0, 0.046, 0.01], [d1, 0.046], [d1, TOP - 0.004], [d0, TOP - 0.004, 0.01]];
  for (const [group, s] of [[door, 1], [doorNear, -1]] as const) {
    kit.plate(shape(doorShape), HALF + 0.006, enamel, group, (s * HALF) / 2 - HALF, 0.003);
    // Rubber seal and the racks for bottles.
    for (const y of [0.066, TOP - 0.024]) kit.box([0.008, 0.02, HALF - 0.012], black, group, [d1 + 0.003, y, (s * (HALF - 0.012)) / 2 - HALF], 0);
    kit.box([0.008, 1.12, 0.018], black, group, [d1 + 0.003, 0.632, s * (HALF - 0.014) - HALF], 0.002);
    for (const y of [0.3, 0.78]) {
      kit.box([0.075, 0.005, HALF - 0.05], clear, group, [d1 + 0.042, y, (s * (HALF - 0.05)) / 2 - HALF], 0);
      kit.box([0.004, 0.06, HALF - 0.05], clear, group, [d1 + 0.079, y + 0.03, (s * (HALF - 0.05)) / 2 - HALF], 0);
      kit.box([0.005, 0.01, HALF - 0.05], alu, group, [d1 + 0.079, y + 0.062, (s * (HALF - 0.05)) / 2 - HALF], 0.001);
    }
  }
  kit.box([0.018, 0.3, 0.018], chrome, doorNear, [d0 - 0.03, 0.8, -HALF - 0.235], 0.006);
  for (const y of [0.67, 0.93]) kit.box([0.034, 0.016, 0.014], chrome, doorNear, [d0 - 0.013, y, -HALF - 0.235], 0.003);
  kit.face(shape(doorShape), cut, door, -HALF - 0.0038);
  kit.face(shape(inset(doorShape, 0.0075)), foam, door, -HALF - 0.0046);
  for (const y of [0.05, TOP + 0.004]) kit.bar('y', 0.012, 0.016, steelDark, door, [0, y, -0.012], 16);
  const bottles = kit.piece('essen', [-0.42, 0, 0]);
  for (const [z, colour, high] of [[-0.21, glassGreen, 0.2], [-0.12, orange, 0.15], [-0.05, milk, 0.17]] as const) {
    const y = 0.303;
    kit.turned('y', [[y, 0], [y, 0.03], [y + high * 0.62, 0.03], [y + high * 0.82, 0.012], [y + high, 0.012], [y + high, 0]], colour, bottles, [d1 + 0.04, 0, z], 24);
    kit.bar('y', 0.014, 0.014, yellow, bottles, [d1 + 0.04, y + high + 0.006, z], 16);
  }
  for (const [z, colour] of [[-0.2, yellow], [-0.12, teal], [-0.05, green]] as const) {
    kit.bar('y', 0.026, 0.07, milk, bottles, [d1 + 0.04, 0.82, z], 22);
    kit.bar('y', 0.028, 0.018, colour, bottles, [d1 + 0.04, 0.864, z], 22);
  }
  kit.lid(doorNear, [0, 0, 0]);

  // --- lamp and switch ---------------------------------------------------------------------------------------------------------------
  const lampPiece = kit.piece('lampe', [-0.02, 0.12, 0]);
  kit.ball(0.02, bulb, lampPiece, [-0.12, 1.15, 0.03], [1, 0.8, 1]);
  kit.bar('y', 0.013, 0.018, chrome, lampPiece, [-0.12, 1.166, 0.03], 20);
  const shine = glow(0.3, '#FFDf9a');
  shine.mesh.position.set(-0.12, 1.14, 0.0);
  lampPiece.add(shine.mesh);
  const button = kit.piece('schalter', [-0.1, 0.12, 0]);
  kit.bar('x', 0.008, 0.034, teal, button, [0, 0, 0], 18);
  kit.bar('x', 0.013, 0.008, black, button, [0.018, 0, 0], 18);

  // --- compressor ---------------------------------------------------------------------------------------------------------------------
  const [px, py] = POT;
  const can = kit.piece('kompressor', [0.16, -0.02, -0.12]);
  const canNear = kit.piece('kompressor', [0.42, -0.02, -0.42]);
  const wall = 0.006;
  kit.halves([[0.004, 0], [0.004, 0.07], [0.018, 0.083], [0.09, 0.085], [0.14, 0.078], [0.165, 0.055], [0.172, 0], [0.172 - wall, 0], [0.16, 0.052], [0.137, 0.072], [0.09, 0.079], [0.02, 0.077], [0.01, 0.068], [0.01, 0]], pot, can, canNear, cut, 40, 'y');
  kit.halves([[0.086, 0.084], [0.086, 0.09], [0.094, 0.09], [0.094, 0.084]], pot, can, canNear, cut, 40, 'y');
  for (const x of [-0.06, 0.06]) kit.box([0.03, 0.012, 0.12], black, can, [x, 0.0, 0.0], 0.004);
  kit.box([0.03, 0.05, 0.05], black, can, [0.095, 0.06, 0.05], 0.005);
  kit.lid(canNear, [0, 0, -0.4]);
  const motor = kit.piece('motor', [0.02, -0.02, -0.52]);
  const motorNear = kit.piece('motor', [0.02, -0.02, -0.52]);
  kit.halves([[0.026, 0.034], [0.026, 0.062], [0.066, 0.062], [0.066, 0.034]], steelDark, motor, motorNear, null, 36, 'y');
  const sheets = palette.solid('#565E62', 0.46, 0.75, { side: 2 });
  for (const s of [-1, 1]) {
    const stack: Corner[] = [[s * 0.034, 0.026], [s * 0.062, 0.026], [s * 0.062, 0.066], [s * 0.034, 0.066]];
    kit.face(shape(stack), cut, motor, -0.0006);
    kit.face(shape(inset(stack, 0.0028)), sheets, motor, -0.0014);
  }
  kit.halves([[0.066, 0.038], [0.066, 0.058], [0.078, 0.055], [0.08, 0.044]], copper, motor, motorNear, copper, 36, 'y');
  kit.halves([[0.014, 0.044], [0.012, 0.055], [0.026, 0.058], [0.026, 0.038]], copper, motor, motorNear, copper, 36, 'y');
  kit.lid(motorNear, [0, 0, -0.4]);
  const rotor = kit.piece('motor', [-0.14, 0.0, -0.52]);
  kit.bar('y', 0.032, 0.044, steel, rotor, [0, 0.046, 0], 30);
  for (let k = 0; k < 8; k++) kit.box([0.004, 0.044, 0.004], steelDark, rotor, [Math.cos((k * Math.PI) / 4) * 0.0315, 0.046, Math.sin((k * Math.PI) / 4) * 0.0315], 0, [0, (-k * Math.PI) / 4, 0]);
  kit.bar('y', 0.009, 0.1, chrome, rotor, [0, 0.066, 0], 20);
  kit.bar('y', 0.024, 0.008, steelDark, rotor, [0, 0.106, 0], 28);
  kit.bar('y', 0.007, 0.028, chrome, rotor, [CRANK, 0.122, 0], 16);
  const rod = kit.piece('kolben', [-0.2, 0.06, -0.52]);
  kit.box([ROD, 0.008, 0.008], yellow, rod, [-ROD / 2, 0, 0], 0.001);
  kit.bar('y', 0.0125, 0.01, yellow, rod, [0, 0, 0], 22);
  const piston = kit.piece('kolben', [-0.2, 0.06, -0.52]);
  kit.bar('x', 0.0135, 0.018, steel, piston, [-0.004, 0, 0], 28);
  kit.bar('x', 0.0139, 0.002, steelDark, piston, [-0.009, 0, 0], 28);
  const cylinder = kit.piece('kompressor', [-0.28, 0.06, -0.52]);
  const cylinderNear = kit.piece('kompressor', [-0.28, 0.06, -0.52]);
  kit.halves([[-0.069, 0], [-0.069, 0.021], [-0.032, 0.021], [-0.032, 0.0142], [-0.063, 0.0142], [-0.063, 0]], grey, cylinder, cylinderNear, cut, 28);
  kit.lid(cylinderNear, [0, 0, -0.4]);

  // --- pipes ---------------------------------------------------------------------------------------------------------------------------------
  const plate = kit.piece('verdampfer', [-0.12, 0.03, 0.05]);
  kit.box([0.004, 0.42, 0.44], alu, plate, [0.25, 0.905, 0], 0.001);
  const coldPiece = kit.piece(null, [-0.12, 0.03, 0.05]);
  const warmPiece = kit.piece(null, [0.22, 0, 0]);
  const backPiece = kit.piece(null, [0.1, 0, 0]);
  const thinPiece = kit.piece(null, [0.14, 0.02, 0]);
  const cold = new Hose(kit, 'verdampfer', 0.0095, coldSkin, ['#fff', '#fff'], coldPiece, 150, 1);
  const back = new Hose(kit, 'rohr', 0.0085, coldSkin, ['#fff', '#fff'], backPiece, 44, 1);
  const warm = new Hose(kit, 'verfluessiger', 0.0095, warmSkin, ['#fff', '#fff'], warmPiece, 220, 1);
  const thin = new Hose(kit, 'duennes-rohr', 0.0048, coldSkin, ['#fff', '#fff'], thinPiece, 150, 1);
  const snake = (x: number, high: number, low: number, rows: number, wide: number, first: 1 | -1): P3[] => {
    const points: P3[] = [];
    const gap = (high - low) / (rows - 1);
    for (let i = 0; i < rows; i++) {
      const s = i % 2 ? -first : first;
      const y = high - i * gap;
      points.push([x, y, s * wide], [x, y, 0], [x, y, -s * wide]);
      if (i < rows - 1) points.push([x, y - gap / 2, -s * (wide + gap * 0.42)]);
    }
    return points;
  };
  const coldRows = snake(COLD_X, 1.09, 0.72, 7, 0.165, -1);
  const coldEnd = coldRows[coldRows.length - 1];
  cold.lay([[0.262, 1.112, -0.19], ...coldRows, [0.262, 0.70, coldEnd[2]]]);
  back.lay([[0.262, 0.70, coldEnd[2]], [0.314, 0.68, coldEnd[2]], [0.318, 0.6, 0.12], [0.318, 0.4, 0.06], [0.316, 0.28, 0.04], [0.27, 0.235, 0.03], [px + 0.03, py + 0.168, 0.02]]);
  const warmRows = snake(WARM_X, 1.12, 0.36, 9, 0.185, -1);
  const warmEnd = warmRows[warmRows.length - 1];
  warm.lay([[px + 0.055, py + 0.14, -0.02], [px + 0.09, py + 0.19, -0.06], [WARM_X - 0.01, 0.3, -0.2], [WARM_X, 0.4, -0.232], [WARM_X, 0.8, -0.234], [WARM_X, 1.08, -0.225], ...warmRows]);
  const coil: P3[] = Array.from({ length: 34 }, (_, k): P3 => [0.322 + Math.cos(k * 0.75) * 0.012, 0.42 + k * 0.0065, 0.17 + Math.sin(k * 0.75) * 0.012]);
  thin.lay([warmEnd, [WARM_X - 0.006, 0.33, 0.17], [0.325, 0.33, 0.17], [0.322, 0.38, 0.17], ...coil, [0.318, 0.72, 0.14], [0.316, 0.95, -0.05], [0.314, 1.08, -0.17], [0.3, 1.112, -0.19], [0.262, 1.112, -0.19]]);
  for (const hose of [cold, back, warm, thin]) hose.group.children[1].visible = false;
  const fins = kit.piece('verfluessiger', [0.22, 0, 0]);
  for (let k = 0; k < 17; k++) for (const s of [-1, 1]) kit.bar('y', 0.0016, 0.82, wire, fins, [WARM_X + s * 0.0105, 0.74, -0.18 + k * 0.0225], 6);
  for (const y of [0.42, 1.06]) for (const z of [-0.14, 0.14]) kit.box([0.04, 0.012, 0.012], wire, fins, [WARM_X - 0.024, y, z], 0.002);

  // --- thermostat, thermometers ------------------------------------------------------------------------------------------------------------------
  const knob = kit.piece('regler', [-0.02, 0.12, 0]);
  kit.box([0.1, 0.045, 0.1], milk, knob, [0.06, 1.148, 0.14], 0.006);
  kit.bar('x', 0.017, 0.014, teal, knob, [0.004, 1.148, 0.14], 24);
  kit.box([0.004, 0.014, 0.004], milk, knob, [-0.004, 1.155, 0.14], 0);
  const thermometer = (part: string, x: number, y: number, z: number, high: number, apart: P3): Group => {
    const group = kit.piece(part, apart);
    kit.plate(shape([[x - 0.036, y, 0.012], [x + 0.036, y, 0.012], [x + 0.036, y + high, 0.03], [x - 0.036, y + high, 0.03]]), 0.012, milk, group, z, 0.002);
    for (let t = 0; t <= 30; t += 5) kit.box([t % 10 ? 0.012 : 0.02, 0.0024, 0.002], steelDark, group, [x - 0.018, y + 0.045 + (t / 30) * (high - 0.08), z - 0.0068], 0);
    kit.ball(0.012, orange, group, [x + 0.012, y + 0.028, z - 0.008], [1, 1, 0.6]);
    const column = kit.piece(part, apart);
    kit.bar('y', 0.0046, 1, orange, column, [0, 0.5, 0], 12).userData.moves = true;
    kit.bar('y', 0.0066, high - 0.05, clear, group, [x + 0.012, y + 0.028 + (high - 0.05) / 2, z - 0.009], 14);
    column.userData.foot = [x + 0.012, y + 0.028, z - 0.008];
    column.userData.high = high - 0.08;
    return column;
  };
  const inThermo = thermometer('thermometer', -0.19, 0.474, 0.02, 0.2, [-0.12, 0, -0.18]);
  const stand = kit.piece('kuechenthermometer', [0.42, 0, 0]);
  kit.bar('y', 0.007, 0.72, steelDark, stand, [0.6, 0.38, 0.03], 14);
  kit.bar('y', 0.075, 0.012, steelDark, stand, [0.6, 0.02, 0.03], 32);
  const outThermo = thermometer('kuechenthermometer', 0.6, 0.72, 0.02, 0.3, [0.42, 0, 0]);

  // --- the hot pot and its stool --------------------------------------------------------------------------------------------------------------------
  const stool = kit.piece('hocker', [-0.32, 0, 0]);
  kit.bar('y', 0.125, 0.024, wood, stool, [STOOL[0], STOOL[1] - 0.012, STOOL[2]], 40);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    kit.rod([STOOL[0] + Math.cos(a) * 0.07, STOOL[1] - 0.02, STOOL[2] + Math.sin(a) * 0.07], [STOOL[0] + Math.cos(a) * 0.12, 0.016, STOOL[2] + Math.sin(a) * 0.12], 0.011, wood, stool, 14);
  }
  const soup = kit.piece('topf', [-0.32, 0.05, 0]);
  kit.turned('y', [[0, 0], [0, 0.07], [0.008, 0.078], [0.088, 0.078], [0.09, 0.083], [0.094, 0.083], [0.094, 0]], carrot, soup, [0, 0, 0], 40);
  kit.turned('y', [[0.094, 0.082], [0.098, 0.08], [0.112, 0.04], [0.115, 0]], chrome, soup, [0, 0, 0], 40);
  kit.bar('y', 0.012, 0.016, black, soup, [0, 0.122, 0], 20);
  for (const s of [-1, 1]) {
    const grip = new CatmullRomCurve3([[s * 0.076, 0.066, -0.025], [s * 0.1, 0.07, -0.022], [s * 0.104, 0.07, 0], [s * 0.1, 0.07, 0.022], [s * 0.076, 0.066, 0.025]].map((p) => new Vector3(...(p as P3))));
    kit.add(new TubeGeometry(grip, 20, 0.0055, 10), black, soup);
  }

  kit.bake();

  // --- refrigerant: beads that stand close as liquid and far apart as gas -----------------------------------------------------------------------------
  const BEADS = 460;
  const beadLook = palette.solid('#FFFFFF', 0.3, 0, { emissive: '#FFFFFF', emissiveIntensity: 0.05 });
  const beads = new InstancedMesh(new SphereGeometry(1, 7, 5), beadLook, BEADS);
  beads.frustumCulled = false;
  beads.raycast = () => {};
  const circuit = kit.piece(null, [0, 0, 0]);
  circuit.add(beads);
  const [ice, fire] = [new Color('#7FCFE6'), new Color('#F08327')];
  const inCan = new Track()
    .run(0.45, (t, v) => v.set(mix(px + 0.03, px - 0.06, t), py + mix(0.168, 0.122, smooth(0, 0.7, t)), mix(0.02, -0.004, t)))
    .run(1, (t, v) => v.set(mix(px - 0.06, px + 0.055, t), py + mix(0.122, 0.14, t) + Math.sin(t * Math.PI) * 0.02, mix(-0.004, -0.02, t)));
  const along = (s: number, v: Vector3): Vector3 => {
    if (s < WAY.cold) return cold.point(s / WAY.cold, v);
    if (s < WAY.back) return back.point((s - WAY.cold) / (WAY.back - WAY.cold), v);
    if (s < WAY.press) return inCan.at((s - WAY.back) / (WAY.press - WAY.back), v);
    if (s < WAY.warm) return warm.point((s - WAY.press) / (WAY.warm - WAY.press), v);
    return thin.point((s - WAY.warm) / (WAY.thin - WAY.warm), v);
  };

  // --- heat you can see: orange clouds -----------------------------------------------------------------------------------------------------------------------
  const [IN, DOOR, POTS, OUT] = [34, 26, 22, 70];
  const heat = new Specks(IN + DOOR + POTS + OUT, '#F2913A', '#F2913A', 0.85);
  root.add(heat.points);
  const heatLook = (heat.points.material as ShaderMaterial).uniforms;
  const [dayHeat, nightHeat] = [new Color('#E9781A'), new Color('#FFAE57')];
  const chance = lots(11);
  const seeds = Array.from({ length: IN + DOOR + POTS + OUT }, () => [chance(), chance(), chance(), chance()]);

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------------------
  let fridge: Fridge = parked();
  let power = false;
  let wish = 0;
  let potIn = false;
  let stuck = false;
  let riding = false;
  let clock = 0;
  let drawn: Fridge | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  const at = new Vector3();
  const m = new Matrix4();
  const tone = new Color();

  const warmth = (s: number): number => {
    const { cold: c, warm: w, kitchen: k } = fridge;
    if (s < WAY.cold) return c;
    if (s < WAY.back) return mix(c, Math.max(c, k - 6), (s - WAY.cold) / (WAY.back - WAY.cold));
    if (s < WAY.press) return mix(k - 6, w + 14, (s - WAY.back) / (WAY.press - WAY.back));
    if (s < WAY.warm) return mix(w + 14, w, smooth(0, 0.25, (s - WAY.press) / (WAY.warm - WAY.press)));
    return mix(w, c, smooth(0.35, 0.9, (s - WAY.warm) / (WAY.thin - WAY.warm)));
  };

  const arrange = (): void => {
    drawn = fridge;
    const turn = 1.85 * smooth(0, 1, fridge.door);
    for (const group of [door, doorNear, bottles]) {
      kit.put(group, HINGE[0], 0, HINGE[2]);
      group.rotation.y = turn;
    }
    kit.put(button, FRONT - 0.002 + 0.01 * (1 - smooth(0, 0.05, fridge.door)), TOP - 0.024, 0.02);
    const light = lamp(fridge, power) ? 1 : 0;
    shine.set(light * 0.75);
    bulb.emissiveIntensity = light * 1.3;
    for (const group of [can, canNear, motor, motorNear]) kit.put(group, px, py, 0);
    kit.put(rotor, px, py, 0);
    rotor.rotation.y = -fridge.angle;
    const [cx, cz] = [Math.cos(fridge.angle) * CRANK, Math.sin(fridge.angle) * CRANK];
    const pin = cx - Math.sqrt(ROD ** 2 - cz ** 2);
    kit.put(rod, px + cx, py + 0.122, cz);
    rod.rotation.y = -Math.asin(cz / ROD);
    kit.put(piston, px + pin, py + 0.122, 0);
    for (const group of [cylinder, cylinderNear]) kit.put(group, px, py + 0.122, 0);
    for (const [column, t] of [[inThermo, fridge.inside], [outThermo, fridge.kitchen]] as const) {
      const [x, y, z] = column.userData.foot as P3;
      kit.put(column, x, y, z);
      column.scale.y = 0.017 + clamp(t / 30, 0, 1.1) * (column.userData.high as number);
    }
    const p = smooth(0, 1, fridge.pot);
    kit.put(soup, mix(STOOL[0], PLACE[0], p), mix(STOOL[1], PLACE[1], smooth(0, 0.6, p)) + Math.sin(Math.min(1, p * 1.5) * Math.PI) * 0.07, mix(STOOL[2], PLACE[2], smooth(0.1, 0.6, p)));

    const flowing = clamp(fridge.speed * 3);
    for (let i = 0; i < BEADS; i++) {
      const s = placeAt(i / BEADS + fridge.round);
      const g = gas(s);
      along(s, at);
      const tube = s >= WAY.warm ? 0.0036 : 0.0072;
      const r = tube * mix(1, 0.42, g);
      // Gas fills the whole pipe, so the small beads do not all run in the middle.
      if (g > 0.3 && s < WAY.warm) {
        at.x += Math.sin(i * 2.1) * 0.003 * g;
        at.y += Math.cos(i * 3.7) * 0.003 * g;
      }
      m.makeScale(r, r, r).setPosition(at);
      beads.setMatrixAt(i, m);
      beads.setColorAt(i, tone.copy(ice).lerp(fire, smooth(-8, 44, warmth(s))));
    }
    beads.instanceMatrix.needsUpdate = true;
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true;

    const show = 1 - Math.min(1, phases.apart * 4);
    heat.points.visible = show > 0.01;
    if (heat.points.visible) {
      (heatLook.uColor.value as Color).copy(dayHeat).lerp(nightHeat, phases.glass);
      (heatLook.uShade.value as Color).copy(heatLook.uColor.value as Color);
      const carried = clamp((fridge.speed * flowing * (fridge.inside - fridge.cold)) / 22);
      const thrown = clamp((fridge.warm - fridge.kitchen) / 20);
      const comes = clamp((fridge.door * (fridge.kitchen - fridge.inside)) / 9);
      const potHeat = (power ? 1 : 0) * clamp((fridge.soup - (fridge.pot > 0.5 ? fridge.inside : fridge.kitchen)) / 40);
      let k = 0;
      const put = (x: number, y: number, z: number, size: number, alpha: number): void => heat.put(k++, x, y, z, size, alpha * show);
      const fade = (t: number): number => smooth(0, 0.2, t) * (1 - smooth(0.75, 1, t));
      // From the air inside to the cold plate.
      for (let i = 0; i < IN; i++) {
        const [a, b, c, d] = seeds[k];
        const t = (clock * 0.45 + d) % 1;
        put(mix(-0.2 + a * 0.3, COLD_X - 0.01, t * t), mix(0.34 + b * 0.76, 0.75 + b * 0.32, t), (c - 0.5) * 0.3 * (1 - 0.3 * t), 0.036, 0.75 * carried * fade(t));
      }
      // Warm air from the kitchen, over the top edge of the open door.
      for (let i = 0; i < DOOR; i++) {
        const [a, b, c, d] = seeds[k];
        const t = (clock * 0.4 + d) % 1;
        put(mix(-0.72, -0.12 + a * 0.2, t), 0.62 + b * 0.5 - t * 0.06, (c - 0.5) * 0.36, 0.04, 0.7 * comes * fade(t));
      }
      for (let i = 0; i < POTS; i++) {
        const [a, b, c, d] = seeds[k];
        const t = (clock * 0.5 + d) % 1;
        const spread = 0.05 + t * 0.05;
        put(soup.position.x + (a - 0.5) * 2 * spread, soup.position.y + 0.12 + t * (0.13 + b * 0.05), soup.position.z + (c - 0.5) * 2 * spread, 0.034, 0.75 * potHeat * fade(t));
      }
      // Off the grid at the back, up and away.
      for (let i = 0; i < OUT; i++) {
        const [a, b, c, d] = seeds[k];
        const t = (clock * 0.38 + d) % 1;
        put(WARM_X + 0.015 + t * (0.06 + a * 0.12), 0.36 + b * 0.76 + t * 0.26, (c - 0.5) * 0.42, 0.042, 0.8 * thrown * fade(t));
      }
      heat.done();
    }
    kit.setPhases(phases);
    circuit.visible = phases.apart < 0.02;
    // Pulled apart, the housing stays open: nearly everything sits inside it.
    if (phases.apart > 0.02) for (const group of [bodyNear, shelvesNear]) group.visible = false;
  };

  const step = (dt: number): boolean => {
    fridge = advance(fridge, dt, { power: power || riding, door: stuck ? 1 : wish, pot: potIn });
    if (riding) fridge = { ...fridge, inside: 8, on: true };
    clock += dt;
    // Clouds of heat are on their way as long as there is any heat to carry.
    const cloudy = fridge.warm - fridge.kitchen > 1.5 || (fridge.door > 0 && fridge.kitchen - fridge.inside > 0.6) || (power && fridge.pot > 0 && fridge.soup - fridge.inside > 3);
    // Between two runs of the compressor only the thermometers creep, so a new picture now and then is enough.
    if (drawn && !cloudy && calm(drawn, fridge)) return false;
    arrange();
    return true;
  };

  arrange();

  // --- ride: one drop of refrigerant, once round -----------------------------------------------------------------------------------------------------------------------
  const RIDE: [number, number][] = [[0, 0.004], [0.3, WAY.cold - 0.004], [0.42, WAY.back], [0.5, WAY.press], [0.8, WAY.warm - 0.004], [0.96, 0.997], [1, 1.02]];
  const onWay = (s: number): number => {
    const i = Math.max(1, RIDE.findIndex(([to], k) => k > 0 && s <= to));
    const [a, b] = [RIDE[i - 1], RIDE[i]];
    return mix(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0]))) % 1;
  };

  return {
    root,
    home: { direction: [-2.4, 1.9, -8], target: [-0.62, 2.2, 0], size: [7, 4.8], apartZoom: 0.16, apartShift: [0.45, -0.05, 0] },
    footprint: [3.6, 1.8],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      power = on;
      if (!on) {
        wish = 0;
        potIn = false;
      }
    },
    input(control, value) {
      if (control === 'tuer') wish = clamp(value);
      if (control === 'topf' && value > 0.5) {
        // The door opens and closes again for the pot.
        potIn = !potIn;
      }
    },
    value: (control) => (control === 'tuer' ? (stuck || fridge.pot !== (potIn ? 1 : 0) ? 1 : wish) : 0),
    step,
    setExperiment(on) {
      stuck = on;
      if (on) wish = 1;
      else wish = 0;
    },
    pathAt: (s, v) => along(onWay(s), v).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (riding === (s !== null)) return;
      riding = s !== null;
      stuck = false;
      potIn = false;
      wish = 0;
      if (riding) {
        fridge = { ...settled(), inside: 8, on: true, kitchen: KITCHEN };
        for (let i = 0; i < 60 * 5; i++) step(1 / 60);
      } else fridge = settled();
      arrange();
    },
  };
}

/** The same chance every time, so that pictures and tests agree. */
function lots(seed: number): () => number {
  let a = seed * 7919;
  return () => {
    a = (a * 16807 + 11) % 2147483647;
    return a / 2147483647;
  };
}
