import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type IUniform,
  type MeshPhysicalMaterial,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hose, Track, line, shape, still, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { ARM, AXES, START, STROKE, place, push, sink, solve, type Axis, type Lengths, type P } from './motion';

const OIL: [string, string] = ['#F3CB6E', '#F08300'];
const WEDGE = 2.35;

/** Excavator, metres. Forward is +x, up is +y, the operator's left (the side we look at) is -z. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  const paint = palette.shell('#E3A21A', 0.42, 0, { clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const dark = palette.shell('#4A555A', 0.46, 0.1, { clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const bucketSteel = palette.shell('#535D61', 0.44, 0.55);
  const chain = palette.shell('#4B5053', 0.55, 0.6);
  const rubber = palette.shell('#262C2E', 0.62);
  const cushion = palette.shell('#23292B', 0.7);
  const pane = palette.solid('#BFD3D6', 0.05, 0, { transparent: true, opacity: 0.2, depthWrite: false });
  const engineGreen = palette.solid('#6F8A86', 0.5, 0.25);
  const lamp = palette.solid('#FFF6DE', 0.2);
  const red = palette.solid('#C23A2C', 0.4);

  // --- tracks ----------------------------------------------------------------
  const L = 1.12;
  const R = 0.36;
  for (const side of [-1, 1]) {
    const away: P3 = [0, 0, side * 1.15];
    const frame = kit.piece('fahrwerk', away);
    kit.put(frame, 0, 0.405, side * 0.95);
    kit.plate(shape([[-0.95, -0.2, 0.08], [0.95, -0.2, 0.08], [1.02, 0.02, 0.1], [0.8, 0.17, 0.12], [-0.8, 0.17, 0.12], [-1.02, 0.02, 0.1]]), 0.24, dark, frame, 0, 0.02);
    for (let i = -3; i <= 3; i++) {
      kit.bar('z', 0.1, 0.3, steelDark, frame, [i * 0.27, -0.245, 0], 28);
      kit.bar('z', 0.05, 0.33, steel, frame, [i * 0.27, -0.245, 0], 20);
    }
    for (const x of [-0.4, 0.4]) kit.bar('z', 0.065, 0.26, steelDark, frame, [x, 0.27, 0], 24);
    kit.bar('z', R * 0.88, 0.1, steelDark, frame, [L, 0, 0], 48);
    kit.bar('z', R * 0.7, 0.16, dark, frame, [L, 0, 0], 40);
    kit.bar('z', 0.09, 0.3, steel, frame, [L, 0, 0], 28);

    const wheel = kit.piece('antriebsrad', [-0.55, 0, side * 1.15]);
    kit.put(wheel, -L, 0.405, side * 0.95);
    const gear = new Shape();
    const teeth = 13;
    for (let i = 0; i <= teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const r = i % 4 < 2 ? R * 0.93 : R * 0.8;
      if (i) gear.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else gear.moveTo(r, 0);
    }
    kit.plate(gear, 0.09, steelDark, wheel, 0, 0.008);
    kit.bar('z', 0.19, 0.3, dark, wheel, [0, 0, 0], 36);
    kit.bar('z', 0.12, 0.33, steel, wheel, [0, 0, 0], 32);
    for (let i = 0; i < 9; i++) kit.bar('z', 0.014, 0.315, steelDark, wheel, [Math.cos(i * 0.698) * 0.155, Math.sin(i * 0.698) * 0.155, 0], 6);

    const belt = kit.piece('kette', [0, 0, side * 1.7]);
    kit.put(belt, 0, 0.405, side * 0.95);
    layChain(belt, chain, L, R);
  }

  // --- undercarriage and slewing ring ------------------------------------------
  const under = kit.piece('fahrwerk');
  kit.box([1.1, 0.2, 1.7], dark, under, [0, 0.47, 0]);
  kit.box([0.9, 0.2, 0.9], dark, under, [0, 0.62, 0]);
  const ring = kit.piece('drehkranz', [0, 0.32, 0]);
  kit.put(ring, 0, 0.76);
  kit.bar('y', 0.49, 0.06, steel, ring, [0, 0, 0], 72);
  kit.bar('y', 0.56, 0.05, steelDark, ring, [0, 0.05, 0], 72);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    kit.add(new BoxGeometry(0.04, 0.05, 0.026), steel, ring, [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5], [0, a, 0]);
  }

  // --- upper structure -----------------------------------------------------------
  const up: P3 = [0, 0.72, 0];
  const deck = kit.piece('oberwagen', up);
  const deckPlate = kit.plate(
    shape([[-1.3, -1.08, 0.12], [1.0, -1.08, 0.12], [1.0, -0.36, 0.04], [1.32, -0.34, 0.05], [1.32, 0.34, 0.05], [1.0, 0.36, 0.04], [1.0, 1.08, 0.12], [-1.3, 1.08, 0.12]]),
    0.13, dark, deck, 0, 0.015,
  );
  deckPlate.rotation.x = Math.PI / 2;
  deckPlate.position.y = 0.92;
  kit.box([0.16, 0.18, 0.66], dark, deck, [1.2, 0.95, 0], 0.03);

  const weight = kit.piece('gegengewicht', [-0.75, 0.72, 0]);
  const curve = new Shape();
  curve.moveTo(-1.16, -1.08);
  curve.lineTo(-1.3, -1.08);
  curve.bezierCurveTo(-1.62, -1.0, -1.74, -0.5, -1.74, 0);
  curve.bezierCurveTo(-1.74, 0.5, -1.62, 1.0, -1.3, 1.08);
  curve.lineTo(-1.16, 1.08);
  curve.closePath();
  const block = kit.plate(curve, 0.72, dark, weight, 0, 0.045);
  block.rotation.x = Math.PI / 2;
  block.position.y = 1.3;

  // Hood: the near wall has a window that is cut open.
  const hood = kit.piece('haube', [-0.05, 1.75, 0]);
  const wall: Corner[] = [[-1.2, 0.98, 0.02], [-0.02, 0.98, 0.02], [-0.02, 1.78, 0.06], [-1.12, 1.78, 0.14], [-1.2, 1.66, 0.08]];
  const window: Corner[] = [[-1.05, 1.1, 0.07], [-0.14, 1.1, 0.07], [-0.14, 1.63, 0.07], [-1.05, 1.63, 0.07]];
  const grown = window.map(([x, y, r]): Corner => [x + Math.sign(x + 0.6) * 0.02, y + Math.sign(y - 1.36) * 0.02, (r ?? 0) + 0.02]);
  kit.plate(shape(wall, window), 0.05, paint, hood, -1.045, 0.012);
  const rim = kit.plate(shape(grown, window), 0.056, cut, hood, -1.045, 0.001);
  rim.userData.moves = true;
  kit.plate(shape(wall), 0.05, paint, hood, 1.045, 0.012);
  kit.box([1.12, 0.05, 2.1], paint, hood, [-0.57, 1.765, 0], 0.02);
  kit.box([0.05, 0.78, 2.06], dark, hood, [-0.04, 1.38, 0]);
  for (let i = 0; i < 9; i++) kit.box([0.62, 0.014, 0.05], black, hood, [-0.62, 1.796, -0.52 + i * 0.1], 0.005);
  kit.bar('y', 0.055, 0.42, steelDark, hood, [-0.95, 1.97, 0.45]);
  kit.bar('y', 0.075, 0.26, steel, hood, [-0.95, 1.95, 0.45]);
  const door = kit.piece('haube', [0, 1.75, -0.7]);
  kit.plate(shape(window.map(([x, y, r]): Corner => [x, y, r])), 0.05, paint, door, -1.045, 0.01);
  kit.box([0.26, 0.045, 0.02], dark, door, [-0.6, 1.53, -1.078], 0.01);
  for (let i = 0; i < 5; i++) kit.box([0.5, 0.012, 0.012], dark, door, [-0.6, 1.2 + i * 0.05, -1.072], 0.004);
  kit.lid(door, [0, 0, -0.55]);

  // --- engine, pump, valve block, tank ---------------------------------------------
  const engine = kit.piece('motor', [-0.1, 0.72, -1.15]);
  kit.put(engine, -0.7, 1.25, -0.72);
  kit.box([0.62, 0.32, 0.34], engineGreen, engine, [0, 0, 0], 0.03);
  kit.box([0.58, 0.1, 0.26], steel, engine, [0, 0.21, 0], 0.03);
  for (let i = 0; i < 4; i++) {
    kit.bar('z', 0.03, 0.12, steel, engine, [-0.21 + i * 0.14, 0.11, -0.18], 20);
    kit.bar('y', 0.022, 0.09, black, engine, [-0.21 + i * 0.14, 0.29, 0], 16);
  }
  for (let i = 0; i < 6; i++) kit.box([0.015, 0.22, 0.02], engineGreen, engine, [-0.23 + i * 0.092, -0.03, -0.175], 0.004);
  const fan = new Group();
  fan.position.set(-0.36, 0.02, 0);
  engine.add(fan);
  for (let i = 0; i < 6; i++) kit.box([0.012, 0.15, 0.05], black, fan, [0, Math.cos((i * Math.PI) / 3) * 0.09, Math.sin((i * Math.PI) / 3) * 0.09], 0.004, [(i * Math.PI) / 3, 0.35, 0]);
  kit.bar('x', 0.035, 0.05, steel, fan);

  const pump = kit.piece('pumpe', [0.45, 0.72, -1.15]);
  kit.put(pump, -0.24, 1.25, -0.72);
  kit.turned('x', [[-0.14, 0], [-0.14, 0.09], [-0.09, 0.09], [-0.06, 0.12], [0.12, 0.12], [0.15, 0.09], [0.15, 0]], steel, pump);
  for (let i = 0; i < 6; i++) kit.bar('x', 0.013, 0.02, steelDark, pump, [0.155, Math.cos(i * 1.047) * 0.07, Math.sin(i * 1.047) * 0.07], 6);
  const shaft = new Group();
  pump.add(shaft);
  kit.bar('x', 0.03, 0.1, chrome, shaft, [-0.18, 0, 0], 20);
  kit.box([0.05, 0.085, 0.028], steelDark, shaft, [-0.18, 0, 0], 0.006);

  const valve = kit.piece('ventil', [0.1, 1.3, 0.2]);
  kit.put(valve, 0.2, 1.2, 0.08);
  kit.box([0.22, 0.2, 0.34], steelDark, valve, [0, 0, 0], 0.015);
  const spools: Record<Axis, Group> = { boom: new Group(), arm: new Group(), bucket: new Group() };
  AXES.forEach((axis, i) => {
    const z = -0.11 + i * 0.11;
    kit.box([0.24, 0.07, 0.085], steel, valve, [0, 0.03, z], 0.01);
    spools[axis].position.set(0, 0.03, z);
    valve.add(spools[axis]);
    kit.bar('x', 0.02, 0.36, chrome, spools[axis], [0, 0, 0], 20);
    kit.bar('x', 0.03, 0.03, red, spools[axis], [0.18, 0, 0], 20);
  });

  const tank = kit.piece('tank', [0.25, 0.72, 1.35]);
  kit.put(tank, 0.46, 1.29, 0.7);
  kit.box([0.95, 0.62, 0.72], paint, tank, [0, 0, 0], 0.05);
  kit.bar('y', 0.07, 0.05, black, tank, [-0.26, 0.34, 0.02]);
  const tankPress: IUniform<number> = { value: 0 };
  const tankOil = palette.liquid(OIL[0], OIL[1], tankPress);
  const pool = kit.add(still(new RoundedBoxGeometry(0.86, 0.4, 0.62, 2, 0.03)), tankOil, tank, [0, -0.07, 0]);
  pool.castShadow = false;

  // --- cab ---------------------------------------------------------------------------
  const cab = kit.piece('kabine', [0.35, 1.45, -0.75]);
  const side: Corner[] = [[0.02, 0.98, 0.03], [0.98, 0.98, 0.06], [1.02, 1.5, 0.05], [0.86, 2.56, 0.16], [0.06, 2.56, 0.1]];
  const bigPane: Corner[] = [[0.44, 1.12, 0.06], [0.9, 1.12, 0.08], [0.945, 1.5, 0.05], [0.8, 2.46, 0.1], [0.44, 2.46, 0.05]];
  const smallPane: Corner[] = [[0.1, 1.62, 0.05], [0.38, 1.62, 0.04], [0.38, 2.46, 0.04], [0.13, 2.46, 0.06]];
  for (const z of [-1.03, -0.31]) {
    kit.plate(shape(side, bigPane, smallPane), 0.06, dark, cab, z, 0.012);
    for (const p of [bigPane, smallPane]) kit.plate(shape(p), 0.01, pane, cab, z, 0).castShadow = false;
  }
  kit.box([0.9, 0.08, 0.84], paint, cab, [0.44, 2.58, -0.67], 0.035);
  kit.box([0.05, 0.62, 0.7], dark, cab, [0.045, 1.3, -0.67]);
  const windscreen = kit.add(new PlaneGeometry(0.66, 1.02), pane, cab, [0.945, 1.98, -0.67]);
  windscreen.rotation.set(-0.15, Math.PI / 2, 0, 'YXZ');
  windscreen.castShadow = false;
  kit.box([0.05, 0.05, 0.7], dark, cab, [0.995, 1.47, -0.67]);
  kit.box([0.04, 0.48, 0.7], dark, cab, [1.0, 1.22, -0.67]);
  tube(kit, [[0.4, 1.55, -1.07], [0.4, 1.55, -1.13], [0.4, 1.8, -1.14], [0.4, 2.2, -1.13], [0.4, 2.2, -1.07]], 0.014, steelDark, cab);
  for (const z of [-0.95, -0.39]) {
    kit.box([0.06, 0.09, 0.13], black, cab, [0.9, 2.66, z]);
    kit.box([0.012, 0.065, 0.105], lamp, cab, [0.934, 2.66, z], 0.004);
  }
  const seat = kit.piece('sitz', [0.35, 0.78, -0.75]);
  kit.box([0.42, 0.12, 0.42], cushion, seat, [0.42, 1.42, -0.67], 0.05);
  kit.box([0.12, 0.56, 0.4], cushion, seat, [0.2, 1.72, -0.67], 0.05, [0, 0, 0.12]);
  kit.box([0.1, 0.16, 0.24], cushion, seat, [0.15, 2.08, -0.67], 0.04, [0, 0, 0.12]);
  kit.box([0.36, 0.3, 0.36], cushion, seat, [0.42, 1.2, -0.67]);
  const sticks = kit.piece('hebel', [0.35, 0.78, -0.75]);
  const stick = (z: number): Group => {
    kit.box([0.36, 0.09, 0.1], cushion, sticks, [0.52, 1.56, z], 0.03);
    const s = new Group();
    s.position.set(0.64, 1.6, z);
    sticks.add(s);
    kit.bar('y', 0.016, 0.16, steel, s, [0, 0.08, 0], 14, 0.012);
    kit.ball(0.034, red, s, [0, 0.18, 0], [1, 1.4, 1]);
    return s;
  };
  // Usual layout: left stick moves the arm, right stick the boom (fore and aft) and the bucket (sideways).
  const leftStick = stick(-0.93);
  const rightStick = stick(-0.41);

  // --- boom, arm, bucket ----------------------------------------------------------------
  const boom = kit.piece('ausleger', [0.35, 1.25, 0]);
  kit.plate(shape([[-0.13, -0.1, 0.09], [0.2, -0.13, 0.1], [1.35, 0.36, 0.5], [1.75, 0.38, 0.4], [3.2, -0.1, 0.1], [3.37, -0.04, 0.08], [3.36, 0.1, 0.08], [1.95, 0.82, 0.45], [1.3, 0.84, 0.5], [-0.05, 0.16, 0.12]]), 0.3, paint, boom, 0, 0.022);
  for (const z of [-0.156, 0.156]) kit.bar('z', 0.15, 0.02, paint, boom, [1.42, 0.5, z], 40);
  for (const z of [-0.09, 0.09]) kit.plate(shape([[1.4, 0.7, 0.03], [1.95, 0.7, 0.03], [1.78, 1.02, 0.08], [1.62, 1.02, 0.08]]), 0.05, paint, boom, z, 0.01);
  kit.pin(0, 0, 0.44, 0.055, boom);
  kit.pin(ARM.boomLength, 0, 0.4, 0.05, boom);
  kit.pin(...ARM.boomPin, 0.66, 0.045, boom);
  kit.pin(...ARM.armCylinderFoot, 0.28, 0.04, boom);

  const arm = kit.piece('stiel', [0.75, 0.75, 0]);
  const A = ARM.armLength;
  kit.plate(shape([[-0.55, 0.0, 0.08], [-0.5, 0.14, 0.08], [0.0, 0.27, 0.2], [0.35, 0.24, 0.3], [A + 0.05, 0.09, 0.07], [A + 0.08, -0.07, 0.07], [0.2, -0.16, 0.2], [-0.12, -0.14, 0.1]]), 0.24, paint, arm, 0, 0.02);
  for (const z of [-0.09, 0.09]) kit.plate(shape([[0.02, 0.18, 0.02], [0.42, 0.18, 0.02], [0.3, 0.42, 0.07], [0.14, 0.42, 0.07]]), 0.045, paint, arm, z, 0.01);
  kit.pin(0, 0, 0.42, 0.05, arm);
  kit.pin(...ARM.armRear, 0.3, 0.04, arm);
  kit.pin(...ARM.bucketCylinderFoot, 0.28, 0.038, arm);
  kit.pin(A, 0, 0.4, 0.045, arm);

  const bucket = kit.piece('loeffel', [0.55, -0.35, 0]);
  const back = new CatmullRomCurve3(
    ([[-0.1, -0.09], [0.32, -0.02], [0.44, -0.2], [0.45, -0.42], [0.34, -0.62], [0.12, -0.75], [-0.2, -0.79], [-0.42, -0.77]] as P2[]).map(([x, y]) => new Vector3(x, y, 0)),
    false, 'catmullrom', 0.35,
  ).getPoints(44).map((p) => new Vector2(p.x, p.y));
  const inner = back.map((p, i) => {
    const t = (back[i + 1] ?? p).clone().sub(back[i - 1] ?? p).normalize();
    return new Vector2(p.x + t.y * 0.028, p.y - t.x * 0.028);
  });
  kit.plate(new Shape([...back, ...inner.reverse()]), 0.78, bucketSteel, bucket, 0, 0.004);
  for (const z of [-0.385, 0.385]) kit.plate(new Shape(back.map((p) => p.clone())), 0.03, bucketSteel, bucket, z, 0.005);
  for (const z of [-0.065, 0.065]) kit.plate(shape([[-0.08, -0.12, 0.02], [0.36, -0.05, 0.02], [0.33, 0.1, 0.07], [0.2, 0.1, 0.06], [0.06, 0.06, 0.05], [-0.08, 0.06, 0.06]]), 0.045, bucketSteel, bucket, z, 0.008);
  for (let i = 0; i < 5; i++) kit.plate(shape([[-0.38, -0.815, 0.01], [-0.38, -0.735, 0.01], [-0.5, -0.735, 0.01], [-0.62, -0.755, 0.004], [-0.62, -0.765, 0.004]]), 0.075, steel, bucket, -0.34 + i * 0.17, 0.008);

  const rockers = kit.piece('umlenkung', [1.15, 0.2, 0]);
  const links = kit.piece('umlenkung', [1.15, 0.2, 0]);
  const strut = (group: Group, length: number, z: number): void => {
    for (const s of [-1, 1]) kit.plate(shape([[-0.06, -0.05, 0.05], [length + 0.06, -0.05, 0.05], [length + 0.06, 0.05, 0.05], [-0.06, 0.05, 0.05]]), 0.045, dark, group, s * z, 0.008);
  };
  strut(rockers, ARM.rockerLength, 0.17);
  strut(links, ARM.linkLength, 0.115);
  kit.pin(0, 0, 0.4, 0.035, rockers);
  kit.pin(ARM.rockerLength, 0, 0.4, 0.035, rockers);
  kit.pin(0, 0, 0.3, 0.035, links);

  // --- hydraulic cylinders -------------------------------------------------------------
  const opening: IUniform<number> = { value: 0 };
  const cylinders = {
    boomNear: new Ram(kit, 'hubzylinder', -0.26, 0.088, 1.02, opening, dark, [0.45, 0.3, -1.0]),
    boomFar: new Ram(kit, 'hubzylinder', 0.26, 0.088, 1.02, null, dark, [0.45, 0.3, 0.7]),
    arm: new Ram(kit, 'stielzylinder', 0, 0.085, 1.22, opening, dark, [0.1, 1.3, 0]),
    bucket: new Ram(kit, 'loeffelzylinder', 0, 0.07, 0.82, opening, dark, [1.35, 0.6, 0]),
  };
  const rams: Record<Axis, Ram[]> = { boom: [cylinders.boomNear, cylinders.boomFar], arm: [cylinders.arm], bucket: [cylinders.bucket] };

  // --- hoses -----------------------------------------------------------------------------
  const lines = kit.piece('schlauch', [0.2, 2.2, 0.9]);
  const hose = (r: number, segments?: number): Hose => new Hose(kit, 'schlauch', r, rubber, OIL, lines, segments);
  const suction = hose(0.036, 40);
  const pressure = hose(0.028, 40);
  const drain = hose(0.032, 30);
  const supply: Record<Axis, [Hose, Hose][]> = {
    boom: [[hose(0.02, 40), hose(0.02, 40)], [hose(0.02, 40), hose(0.02, 40)]],
    arm: [[hose(0.019), hose(0.019)]],
    bucket: [[hose(0.018, 110), hose(0.018, 110)]],
  };
  suction.lay([[0.1, 1.12, 0.45], [-0.1, 1.08, 0.2], [-0.16, 1.05, -0.3], [-0.22, 1.08, -0.62], [-0.24, 1.14, -0.7]]);
  pressure.lay([[-0.24, 1.36, -0.74], [-0.2, 1.5, -0.62], [-0.08, 1.5, -0.35], [0.02, 1.36, -0.05], [0.09, 1.24, 0.06]]);
  drain.lay([[0.2, 1.1, 0.24], [0.22, 1.06, 0.34], [0.3, 1.08, 0.42], [0.36, 1.14, 0.46]]);

  // --- the leak ------------------------------------------------------------------------------
  const spill = new Group();
  root.add(spill);
  const splash = palette.liquid(OIL[0], OIL[1], { value: 0.6 });
  const drops = new InstancedMesh(still(new SphereGeometry(0.022, 10, 8)), splash, 70);
  drops.frustumCulled = false;
  drops.count = 0;
  const puddle = kit.add(still(new CylinderGeometry(1, 1, 0.012, 48)), splash, spill, [1.35, 0.008, -0.55]);
  puddle.scale.set(0.001, 1, 0.001);
  puddle.castShadow = false;
  puddle.userData.moves = true;
  spill.add(drops);
  const flying: { at: Vector3; speed: Vector3 }[] = [];
  const hole = new Vector3();
  let puddleSize = 0;

  kit.bake();

  // --- state ------------------------------------------------------------------------------------
  let lengths: Lengths = { ...START };
  /** How the arm stood before the ride. */
  let kept: Lengths | null = null;
  let pose = solve(lengths);
  const levers: Record<Axis, number> = { boom: 0, arm: 0, bucket: 0 };
  const eased: Record<Axis, number> = { boom: 0, arm: 0, bucket: 0 };
  let running = false;
  let leaking = false;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };

  const arrange = (): void => {
    pose = solve(lengths);
    kit.put(boom, ...ARM.foot, 0, pose.boom);
    kit.put(arm, ...pose.tip, 0, pose.arm);
    kit.put(bucket, ...pose.bucketPin, 0, pose.bucket);
    kit.put(rockers, ...pose.rocker, 0, Math.atan2(pose.joint[1] - pose.rocker[1], pose.joint[0] - pose.rocker[0]));
    kit.put(links, ...pose.lug, 0, Math.atan2(pose.joint[1] - pose.lug[1], pose.joint[0] - pose.lug[0]));
    for (const ram of rams.boom) ram.set(ARM.base, pose.boomPin, phases.apart);
    cylinders.arm.set(pose.armFoot, pose.armRear, phases.apart);
    cylinders.bucket.set(pose.bucketFoot, pose.joint, phases.apart);
    layHoses();
  };

  const layHoses = (): void => {
    const onBoom = (x: number, y: number, z: number): P3 => [...place([x, y], ARM.foot, pose.boom), z];
    const onArm = (x: number, y: number, z: number): P3 => [...place([x, y], pose.tip, pose.arm), z];
    rams.boom.forEach((ram, i) => {
      const s = ram.z;
      supply.boom[i][0].lay([[0.3, 1.22, 0.02 + s * 0.3], [0.62, 1.02, s * 0.66], [0.98, 1.06, s * 0.72], ram.port(0, 0.13), ram.port(0, 0.02)]);
      supply.boom[i][1].lay([[0.3, 1.26, -0.02 + s * 0.3], [0.6, 1.12, s * 0.7], [0.86, 1.3, s * 0.8], ram.port(1, 0.2), ram.port(1, 0.02)]);
    });
    ([[-0.055, 0], [0.055, 1]] as const).forEach(([z, k]) => {
      const s = Math.sign(z) * 0.125;
      supply.arm[0][k].lay([[0.24, 1.33, 0.08 + z], [0.36, 1.5, z * 2], onBoom(0.05, 0.32, z * 2.2), onBoom(0.55, 0.52, z * 2.2), onBoom(1.0, 0.78, z * 2.2), onBoom(1.3, 0.95, z * 2.2), onBoom(1.55, 1.14, z * 2), cylinders.arm.port(k, 0.13, z), cylinders.arm.port(k, 0.02)]);
      supply.bucket[0][k].lay([
        [0.24, 1.33, 0.19 + z], [0.36, 1.46, z], onBoom(0.05, 0.27, z), onBoom(0.55, 0.48, z), onBoom(1.0, 0.75, z), onBoom(1.3, 0.92, s), onBoom(1.7, 0.9, s * 1.35), onBoom(2.1, 0.8, s * 1.1),
        onBoom(2.7, 0.5, s), onBoom(3.12, 0.36, s), onArm(-0.24, 0.42, s), onArm(0.02, 0.62, s), cylinders.bucket.port(k, 0.16, z), cylinders.bucket.port(k, 0.02),
      ]);
    });
    hole.copy(supply.boom[0][0].point(0.8, new Vector3()));
  };

  /** Colour and streaks: which side is pushed, and how much oil has moved. */
  const showFlow = (axis: Axis, into: number, outOf: number, extending: boolean, lever: number, dt: number): void => {
    const pushed = Math.abs(lever) > 0.02;
    supply[axis].forEach((pair, i) => {
      const [a, b] = pair;
      const share = 1 / supply[axis].length;
      a.flow((extending ? into : -outOf) * share);
      b.flow((extending ? -outOf : into) * share);
      // The lift cylinders carry the weight of the arm: their lower side stays under pressure.
      const rest = axis === 'boom' && !leaking ? 0.55 : 0;
      const k = 1 - Math.exp(-dt * 9);
      a.press.value = mix(a.press.value, pushed && extending ? 1 : rest, k);
      b.press.value = mix(b.press.value, pushed && !extending ? 1 : 0, k);
      rams[axis][i].press[0].value = a.press.value;
      rams[axis][i].press[1].value = b.press.value;
    });
  };

  const m4 = new Matrix4();
  const spray = (dt: number, strength: number): boolean => {
    if (strength > 0 && flying.length < 70) {
      for (let i = 0; i < 2; i++)
        if (Math.random() < strength) flying.push({ at: hole.clone(), speed: new Vector3((Math.random() - 0.2) * 0.9, 0.5 + Math.random() * 0.9, -0.5 - Math.random() * 1.1) });
    }
    if (!flying.length) {
      drops.count = 0;
      return false;
    }
    for (const drop of flying) {
      drop.speed.y -= 9.81 * dt;
      drop.at.addScaledVector(drop.speed, dt);
    }
    for (let i = flying.length - 1; i >= 0; i--)
      if (flying[i].at.y < 0.01) {
        flying.splice(i, 1);
        puddleSize = Math.min(1, puddleSize + 0.006);
      }
    drops.count = flying.length;
    flying.forEach((drop, i) => drops.setMatrixAt(i, m4.makeTranslation(drop.at)));
    drops.instanceMatrix.needsUpdate = true;
    return true;
  };

  const step = (dt: number): boolean => {
    let moved = false;
    for (const axis of AXES) {
      eased[axis] = mix(eased[axis], running ? levers[axis] : 0, 1 - Math.exp(-dt * 10));
      if (Math.abs(eased[axis]) < 0.004) eased[axis] = 0;
      const lever = eased[axis];
      const dead = leaking && axis === 'boom';
      const move = dead ? sink(lengths, dt) : push(axis, lengths, lever, dt);
      const travel = move.length - lengths[axis];
      if (travel) {
        lengths = { ...lengths, [axis]: move.length };
        moved = true;
      }
      const before = supply[axis][0].map((h) => h.press.value);
      showFlow(axis, move.into, move.outOf, dead ? false : lever > 0, dead ? 0 : lever, dt);
      if (supply[axis][0].some((h, i) => Math.abs(h.press.value - before[i]) > 0.002)) moved = true;
      spools[axis].position.x = lever * 0.045;
      if (dead) moved = spray(dt, travel ? 0.55 : lever > 0.1 ? 0.7 : 0.05) || moved;
      if (lever) {
        const volume = move.into;
        suction.flow(volume);
        pressure.flow(volume);
        drain.flow(move.outOf);
        moved = true;
      }
    }
    if (!leaking) moved = spray(dt, 0) || moved;
    pressure.press.value = mix(pressure.press.value, AXES.some((a) => eased[a]) ? 1 : 0.15, 1 - Math.exp(-dt * 9));
    // Pulled back the dipper comes in, tipped to the left the bucket curls in.
    leftStick.rotation.z = eased.arm * 0.3;
    rightStick.rotation.z = eased.boom * 0.3;
    rightStick.rotation.x = -eased.bucket * 0.3;
    // The puddle grows with every drop and is wiped up when the hose is whole again.
    if (!leaking && puddleSize > 0) {
      puddleSize = Math.max(0, puddleSize - dt * 0.8);
      moved = true;
    }
    const r = Math.sqrt(puddleSize) * 0.75;
    puddle.scale.set(Math.max(0.001, r), 1, Math.max(0.001, r * 0.8));
    puddle.visible = r > 0.02;
    // The engine only needs drawing while someone can see it.
    if (running && phases.cut > 0.1) {
      const busy = AXES.some((a) => eased[a]) ? 1 : 0.45;
      fan.rotation.x += dt * 14 * busy;
      shaft.rotation.x += dt * 14 * busy;
      moved = true;
    }
    if (moved) arrange();
    return moved;
  };

  const track = new Track()
    .run(0.06, line([0.55, 1.35, 0.7], [0.12, 1.14, 0.46]))
    .run(0.2, (t, out) => suction.point(t, out))
    .run(0.28, line([-0.24, 1.14, -0.7], [-0.24, 1.36, -0.74]))
    .run(0.4, (t, out) => pressure.point(t, out))
    .run(0.46, line([0.09, 1.24, 0.06], [0.3, 1.22, -0.06]))
    .run(0.58, (t, out) => supply.boom[0][0].point(t, out))
    .run(0.72, (t, out) => cylinders.boomNear.inside(t, out))
    .run(0.86, (t, out) => supply.boom[0][1].point(1 - t, out))
    .run(0.9, line([0.28, 1.26, -0.08], [0.2, 1.1, 0.24]))
    .run(0.97, (t, out) => drain.point(t, out))
    .run(1, line([0.36, 1.14, 0.46], [0.55, 1.35, 0.7]));

  arrange();

  return {
    root,
    home: { direction: [4.15, 1.45, -10.2], target: [0.98, 1.66, 0], size: [5.75, 4.15], apartZoom: 0.42, apartShift: [0.15, 0.42, 0] },
    footprint: [4.6, 3.4],
    setPhases(next) {
      phases = next;
      opening.value = next.cut * WEDGE;
      rim.visible = next.cut > 0.05;
      lines.visible = next.apart < 0.02;
      kit.setPhases(next);
      arrange();
    },
    setRunning(on) {
      running = on;
      if (!on) for (const axis of AXES) levers[axis] = 0;
    },
    input(control, value) {
      if (control in levers) levers[control as Axis] = value;
    },
    value: (control) => levers[control as Axis] ?? 0,
    step(dt) {
      return riding === null ? step(dt) : false;
    },
    setExperiment(on) {
      leaking = on;
      if (!on) flying.length = 0;
    },
    keepInView: () => [[...pose.armRear, 0], [...pose.tip, 0], [...pose.joint, 0]],
    pathAt: (s, out) => track.at(s, out),
    ride(s) {
      const before = riding;
      riding = s;
      if (s === null) {
        if (kept) lengths = kept;
        kept = null;
        arrange();
        return;
      }
      kept ??= lengths;
      // The drop pushes the piston: the arm rises while the drop is inside the cylinder.
      const target = mix(STROKE.boom[0] + 0.1, STROKE.boom[1] - 0.06, smooth(0.56, 0.72, s));
      lengths = { ...START, boom: target };
      if (before !== null && before !== s) {
        const volume = (s - before) * 0.006;
        for (const h of [suction, pressure, drain]) h.flow(volume);
        for (const [a, b] of supply.boom) {
          a.flow(volume / 2);
          b.flow(-volume / 2);
        }
      }
      for (const [i, [a, b]] of supply.boom.entries()) {
        a.press.value = rams.boom[i].press[0].value = 1;
        b.press.value = rams.boom[i].press[1].value = 0;
      }
      pressure.press.value = 1;
      arrange();
    },
  };
}

/** One hydraulic cylinder. Barrel, oil and cut faces share one wedge that opens towards the viewer. */
class Ram {
  readonly press: [IUniform<number>, IUniform<number>] = [{ value: 0 }, { value: 0 }];
  private readonly group: Group;
  private readonly rod: Group;
  private readonly oils: [Mesh[], Mesh[]];
  private readonly faces: Mesh[] = [];
  private readonly inner: number;
  private readonly x0 = 0.09;
  private from: P = [0, 0];
  private direction: P = [1, 0];
  private piston = 0;

  constructor(
    private readonly kit: Kit,
    part: string,
    readonly z: number,
    private readonly r: number,
    private readonly barrel: number,
    private readonly opening: IUniform<number> | null,
    shell: MeshPhysicalMaterial,
    apart: P3,
  ) {
    const { palette } = kit;
    const { steel, steelDark, chrome, cut } = palette;
    const wedge = opening ? { angle: opening } : null;
    const x0 = this.x0;
    const x1 = barrel;
    const ri = (this.inner = r * 0.78);
    const rr = r * 0.46;
    this.group = kit.piece(part, apart);
    const skin = wedge ? palette.wedge(palette.shell('#4A555A', 0.45, 0.2, { clearcoat: 0.3, clearcoatRoughness: 0.3 }), wedge) : shell;
    const profile: P2[] = [[x0, 0], [x0, r], [x0 + 0.012, r * 1.04], [x1 - 0.07, r * 1.04], [x1 - 0.07, r * 1.16], [x1 - 0.008, r * 1.16], [x1, r * 1.1], [x1, rr * 1.05], [x1 - 0.06, rr * 1.05], [x1 - 0.06, ri], [x0 + 0.05, ri], [x0 + 0.05, 0]];
    kit.turned('x', profile, skin, this.group, [0, 0, 0], 52).userData.moves = true;
    for (const x of [x0 + 0.1, x1 - 0.12]) kit.bar('y', 0.028, 0.07, steelDark, this.group, [x, r * 1.12, 0], 18, 0.024);
    kit.bar('z', r * 0.95, r * 1.5, steelDark, this.group);
    kit.bar('z', r * 0.5, r * 2.1, steel, this.group, [0, 0, 0], 20);

    this.rod = new Group();
    this.group.add(this.rod);

    const oil = (press: IUniform<number>): Mesh[] => {
      const material = palette.liquid(OIL[0], OIL[1], press);
      const body = kit.add(still(new CylinderGeometry(ri * 0.985, ri * 0.985, 1, 40, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0)), wedge ? palette.wedge(material, wedge) : material, this.group);
      const list = [body];
      if (wedge) {
        const flat = palette.liquid(OIL[0], OIL[1], press);
        for (const side of [-1, 1]) {
          const quad = kit.add(still(new PlaneGeometry(1, ri * 0.985).translate(0.5, (ri * 0.985) / 2, 0)), flat, this.group);
          quad.userData.side = side;
          this.faces.push(quad);
          list.push(quad);
        }
      }
      for (const mesh of list) {
        mesh.userData.moves = true;
        mesh.castShadow = false;
      }
      return list;
    };
    this.oils = [oil(this.press[0]), oil(this.press[1])];
    if (wedge)
      for (const side of [-1, 1]) {
        const face = kit.face(new Shape(profile.map(([x, y]) => new Vector2(x, y))), cut, this.group);
        face.userData.moves = true;
        face.userData.side = side;
        this.faces.push(face);
      }

    // Piston with two seals, the rod and its eye. Measured from the piston.
    kit.turned('x', [[-0.034, 0], [-0.034, ri * 0.97], [-0.014, ri * 0.97], [-0.014, ri * 0.9], [0.002, ri * 0.9], [0.002, ri * 0.97], [0.034, ri * 0.97], [0.034, 0]], steelDark, this.rod);
    const reach = barrel + 0.14 - (x0 + 0.05) - 0.03;
    this.reach = reach;
    kit.bar('x', rr, reach, chrome, this.rod, [reach / 2, 0, 0], 32);
    kit.bar('x', rr * 1.2, 0.07, steelDark, this.rod, [reach - 0.07, 0, 0], 28);
    kit.bar('z', r * 0.95, r * 1.5, steelDark, this.rod, [reach + 0.03, 0, 0]);
    kit.bar('z', r * 0.5, r * 2.1, steel, this.rod, [reach + 0.03, 0, 0], 20);
  }
  private readonly reach: number;

  /** Put the cylinder between its two pins. The distance decides where the piston is. */
  set(from: P, to: P, apart: number): void {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    this.from = from;
    this.direction = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    this.kit.put(this.group, ...from, this.z, Math.atan2(to[1] - from[1], to[0] - from[0]));
    this.piston = length - this.reach - 0.03;
    this.rod.position.x = this.piston + apart * 0.45;
    const start = this.x0 + 0.052;
    const spans: [number, number][] = [[start, this.piston - 0.035], [this.piston + 0.035, this.barrel - 0.062]];
    this.oils.forEach((list, i) => {
      const [a, b] = spans[i];
      for (const mesh of list) {
        mesh.visible = apart < 0.02 && b - a > 0.004 && (list[0] === mesh || (this.opening?.value ?? 0) > 0.03);
        mesh.position.x = a;
        mesh.scale.x = Math.max(0.001, b - a);
      }
    });
    const half = (this.opening?.value ?? 0) / 2;
    for (const face of this.faces) {
      if (!('side' in face.userData)) continue;
      // From the +y plane of the profile round to the edge of the wedge, which is centred on -z.
      face.rotation.x = -Math.PI / 2 - face.userData.side * half;
      if (!this.oils.some((l) => l.includes(face))) face.visible = half > 0.015;
    }
  }

  /** Oil connection: 0 at the closed end, 1 at the rod end. `h` is the distance from the barrel. */
  port(which: 0 | 1, h: number, dz = 0): P3 {
    const x = which === 0 ? this.x0 + 0.1 : this.barrel - 0.12;
    const [dx, dy] = this.direction;
    const y = this.r * 1.12 + 0.03 + h;
    return [this.from[0] + dx * x - dy * y, this.from[1] + dy * x + dx * y, this.z + dz];
  }

  /** The way of the drop: in at the bottom, up to the piston, past it on the other side, out at the top. */
  inside(t: number, out: Vector3): Vector3 {
    const [dx, dy] = this.direction;
    const start = this.x0 + 0.1;
    const end = this.barrel - 0.12;
    const x = t < 0.72 ? mix(start, this.piston - 0.05, smooth(0.05, 0.72, t)) : mix(this.piston + 0.05, end, smooth(0.72, 1, t));
    const y = this.r * 0.2 * (1 - 2 * smooth(0, 0.1, t)) + this.r * 1.0 * smooth(0.92, 1, t);
    return out.set(this.from[0] + dx * x - dy * y, this.from[1] + dy * x + dx * y, this.z - this.inner * 0.5);
  }
}

/** Track shoes with grousers around the two end wheels, slightly sagging on top. */
function layChain(parent: Group, material: MeshPhysicalMaterial, L: number, R: number): void {
  const n = 46;
  const round = 4 * L + 2 * Math.PI * R;
  const pitch = round / n;
  const parts: [InstancedMesh, number, number][] = (
    [
      [[pitch * 0.94, 0.034, 0.5], 0, 0],
      [[0.022, 0.05, 0.5], -pitch * 0.32, 0.034],
      [[0.022, 0.05, 0.5], 0, 0.034],
      [[0.022, 0.05, 0.5], pitch * 0.32, 0.034],
      [[pitch * 0.98, 0.06, 0.12], 0, -0.04],
    ] as [P3, number, number][]
  ).map(([size, dx, dy]) => {
    const mesh = new InstancedMesh(new BoxGeometry(...size), material, n);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return [mesh, dx, dy];
  });
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const axis = new Vector3(0, 0, 1);
  const one = new Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    let d = i * pitch;
    const arc = Math.PI * R;
    let x: number;
    let y: number;
    let a: number;
    if (d < 2 * L) [x, y, a] = [L - d, R - 0.018 * Math.abs(Math.sin(((L - d) / 0.8) * Math.PI)), 0];
    else if ((d -= 2 * L) < arc) [x, y, a] = [-L - Math.sin(d / R) * R, Math.cos(d / R) * R, d / R];
    else if ((d -= arc) < 2 * L) [x, y, a] = [-L + d, -R, Math.PI];
    else {
      d -= 2 * L;
      [x, y, a] = [L + Math.sin(d / R) * R, -Math.cos(d / R) * R, Math.PI + d / R];
    }
    turn.setFromAxisAngle(axis, a);
    for (const [mesh, dx, dy] of parts) {
      const [ox, oy] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
      mesh.setMatrixAt(i, matrix.compose(new Vector3(x + ox, y + oy, 0), turn, one));
    }
  }
}

function tube(kit: Kit, points: P3[], r: number, material: MeshPhysicalMaterial, parent: Object3D): void {
  kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.25), 60, r, 10), material, parent);
}
