import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, InstancedMesh, Matrix4, Path, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { Hose, Track, line, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { DRUM, FILL, LAUNDRY, PLACE, TUB, level, parked, ring, shown, speed, step as advance, sticks, type Washer } from './motion';

const SCALE = 5; // one metre in the hall
const W = 0.3; // half width of the housing
const HIGH = 0.85;
const DEEP = 0.29; // half depth
const MID = 0.465; // height of the middle of the drum
const DOOR = 0.165;
const BACK = 0.17; // back wall of the drum
const TUB_BACK = 0.2;
const PULLEY = { z: 0.245, r: 0.145, small: 0.0125, y: -0.335 };

/** Front loading washing machine, metres. We look at the door. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = 0.05 * SCALE;
  const enamel = palette.shell('#EFF0EC', 0.35, 0, { side: 2, clearcoat: 0.5 });
  const backWall = palette.early(palette.shell('#EFF0EC', 0.35, 0, { side: 2 }));
  const plastic = palette.shell('#C9D1CF', 0.55, 0, { side: 2 });
  const drumSteel = palette.solid('#C6CCCE', 0.26, 0.75, { side: 2 });
  const nearSteel = palette.shell('#C6CCCE', 0.26, 0.75, { side: 2 });
  const holeDark = palette.solid('#3A4447', 0.8);
  const rubber = palette.shell('#4B5356', 0.8, 0, { side: 2 });
  const hoseRubber = palette.early(palette.shell('#565E60', 0.7));
  const concrete = palette.solid('#A3A49E', 0.95);
  const yellow = palette.solid('#F0B429', 0.4, 0, { clearcoat: 0.4 });
  const teal = palette.solid('#3F8F86', 0.45, 0, { clearcoat: 0.3 });
  const copper = palette.solid('#B87345', 0.4, 0.7);
  const drawerWhite = palette.early(palette.shell('#F4F4F0', 0.4, 0, { side: 2 }));
  const filling = palette.solid('#D8D3C6', 0.8, 0, { side: 2 });
  const white = palette.solid('#E9ECEA', 0.5);
  const powder = palette.solid('#FBFAF5', 0.95);
  const plinth = palette.solid('#59646A', 0.7);
  const glass = palette.solid('#DDEBEA', 0.05, 0, { transparent: true, opacity: 0.22, depthWrite: false, clearcoat: 1, side: 2 });
  const clear = palette.early(palette.shell('#D7E3E1', 0.3, 0, { side: 2 }));
  const BLUE: [string, string] = ['#8CC9E8', '#3D93C6'];
  const water = palette.solid(BLUE[1], 0.12, 0, { transparent: true, opacity: 0.55, depthWrite: false, side: 2, clearcoat: 1, emissive: '#1D5C80', emissiveIntensity: 0.25 });
  const dropBlue = palette.solid('#5FB4DE', 0.1, 0, { clearcoat: 1, emissive: '#2B7BA6', emissiveIntensity: 0.4 });

  const circle = (r: number, hole = 0, x = 0, y = 0): Shape => {
    const s = new Shape();
    s.absarc(x, y, r, 0, Math.PI * 2, false);
    if (hole) s.holes.push(new Path().absarc(x, y, hole, 0, Math.PI * 2, true) as Path);
    return s;
  };

  // --- housing -----------------------------------------------------------------------------
  const A_HOUSE: P3 = [0.66, 0, 0.2];
  const house = kit.piece('gehaeuse', A_HOUSE);
  const T = 0.012;
  for (const side of [-1, 1]) kit.box([T, HIGH - 0.06, DEEP], enamel, house, [side * (W - T / 2), HIGH / 2, DEEP / 2], 0);
  kit.box([2 * W, HIGH - 0.06, T], backWall, house, [0, HIGH / 2, DEEP - T / 2], 0);
  kit.box([2 * W + 0.006, 0.03, DEEP], enamel, house, [0, HIGH - 0.015, DEEP / 2], 0.004);
  kit.box([2 * W - 0.02, 0.012, DEEP], enamel, house, [0, 0.036, DEEP / 2], 0);
  kit.face(shape([[-W, 0.03], [W, 0.03], [W, HIGH], [-W, HIGH]], [[-W + T, 0.042], [W - T, 0.042], [W - T, HIGH - 0.03], [-W + T, HIGH - 0.03]]), cut, house, -0.0005);
  kit.face(shape([[-W + 0.006, HIGH - 0.024], [W - 0.006, HIGH - 0.024], [W - 0.006, HIGH - 0.006], [-W + 0.006, HIGH - 0.006]]), filling, house, -0.001);
  for (const x of [-0.25, 0.25]) kit.bar('y', 0.022, 0.035, black, house, [x, 0.0135, 0.22], 20);
  const front = kit.piece('gehaeuse', [-1.36, 0, 0]);
  const FRONT = -DEEP;
  const panel = new Shape();
  panel.moveTo(-W, 0.03).lineTo(W, 0.03).lineTo(W, HIGH - 0.032).lineTo(-W, HIGH - 0.032).closePath();
  panel.holes.push(new Path().absarc(0, MID, DOOR + 0.012, 0, Math.PI * 2, true) as Path);
  kit.plate(panel, T, enamel, front, FRONT + T / 2, 0.002);
  for (const side of [-1, 1]) kit.box([T, HIGH - 0.064, DEEP - T], enamel, front, [side * (W - T / 2), HIGH / 2, -DEEP / 2 + T / 2], 0);
  kit.box([2 * W + 0.006, 0.03, DEEP + 0.012], enamel, front, [0, HIGH - 0.015, -DEEP / 2 - 0.006], 0.004);
  // Control strip and flap in front of the filter.
  kit.box([0.3, 0.075, 0.006], plastic, front, [-0.12, 0.768, FRONT - 0.002], 0.003);
  kit.turned('z', [[-0.034, 0], [-0.034, 0.026], [-0.03, 0.03], [0, 0.032]], steel, front, [-0.055, 0.768, FRONT - 0.003], 36);
  kit.box([0.004, 0.02, 0.003], black, front, [-0.055, 0.785, FRONT - 0.037], 0);
  for (let i = 0; i < 4; i++) kit.bar('z', 0.008, 0.008, i ? steelDark : yellow, front, [-0.13 - i * 0.034, 0.768, FRONT - 0.006], 20);
  kit.box([0.13, 0.1, 0.004], plastic, front, [-0.2, 0.1, FRONT - 0.001], 0.002);
  for (const x of [-0.25, 0.25]) kit.bar('y', 0.022, 0.035, black, front, [x, 0.0135, -0.22], 20);
  kit.lid(front, [0, 0, -0.35]);

  const door = kit.piece('tuer', [-1.36, 0, -0.3]);
  // The glass is no lid: a lid is solid as long as the machine is closed. It follows the door by hand.
  const pane = kit.piece('tuer');
  kit.turned('z', [[FRONT - 0.002, DOOR - 0.022], [FRONT - 0.03, DOOR - 0.018], [FRONT - 0.036, DOOR + 0.004], [FRONT - 0.03, DOOR + 0.028], [FRONT - 0.002, DOOR + 0.034]], chrome, door, [0, MID, 0], 72);
  kit.turned('z', [[FRONT - 0.026, 0], [FRONT - 0.024, 0.09], [FRONT - 0.02, DOOR - 0.018]], glass, pane, [0, MID, 0], 56);
  kit.turned('z', [[-0.15, 0], [-0.155, 0.08], [-0.175, 0.115], [-0.22, 0.13], [FRONT, DOOR - 0.018]], glass, pane, [0, MID, 0], 56);
  kit.box([0.02, 0.09, 0.02], steelDark, door, [-DOOR - 0.012, MID, FRONT - 0.036], 0.006);
  for (const y of [-0.06, 0.06]) kit.bar('y', 0.008, 0.04, steel, door, [DOOR + 0.036, MID + y, FRONT - 0.012], 16);
  kit.lid(door, [0, 0, -0.5]);

  const bellows = kit.piece('manschette', [-0.68, 0.62, -0.2]);
  kit.turned('z', [[FRONT + 0.004, DOOR + 0.014], [FRONT + 0.004, DOOR - 0.004], [-0.262, DOOR - 0.006], [-0.25, DOOR + 0.022], [-0.238, DOOR - 0.006], [-0.226, DOOR + 0.022], [-0.214, DOOR - 0.004], [-0.186, DOOR - 0.004], [-0.186, DOOR + 0.02]], rubber, bellows, [0, MID, 0], 64);
  kit.lid(bellows, [0, 0, -0.35]);

  // --- tub ------------------------------------------------------------------------------------------------
  const A_TUB: P3 = [0, 0, 0];
  const tub = kit.piece('bottich', A_TUB);
  const RO = TUB.r + 0.009;
  kit.turned('z', [[0, TUB.r], [TUB_BACK, TUB.r], [TUB_BACK, 0.03]], plastic, tub, [0, 0, 0], 72);
  kit.turned('z', [[0, RO], [TUB_BACK + 0.008, RO], [TUB_BACK + 0.008, 0.03]], plastic, tub, [0, 0, 0], 72);
  kit.face(circle(RO, TUB.r), cut, tub, -0.0005);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.box([0.2, 0.006, 0.014], plastic, tub, [Math.cos(a) * 0.16, Math.sin(a) * 0.16, TUB_BACK + 0.014], 0, [0, 0, a]);
  }
  kit.turned('z', [[TUB_BACK - 0.004, 0.018], [TUB_BACK - 0.004, 0.045], [TUB_BACK + 0.026, 0.04], [TUB_BACK + 0.026, 0.018]], steelDark, tub, [0, 0, 0], 32);
  for (const x of [-0.17, 0.17]) {
    kit.box([0.03, 0.05, 0.02], plastic, tub, [x, 0.228, 0.06], 0.004);
    kit.box([0.03, 0.05, 0.02], plastic, tub, [x, -0.228, 0.06], 0.004);
  }
  // Sump at the lowest point.
  kit.turned('y', [[-TUB.r - 0.045, 0.02], [-TUB.r - 0.02, 0.024], [-TUB.r + 0.004, 0.05]], plastic, tub, [0, 0, 0.055], 28);
  const tubNear = kit.piece('bottich', [0, 0.62, -0.1]);
  kit.turned('z', [[0, RO], [-0.17, RO], [-0.186, RO - 0.02], [-0.186, DOOR + 0.018]], plastic, tubNear, [0, 0, 0], 72);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    kit.box([0.026, 0.02, 0.02], plastic, tubNear, [Math.cos(a) * (RO + 0.006), Math.sin(a) * (RO + 0.006), -0.012], 0.003, [0, 0, a]);
  }
  kit.lid(tubNear, [0, 0, -0.3]);

  // Concrete keeps the tub quiet.
  const ballast = kit.piece('gewicht', [0, 0.16, 0]);
  const stone = new Shape();
  const [b0, b1] = [Math.PI / 2 - 0.5, Math.PI / 2 + 0.5];
  stone.absarc(0, 0, RO + 0.003, b0, b1, false);
  stone.lineTo(-0.15, 0.325).lineTo(0.05, 0.325).closePath();
  kit.plate(stone, 0.15, concrete, ballast, 0.095, 0.004);
  for (const x of [-0.1, 0.01]) kit.bar('y', 0.009, 0.012, steelDark, ballast, [x, 0.33, 0.095], 6);

  // Heater in the gap below the drum.
  const heater = kit.piece('heizstab', [0, -0.12, -0.1]);
  const bend: P3[] = [[-0.05, -0.2535, 0.2], [-0.05, -0.2535, 0.05], [-0.036, -0.2555, 0.025], [-0.022, -0.2565, 0.05], [-0.02, -0.2565, 0.2]];
  kit.add(new TubeGeometry(new CatmullRomCurve3(bend.map((p) => new Vector3(...p)), false, 'centripetal'), 60, 0.0045, 10), copper, heater);
  kit.box([0.06, 0.03, 0.02], black, heater, [-0.035, -0.248, 0.218], 0.004);

  // --- drum --------------------------------------------------------------------------------------------------
  const A_DRUM: P3 = [-0.68, 0, -0.1];
  const drum = kit.piece('trommel', A_DRUM);
  const RW = DRUM.r + 0.003;
  kit.turned('z', [[0, DRUM.r], [BACK, DRUM.r], [BACK, 0]], drumSteel, drum, [0, 0, 0], 96);
  kit.turned('z', [[0, RW], [BACK + 0.003, RW], [BACK + 0.003, 0]], drumSteel, drum, [0, 0, 0], 96);
  // Pressed star in the back wall, spider and shaft behind it.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    kit.box([0.17, 0.05, 0.006], drumSteel, drum, [Math.cos(a) * 0.11, Math.sin(a) * 0.11, BACK - 0.001], 0.003, [0, 0, a]);
    kit.box([0.22, 0.03, 0.012], steelDark, drum, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, BACK + 0.012], 0.003, [0, 0, a]);
  }
  kit.bar('z', 0.0175, 0.1, steel, drum, [0, 0, BACK + 0.05], 28);
  // Cut face: a ring with gaps where the holes are. In the experiment the gaps are closed.
  const gapHalf = 0.0045 / DRUM.r;
  const edge = kit.piece('trommel', A_DRUM);
  const plug = kit.piece('trommel', A_DRUM);
  for (let i = 0; i < DRUM.holes; i++) {
    const [a0, a1] = [((i + 0) / DRUM.holes) * Math.PI * 2 + gapHalf, ((i + 1) / DRUM.holes) * Math.PI * 2 - gapHalf];
    const arc = (from: number, to: number): Shape => {
      const s = new Shape();
      s.absarc(0, 0, RW + 0.001, from, to, false);
      s.absarc(0, 0, DRUM.r - 0.001, to, from, true);
      return s;
    };
    kit.face(arc(a0, a1), cut, edge, -0.0005);
    kit.face(arc(a1, a1 + 2 * gapHalf), cut, plug, -0.0005);
  }
  const ROWS = 5;
  const holes = new InstancedMesh(new SphereGeometry(0.0046, 10, 6), holeDark, DRUM.holes * ROWS);
  const m4 = new Matrix4();
  for (let row = 0; row < ROWS; row++)
    for (let i = 0; i < DRUM.holes; i++) {
      const a = ((i + (row % 2) / 2) / DRUM.holes) * Math.PI * 2;
      // Flat dark discs on the wall.
      m4.makeRotationZ(a).setPosition(Math.cos(a) * DRUM.r, Math.sin(a) * DRUM.r, 0.004 + row * 0.034);
      const flat = new Matrix4().makeScale(0.12, 1, 1);
      holes.setMatrixAt(row * DRUM.holes + i, m4.multiply(flat));
      m4.identity();
    }
  const holeGroup = kit.piece('loecher', A_DRUM);
  holeGroup.add(holes);
  const lifters = kit.piece('mitnehmer', A_DRUM);
  const lifterNear = kit.piece('mitnehmer', [-0.68, 0.62, -0.2]);
  const drumNear = kit.piece('trommel', [-0.68, 0.62, -0.2]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (u: number, v: number): Corner => [c * u - s * v, s * u + c * v, 0.006];
    const wedge = (): Shape => shape([at(DRUM.r - 0.001, -0.032), at(DRUM.r - 0.001, 0.032), at(DRUM.r - 0.045, 0.008), at(DRUM.r - 0.045, -0.008)].map(([x, y, r]): Corner => [x, y, r]));
    kit.plate(wedge(), BACK - 0.004, teal, lifters, BACK / 2, 0.002);
    kit.plate(wedge(), 0.14, teal, lifterNear, -0.073, 0.002);
  }
  kit.turned('z', [[0, DRUM.r], [-0.14, DRUM.r], [-0.155, DRUM.r - 0.02], [-0.158, DOOR + 0.004], [-0.162, DOOR], [-0.162, DOOR + 0.004]], nearSteel, drumNear, [0, 0, 0], 72);
  kit.lid(drumNear, [0, 0, -0.3]);
  kit.lid(lifterNear, [0, 0, -0.3]);

  // --- laundry -------------------------------------------------------------------------------------------------
  const colours = ['#F0B429', '#EDEBE2', '#3F8F86', '#8E7CA6', '#E7A98A', '#F7F6F1', '#C96F4A', '#7FA65A', '#D9CDB4'];
  const laundry = PLACE.map((place, i) => {
    const material = palette.solid(colours[i], 0.95, 0, { sheen: 0.4 });
    const dry = new Color(colours[i]);
    const group = kit.piece('waesche', A_DRUM);
    const g = new SphereGeometry(1, 56, 36);
    const p = g.getAttribute('position');
    const v = new Vector3();
    const size = DRUM.r - place.r > 0.08 ? 0.06 : DRUM.r - place.r - 0.001;
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      // Folds of crumpled cloth.
      const q = i * 1.7;
      const f = 1 + 0.13 * Math.sin(v.x * 5 + q + 2 * Math.sin(v.y * 4 + q)) + 0.1 * Math.sin(v.y * 9 + 3 * Math.sin(v.z * 3 + q)) + 0.06 * Math.sin(v.z * 15 + v.x * 6 + q);
      v.multiplyScalar(Math.min(1.16, f));
      p.setXYZ(k, v.x * size * 1.12, v.y * size * 0.86, v.z * 0.062);
    }
    g.computeVertexNormals();
    const mesh = kit.add(g, material, group);
    mesh.userData.moves = true;
    return { group, material, dry, soaked: dry.clone().multiplyScalar(0.62), z: 0.058 + (i % 3) * 0.018 };
  });

  // --- water ---------------------------------------------------------------------------------------------------------
  const pool = new Pool(TUB.r - 0.001, 0.195);
  const poolGroup = kit.piece('wasser', A_TUB);
  const poolMesh = kit.add(pool.geometry, water, poolGroup);
  const inner = new Pool(DRUM.r - 0.001, BACK - 0.002);
  const innerGroup = kit.piece('wasser', A_DRUM);
  const innerMesh = kit.add(inner.geometry, water, innerGroup);
  const hoop = new Hoop(DRUM.r - 0.0012, BACK - 0.003);
  const hoopMesh = kit.add(hoop.geometry, water, innerGroup);
  // Water running down the wall of the tub while the tap is open.
  const film = kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => new Vector3(Math.sin(2.5 - i * 0.15) * (TUB.r - 0.006), -Math.cos(2.5 - i * 0.15) * (TUB.r - 0.006), 0.05))), 40, 0.0055, 10), dropBlue, poolGroup);
  const spout = kit.add(new SphereGeometry(1, 12, 10), dropBlue, innerGroup);
  for (const mesh of [poolMesh, innerMesh, hoopMesh, film, spout]) {
    mesh.userData.moves = true;
    mesh.castShadow = false;
    mesh.renderOrder = 3;
  }
  const MANY = 110;
  const drops = new InstancedMesh(new SphereGeometry(0.0048, 10, 8), dropBlue, MANY);
  drops.renderOrder = 2;
  drops.frustumCulled = false;
  poolGroup.add(drops);
  const flying: { at: number; age: number; z: number; big: number }[] = [];

  // --- drive at the back ------------------------------------------------------------------------------------------------
  const pulley = kit.piece('riemenscheibe', [0, 0, 0.3]);
  const spokes = circle(PULLEY.r - 0.004);
  for (let i = 0; i < 5; i++) spokes.holes.push(new Path().absarc(Math.cos((i / 5) * 6.283) * 0.085, Math.sin((i / 5) * 6.283) * 0.085, 0.036, 0, Math.PI * 2, true) as Path);
  kit.plate(spokes, 0.01, steel, pulley, 0, 0.001);
  kit.turned('z', [[-0.009, PULLEY.r - 0.008], [-0.009, PULLEY.r + 0.003], [-0.007, PULLEY.r - 0.001], [0.007, PULLEY.r - 0.001], [0.009, PULLEY.r + 0.003], [0.009, PULLEY.r - 0.008]], steel, pulley, [0, 0, 0], 64);
  kit.bar('z', 0.02, 0.024, steelDark, pulley, [0, 0, 0], 6);
  const MOTOR: P2 = [-0.1, PULLEY.y];
  const motor = kit.piece('motor', [0, -0.05, 0.12]);
  kit.turned('z', [[0.06, 0], [0.06, 0.04], [0.068, 0.052], [0.19, 0.052], [0.198, 0.04], [0.198, 0]], steelDark, motor, [MOTOR[0], MOTOR[1], 0], 36);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    kit.box([0.012, 0.005, 0.09], copper, motor, [MOTOR[0] + Math.cos(a) * 0.051, MOTOR[1] + Math.sin(a) * 0.051, 0.129], 0.001, [0, 0, a]);
  }
  kit.box([0.02, 0.06, 0.05], steelDark, motor, [MOTOR[0], MOTOR[1] + 0.06, 0.13], 0.003);
  const rotor = kit.piece('motor', [0, -0.05, 0.3]);
  kit.bar('z', 0.006, 0.07, steel, rotor, [0, 0, 0.225], 16);
  kit.turned('z', [[0.234, 0], [0.234, PULLEY.small + 0.003], [0.237, PULLEY.small - 0.001], [0.253, PULLEY.small - 0.001], [0.256, PULLEY.small + 0.003], [0.256, 0]], chrome, rotor, [0, 0, 0], 28);
  const loop = beltLoop([0, 0], PULLEY.r, MOTOR, PULLEY.small);
  const belt = kit.piece('riemen', [0, 0, 0.42]);
  const band = new Shape(loop.map(([x, y, nx, ny]) => new Vector2(x + nx * 0.003, y + ny * 0.003)));
  band.holes.push(new Path(loop.map(([x, y]) => new Vector2(x, y))));
  kit.plate(band, 0.013, black, belt, PULLEY.z, 0);
  const around = loop.reduce((sum, p, i) => sum + Math.hypot(p[0] - loop[(i + 1) % loop.length][0], p[1] - loop[(i + 1) % loop.length][1]), 0);
  const beltMarks = Array.from({ length: 10 }, () => {
    const group = kit.piece('riemen', [0, 0, 0.42]);
    kit.box([0.008, 0.0012, 0.0132], yellow, group, [0, 0.0032, 0], 0);
    return group;
  });

  // --- springs and dampers --------------------------------------------------------------------------------------------------
  const springs = kit.piece('federn', [0, 0.1, 0]);
  const dampers = kit.piece('daempfer', [0, -0.02, 0]);
  for (const side of [-1, 1]) {
    const x = side * 0.19;
    const coil = Array.from({ length: 121 }, (_, i) => new Vector3(x + Math.cos(i * 0.6) * 0.0125, MID + 0.265 + (i / 120) * 0.07, 0.06 + Math.sin(i * 0.6) * 0.0125));
    kit.add(new TubeGeometry(new CatmullRomCurve3(coil), 240, 0.0022, 6), yellow, springs);
    kit.rod([x, MID + 0.335, 0.06], [x, HIGH - 0.03, 0.06], 0.003, steel, springs, 8);
    kit.rod([x, MID + 0.265, 0.06], [side * 0.172, MID + 0.236, 0.06], 0.003, steel, springs, 8);
    const [low, high]: P3[] = [[side * 0.245, 0.046, 0.06], [side * 0.172, MID - 0.235, 0.06]];
    const middle: P3 = [mix(low[0], high[0], 0.6), mix(low[1], high[1], 0.6), 0.06];
    kit.rod(low, middle, 0.013, steelDark, dampers, 20);
    kit.rod(middle, high, 0.007, chrome, dampers, 16);
    kit.box([0.04, 0.012, 0.04], steelDark, dampers, [low[0], 0.047, 0.06], 0.003);
  }

  // --- water ways ------------------------------------------------------------------------------------------------------------
  const DRAWER: P3 = [0.18, 0.772, -0.09];
  const drawer = kit.piece('schublade', [0.68, 0.16, -0.25]);
  kit.box([0.17, 0.004, 0.36], drawerWhite, drawer, [DRAWER[0], DRAWER[1] - 0.034, DRAWER[2]], 0);
  for (const x of [-0.083, -0.02, 0.083]) kit.box([0.004, 0.06, 0.36], drawerWhite, drawer, [DRAWER[0] + x, DRAWER[1] - 0.004, DRAWER[2]], 0);
  kit.box([0.17, 0.06, 0.004], drawerWhite, drawer, [DRAWER[0], DRAWER[1] - 0.004, DRAWER[2] + 0.18], 0);
  kit.box([0.19, 0.078, 0.014], enamel, drawer, [DRAWER[0], DRAWER[1] - 0.003, FRONT - 0.006], 0.004);
  kit.box([0.1, 0.012, 0.016], steelDark, drawer, [DRAWER[0], DRAWER[1] - 0.026, FRONT - 0.014], 0.004);
  kit.ball(1, powder, drawer, [DRAWER[0] + 0.03, DRAWER[1] - 0.034, -0.03], [0.045, 0.026, 0.08]);
  const VALVE: P3 = [0.18, 0.785, 0.24];
  const tap = kit.piece('ventil', [0.68, 0.16, 0.1]);
  kit.box([0.05, 0.04, 0.05], teal, tap, VALVE, 0.005);
  kit.bar('y', 0.013, 0.02, black, tap, [VALVE[0], VALVE[1] + 0.025, VALVE[2]], 20);
  kit.bar('z', 0.011, 0.06, steel, tap, [VALVE[0], VALVE[1], VALVE[2] + 0.055], 6);
  const pipeIn = new Hose(kit, 'zulauf', 0.0085, hoseRubber, BLUE, kit.piece(null, [0.68, 0.16, 0]), 20, 5);
  pipeIn.lay([[VALVE[0], VALVE[1], VALVE[2] - 0.02], [0.18, 0.795, 0.17], [0.18, 0.795, 0.08], [0.18, 0.78, 0.04]]);
  const pipeDown = new Hose(kit, 'zulauf', 0.014, hoseRubber, BLUE, kit.piece(null, [0.34, 0.1, 0]), 24, 5);
  const INLET: P3 = [Math.sin(2.5) * RO, MID - Math.cos(2.5) * RO, 0.05];
  pipeDown.lay([[0.17, 0.738, 0.05], [0.172, 0.72, 0.05], [INLET[0] + 0.006, INLET[1] + 0.02, 0.05], [INLET[0] - 0.002, INLET[1] - 0.004, 0.05]]);

  const PUMP: P3 = [-0.2, 0.095, -0.06];
  const pump = kit.piece('pumpe', [-0.3, -0.06, -0.25]);
  kit.turned('z', [[0, 0.03], [0, 0.036], [0.034, 0.036], [0.034, 0]], clear, pump, PUMP, 36);
  kit.turned('z', [[0.034, 0], [0.034, 0.028], [0.09, 0.028], [0.094, 0.02], [0.094, 0]], teal, pump, PUMP, 28);
  const wheel = kit.piece('pumpe', [-0.3, -0.06, -0.25]);
  for (let i = 0; i < 4; i++) kit.box([0.026, 0.004, 0.02], yellow, wheel, [Math.cos((i * Math.PI) / 2) * 0.014, Math.sin((i * Math.PI) / 2) * 0.014, 0.014], 0.001, [0, 0, (i * Math.PI) / 2]);
  kit.bar('z', 0.006, 0.026, steel, wheel, [0, 0, 0.014], 16);
  const sieve = kit.piece('sieb', [-0.3, -0.06, -0.45]);
  kit.turned('z', [[-0.17, 0.034], [-0.17, 0.0375], [0, 0.0375], [0, 0.03]], clear, sieve, PUMP, 32);
  for (let i = 0; i < 12; i++) kit.bar('z', 0.0018, 0.13, white, sieve, [PUMP[0] + Math.cos((i / 12) * 6.283) * 0.027, PUMP[1] + Math.sin((i / 12) * 6.283) * 0.027, PUMP[2] - 0.075], 6);
  for (const z of [-0.14, -0.1, -0.06, -0.02]) kit.turned('z', [[-0.0015, 0.0255], [-0.0015, 0.029], [0.0015, 0.029], [0.0015, 0.0255], [-0.0015, 0.0255]], white, sieve, [PUMP[0], PUMP[1], PUMP[2] + z], 28);
  kit.turned('z', [[-0.19, 0], [-0.19, 0.034], [-0.17, 0.038], [-0.168, 0]], yellow, sieve, PUMP, 28);
  kit.box([0.05, 0.01, 0.014], yellow, sieve, [PUMP[0], PUMP[1], PUMP[2] - 0.196], 0.003);
  const pipeSump = new Hose(kit, 'ablauf', 0.017, hoseRubber, BLUE, kit.piece(null, [-0.15, -0.05, -0.1]), 28, 5);
  pipeSump.lay([[0, MID - TUB.r - 0.04, 0.055], [-0.005, 0.125, 0.045], [-0.06, 0.098, -0.02], [-0.12, 0.1, -0.1], [PUMP[0] + 0.03, PUMP[1], PUMP[2] - 0.05]]);
  const pipeOut = new Hose(kit, 'ablauf', 0.013, hoseRubber, BLUE, kit.piece(null, [0.66, 0, 0.3]), 60, 5);
  pipeOut.lay([[PUMP[0], PUMP[1] + 0.034, PUMP[2] + 0.017], [-0.21, 0.17, 0], [-0.255, 0.22, 0.12], [-0.262, 0.36, 0.24], [-0.262, 0.62, 0.255], [-0.25, 0.75, 0.262], [-0.24, 0.76, 0.33], [-0.24, 0.6, 0.37], [-0.24, 0.3, 0.375]]);

  const base = kit.piece(null, [0, -0.1, 0]);
  kit.box([0.76, 0.045, 0.78], plinth, base, [0, -0.027, 0.06], 0.008);

  kit.bake();

  // --- state --------------------------------------------------------------------------------------------------------------------------
  let washer: Washer = parked();
  let slide = 0;
  let perforated = true;
  let riding = false;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let spawned = 0;
  let count = 0;

  /** The tub swings a little towards the heavy side, most while it passes its own slow swing. */
  const sway = (): P2 => {
    const w = speed(shown(washer.rpm));
    const own = 9;
    const [mx, my] = washer.pieces.reduce(([x, y], p) => [x + p.x, y + p.y], [0, 0]).map((v) => v / washer.pieces.length);
    const k = 0.09 * ((w * w) / (Math.abs(own * own - w * w) + 0.5 * own * w + 1));
    return washer.rpm < 1 ? [0, 0] : [clamp(mx * k, -0.006, 0.006), clamp(my * k, -0.006, 0.006)];
  };

  const arrange = (): void => {
    const [sx, sy] = sway();
    const [cx, cy] = [sx, MID + sy];
    for (const group of [tub, tubNear, ballast, heater, poolGroup, innerGroup]) kit.put(group, cx, cy, 0);
    for (const group of [drum, edge, plug, holeGroup, lifters, lifterNear, drumNear]) kit.put(group, cx, cy, 0, washer.angle);
    kit.put(pulley, cx, cy, PULLEY.z, washer.angle);
    kit.put(motor, cx, cy, 0);
    kit.put(rotor, cx + MOTOR[0], cy + MOTOR[1], 0, (washer.angle * PULLEY.r) / PULLEY.small);
    kit.put(belt, cx, cy, 0);
    beltMarks.forEach((group, i) => {
      let s = ((((i / beltMarks.length) * around + washer.angle * PULLEY.r) % around) + around) % around;
      for (let k = 0; k < loop.length; k++) {
        const [a, b] = [loop[k], loop[(k + 1) % loop.length]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (s <= long) {
          const t = s / long;
          kit.put(group, cx + mix(a[0], b[0], t), cy + mix(a[1], b[1], t), PULLEY.z, Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI);
          break;
        }
        s -= long;
      }
    });
    const wetness = washer.wet / (LAUNDRY.dry * LAUNDRY.soak);
    laundry.forEach(({ group, material, dry, soaked, z }, i) => {
      const p = washer.pieces[i];
      kit.put(group, cx + p.x, cy + p.y, z, p.turn);
      // Pressed flat at the wall.
      const flat = p.held ? smooth(100, 1200, washer.rpm) : 0;
      group.scale.set(1 + flat * 0.25, 1 - flat * 0.22, 1);
      if (flat) {
        const out = Math.atan2(p.x, -p.y);
        group.rotation.z = out;
        group.position.x += Math.sin(out) * flat * 0.012;
        group.position.y -= Math.cos(out) * flat * 0.012;
      }
      material.color.copy(dry).lerp(soaked, smooth(0, 1, wetness));
      material.roughness = mix(0.95, 0.5, wetness);
    });
    poolMesh.visible = washer.tub > 0.02;
    if (poolMesh.visible) pool.fill(level(washer.tub, TUB.r, TUB.deep));
    // Without holes: a ring when it turns fast, a puddle when it is slow.
    const up = smooth(sticks(DRUM.r), 160, washer.rpm);
    innerMesh.visible = washer.drum * (1 - up) > 0.02;
    if (innerMesh.visible) inner.fill(level(washer.drum * (1 - up), DRUM.r, DRUM.deep));
    hoopMesh.visible = washer.drum * up > 0.02;
    if (hoopMesh.visible) hoop.fill(ring(washer.drum * up));
    film.visible = washer.tap > 0 && perforated;
    const top = 0.19;
    const low = level(washer.drum * (1 - up), DRUM.r, DRUM.deep) - DRUM.r;
    spout.visible = washer.tap > 0 && !perforated;
    spout.position.set(0.05, (top + low) / 2, 0.03);
    spout.scale.set(0.006, (top - low) / 2, 0.006);
    holeGroup.visible = perforated;
    plug.visible = !perforated;
    const m = new Matrix4();
    for (let i = 0; i < MANY; i++) {
      const d = flying[i];
      if (!d) m.makeScale(0, 0, 0);
      else {
        const [x, y] = fly(d.at, d.age);
        m.makeScale(d.big, d.big, d.big).setPosition(x, y, d.z);
      }
      drops.setMatrixAt(i, m);
    }
    drops.instanceMatrix.needsUpdate = true;
    kit.put(wheel, PUMP[0], PUMP[1], PUMP[2], washer.gone * 14);
    // Water is only in the hoses while it flows.
    for (const [hose, full] of [[pipeIn, washer.tap > 0], [pipeDown, washer.tap > 0], [pipeSump, washer.pumping], [pipeOut, washer.pumping]] as const) {
      hose.press.value = 0.8;
      hose.group.children[1].visible = full;
    }
    // Groups of the laundry were turned after they were put, so only the places follow the slider here.
    const kept = laundry.map(({ group }) => group.position.clone());
    kit.setPhases(phases);
    pane.position.copy(door.position);
    pane.visible = door.visible;
    glass.opacity = 0.2 * Math.max(1 - phases.cut, Math.min(1, phases.apart * 3));
    if (washer.rpm > 100) laundry.forEach(({ group }, i) => group.position.copy(kept[i]));
  };

  const step = (dt: number): boolean => {
    const before = washer;
    washer = advance(washer, dt, slide, perforated);
    const [came, went] = [before.tap - washer.tap, washer.gone - before.gone];
    pipeIn.flow(came * 0.0004);
    pipeDown.flow(came * 0.0008);
    pipeSump.flow(went * 0.0012);
    pipeOut.flow(went * 0.0008);
    // Drops from the holes.
    const busy = flying.length > 0;
    for (const d of flying) d.age += dt;
    for (let i = flying.length - 1; i >= 0; i--) if (flying[i].age > 0.18 + landing(flying[i].at)) flying.splice(i, 1);
    if (perforated && washer.out > 0) {
      spawned += (10 + washer.out * 45) * dt;
      while (spawned > 1 && flying.length < MANY) {
        spawned -= 1;
        count++;
        // Holes that pass by, spread evenly.
        const hole = Math.round((count * 0.618034) * DRUM.holes) % DRUM.holes;
        flying.push({ at: (hole / DRUM.holes) * Math.PI * 2 + washer.angle, age: 0, z: 0.004 + (count % 5) * 0.034, big: 0.7 + (count % 4) * 0.16 });
      }
      spawned = Math.min(spawned, 1);
    }
    const moves =
      busy ||
      flying.length > 0 ||
      washer.angle !== before.angle ||
      washer.pieces !== before.pieces ||
      (['rpm', 'tap', 'gone'] as const).some((key) => washer[key] !== before[key]) ||
      (['tub', 'wet', 'drum'] as const).some((key) => Math.abs(washer[key] - before[key]) > 1e-6);
    if (moves) arrange();
    return moves;
  };

  arrange();

  // --- ride: one drop from the tap to the drain ------------------------------------------------------------------------------------------------
  // The whole wash is calculated once; the ride looks up the moment that belongs to each place.
  const wash: Washer[] = [];
  {
    let s: Washer = { ...parked(), tap: FILL.litres };
    for (let i = 0; i < 60 * 40; i++) {
      wash.push(s);
      s = advance(s, 1 / 60, i < 60 * 9 ? 0 : i < 60 * 18 ? 0.45 : 1, true);
    }
  }
  const SPINS = wash.findIndex((s) => s.rpm > 420);
  const MINE = 2;
  // The drop leaves where it can be seen well: at the top right, seen from the front.
  const OUT = wash.findIndex((s, i) => i > SPINS + 24 && s.pieces[MINE].x < -0.09 && s.pieces[MINE].y > 0.05);
  /** Place on the path and the second of the wash. */
  const TIMES: P2[] = [[0, 0.2], [0.22, 7.5], [0.34, 11], [0.52, 14.6], [0.54, SPINS / 60], [0.68, OUT / 60], [0.76, OUT / 60 + 0.5], [1, OUT / 60 + 3.5]];
  const momentAt = (s: number): Washer => {
    const i = Math.max(1, TIMES.findIndex(([at], k) => k > 0 && s <= at));
    const [a, b] = [TIMES[i - 1], TIMES[i]];
    return wash[clamp(Math.round(mix(a[1], b[1], (s - a[0]) / (b[0] - a[0])) * 60), 0, wash.length - 1)];
  };
  const NEAR = -0.012;
  const inLaundry = (s: number, v: Vector3): Vector3 => {
    const p = momentAt(s).pieces[MINE];
    const out = smooth(0.54, 0.6, s);
    const k = mix(1, (DRUM.r - 0.02) / Math.hypot(p.x, p.y), out);
    return v.set(p.x * k, MID + p.y * k, mix(0.02, NEAR, out));
  };
  const EXIT = 0.68;
  const leave = inLaundry(EXIT, new Vector3());
  const leaveAt = Math.atan2(leave.y - MID, leave.x);
  const poolAt = level(momentAt(0.3).tub, TUB.r, TUB.deep) - TUB.r;
  const first = momentAt(0.34).pieces[MINE];
  const track = new Track()
    .run(0.07, (t, v) => pipeIn.point(t, v))
    .run(0.13, line([0.18, 0.775, 0.03], [0.175, 0.752, -0.03]))
    .run(0.16, line([0.175, 0.752, -0.03], [0.17, 0.738, 0.05]))
    .run(0.21, (t, v) => pipeDown.point(t, v))
    .run(0.28, (t, v) => {
      const a = mix(2.5, 0.42, t);
      return v.set(Math.sin(a) * (TUB.r - 0.008), MID - Math.cos(a) * (TUB.r - 0.008), mix(0.05, NEAR, t));
    })
    .run(0.34, (t, v) => v.set(mix(Math.sin(0.42) * (TUB.r - 0.008), first.x, t), MID + mix(-Math.cos(0.42) * (TUB.r - 0.008), first.y, smooth(0, 1, t)) + Math.sin(t * Math.PI) * 0.4 * Math.max(0, poolAt + 0.2), mix(NEAR, 0.02, t)))
    .run(EXIT, (t, v) => inLaundry(mix(0.34, EXIT, t), v))
    .run(0.72, (t, v) => {
      const [x, y] = fly(leaveAt, t * 0.18);
      return v.set(mix(leave.x, x, smooth(0, 0.3, t)), mix(leave.y, MID + y, smooth(0, 0.3, t)), NEAR);
    })
    .run(0.79, (t, v) => {
      const [x, y] = fly(leaveAt, 0.18 + t * landing(leaveAt));
      return v.set(x, MID + y, NEAR);
    })
    .run(0.81, line([0, MID - TUB.r + 0.007, NEAR], [0, MID - TUB.r - 0.04, 0.055]))
    .run(0.88, (t, v) => pipeSump.point(t, v))
    .run(0.9, line([PUMP[0] + 0.03, PUMP[1], PUMP[2] - 0.05], [PUMP[0], PUMP[1] + 0.034, PUMP[2] + 0.017]))
    .run(1, (t, v) => pipeOut.point(t * 0.75, v));

  return {
    root,
    home: { direction: [3, 1.6, -8], target: [0, 2.08, 0], size: [4.2, 5], apartZoom: 1.25, apartShift: [-1.7, 1.1, 0] },
    footprint: [2, 2.1],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      if (!on) slide = 0;
    },
    input(control, value) {
      if (control === 'tempo') slide = clamp(value);
      if (control === 'wasser' && value > 0.5 && washer.tap === 0) {
        const inside = washer.tub + washer.wet + washer.drum;
        washer = { ...washer, tap: Math.max(0, FILL.litres - inside), gone: 0 };
      }
    },
    value: (control) => (control === 'tempo' ? slide : 0),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      perforated = !on;
      if (on) {
        // Wet laundry and the rest of the water, and off it goes.
        const wet = LAUNDRY.dry * LAUNDRY.soak;
        washer = { ...washer, wet, drum: 6, tub: 0, tap: 0 };
        slide = 1;
      }
      arrange();
    },
    pathAt: (s, v) => track.at(s, v).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      riding = s !== null;
      flying.length = 0;
      if (s === null) {
        washer = parked();
        slide = 0;
      } else washer = momentAt(s);
      if (s !== null && s > EXIT - 0.06 && s < 0.86) for (let i = 0; i < 26; i++) flying.push({ at: (((i * 7) % DRUM.holes) / DRUM.holes) * Math.PI * 2 + washer.angle, age: (i * 0.137 + s * 6) % 0.9, z: 0.004 + (i % 5) * 0.034, big: 0.9 });
      arrange();
    },
  };
}

/** Way of a drop: straight on out of its hole to the wall of the tub, then down along the wall. */
const REACH = TUB.r - 0.006;
const HIT = Math.sqrt(REACH ** 2 - DRUM.r ** 2);
function fly(at: number, age: number): P2 {
  const t = Math.min(1, age / 0.18);
  const [c, s] = [Math.cos(at), Math.sin(at)];
  if (t < 1) return [c * DRUM.r - s * HIT * t, s * DRUM.r + c * HIT * t];
  const from = fromLow(at);
  const k = Math.min(1, (age - 0.18) / landing(at));
  const a = from * (1 - k * k);
  return [Math.sin(a) * REACH, -Math.cos(a) * REACH];
}
/** Where a drop hits the wall, as an angle from the lowest point, -pi to pi. */
function fromLow(at: number): number {
  const a = at + Math.acos(DRUM.r / REACH) + Math.PI / 2;
  return Math.atan2(Math.sin(a), Math.cos(a));
}
const landing = (at: number): number => 0.25 + 0.28 * Math.sqrt(Math.abs(fromLow(at)));

/** Open belt around two pulleys: points with their outward direction, in the way the drum turns. */
function beltLoop([x1, y1]: P2, r1: number, [x2, y2]: P2, r2: number): [number, number, number, number][] {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const dir = Math.atan2(y2 - y1, x2 - x1);
  const open = Math.acos((r1 - r2) / d);
  const points: [number, number, number, number][] = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const a = dir + open + (i / N) * (2 * Math.PI - 2 * open);
    points.push([x1 + r1 * Math.cos(a), y1 + r1 * Math.sin(a), Math.cos(a), Math.sin(a)]);
  }
  for (let i = 0; i <= N; i++) {
    const a = dir - open + (i / N) * 2 * open;
    points.push([x2 + r2 * Math.cos(a), y2 + r2 * Math.sin(a), Math.cos(a), Math.sin(a)]);
  }
  return points;
}

/** Water lying in a round tank: cut face in front and the surface. */
class Pool {
  readonly geometry = new BufferGeometry();
  private readonly n = 40;
  private readonly position: BufferAttribute;
  constructor(
    private readonly r: number,
    private readonly deep: number,
  ) {
    const row = this.n + 1;
    this.position = new BufferAttribute(new Float32Array(row * 4 * 3), 3);
    const normal = new BufferAttribute(new Float32Array(row * 4 * 3), 3);
    const index: number[] = [];
    for (let i = 0; i <= this.n; i++) {
      for (const k of [0, 1]) normal.setXYZ(k * row + i, 0, 0, -1);
      for (const k of [2, 3]) normal.setXYZ(k * row + i, 0, 1, 0);
      if (i === this.n) continue;
      for (const k of [0, 2]) {
        const [a, b] = [k * row + i, (k + 1) * row + i];
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', normal);
    this.geometry.setIndex(index);
  }
  fill(h: number): void {
    const { r, n, deep } = this;
    const y = h - r;
    const half = Math.sqrt(Math.max(0, r * r - y * y));
    const row = n + 1;
    for (let i = 0; i <= n; i++) {
      const x = -half + (2 * half * i) / n;
      this.position.setXYZ(i, x, Math.min(y, -Math.sqrt(Math.max(0, r * r - x * x))), -0.001);
      this.position.setXYZ(row + i, x, y, -0.001);
      this.position.setXYZ(2 * row + i, x, y, -0.001);
      this.position.setXYZ(3 * row + i, x, y, deep);
    }
    this.position.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}

/** Ring of water pressed against the wall of the drum. */
class Hoop {
  readonly geometry = new BufferGeometry();
  private readonly n = 72;
  private readonly position: BufferAttribute;
  constructor(
    private readonly r: number,
    private readonly deep: number,
  ) {
    const row = this.n + 1;
    this.position = new BufferAttribute(new Float32Array(row * 4 * 3), 3);
    const normal = new BufferAttribute(new Float32Array(row * 4 * 3), 3);
    const index: number[] = [];
    for (let i = 0; i <= this.n; i++) {
      const a = (i / this.n) * Math.PI * 2;
      for (const k of [0, 1]) normal.setXYZ(k * row + i, 0, 0, -1);
      for (const k of [2, 3]) normal.setXYZ(k * row + i, -Math.cos(a), -Math.sin(a), 0);
      if (i === this.n) continue;
      for (const k of [0, 2]) {
        const [p, q] = [k * row + i, (k + 1) * row + i];
        index.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', normal);
    this.geometry.setIndex(index);
  }
  fill(thick: number): void {
    const { r, n, deep } = this;
    const row = n + 1;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      this.position.setXYZ(i, c * r, s * r, -0.001);
      for (const k of [1, 2]) this.position.setXYZ(k * row + i, c * (r - thick), s * (r - thick), -0.001);
      this.position.setXYZ(3 * row + i, c * (r - thick), s * (r - thick), deep);
    }
    this.position.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}
