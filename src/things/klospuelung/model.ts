import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
  BoxGeometry,
  type MeshPhysicalMaterial,
} from 'three';
import { Hose, Track, line, shape, still, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BOWL, FLOAT, TANK, calm, floatAngle, opening, step, type Water } from './motion';

/** Built in metres, shown five times as large so that it fills the hall like the other things. */
const SCALE = 5;
const BLUE: [string, string] = ['#8CCDE8', '#2F93C8'];

/**
 * The way of the water through the ceramic: front/lower wall, back/upper wall, half width.
 * The upper wall dips down to the tongue, the lower wall climbs over the weir.
 */
const WAY: [P2, P2, number][] = [
  [[0.285, 0.388], [-0.055, 0.388], 0.165],
  [[0.278, 0.34], [-0.058, 0.345], 0.16],
  [[0.255, 0.285], [-0.055, 0.3], 0.148],
  [[0.215, 0.235], [-0.048, 0.258], 0.128],
  [[0.165, 0.195], [-0.04, 0.222], 0.105],
  [[0.115, 0.16], [-0.035, 0.19], 0.083],
  [[0.07, 0.128], [-0.034, 0.163], 0.066],
  [[0.03, 0.1], [-0.04, 0.145], 0.056],
  [[-0.015, 0.082], [-0.055, BOWL.tongue], 0.051],
  [[-0.07, 0.08], [-0.072, 0.14], 0.05],
  [[-0.115, 0.098], [-0.088, 0.16], 0.05],
  [[-0.15, 0.135], [-0.102, 0.19], 0.05],
  [[-0.178, 0.17], [-0.122, 0.225], 0.05],
  [[-0.205, BOWL.weir], [-0.155, 0.255], 0.05],
  [[-0.25, 0.183], [-0.21, 0.272], 0.048],
  [[-0.31, 0.172], [-0.31, 0.262], 0.045],
];
const SLICES = 96;
const WEIR = 13 / 15;

/** Outside of the ceramic: height, back, front, half width. */
const SKIN: [number, number, number, number][] = [
  [0, -0.31, 0.158, 0.115],
  [0.012, -0.31, 0.156, 0.113],
  [0.05, -0.31, 0.15, 0.11],
  [0.12, -0.31, 0.16, 0.112],
  [0.18, -0.31, 0.195, 0.125],
  [0.24, -0.31, 0.245, 0.148],
  [0.3, -0.31, 0.288, 0.172],
  [0.35, -0.31, 0.31, 0.188],
  [0.385, -0.31, 0.318, 0.194],
  [0.397, -0.31, 0.315, 0.192],
  [0.4, -0.31, 0.309, 0.188],
];
const FLOOR = 0.476; // tank floor above the bathroom floor
const VALVE_X = -0.155;

/** Toilet with a surface-mounted cistern. Front is +x, the wall is at -x, we look at it from -z. */
export function create(kit: Kit): ThingModel {
  const { palette } = kit;
  const { steel, chrome, cut } = palette;
  kit.root.scale.setScalar(SCALE);
  const ceramic = palette.shell('#F4F6F5', 0.14, 0, { clearcoat: 1, clearcoatRoughness: 0.06 });
  const plastic = palette.shell('#E9EDEC', 0.34);
  const hollow = palette.solid('#9BA5A8', 0.95);
  const tile = palette.shell('#CFDCDD', 0.3, 0, { clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const grout = palette.shell('#AEBBBD', 0.9);
  const grey = palette.shell('#8E999C', 0.5);
  const red = palette.solid('#C8553B', 0.4);
  const yellow = palette.solid('#F0B429', 0.32, 0, { clearcoat: 0.6 });
  const white = palette.solid('#F2F4F3', 0.35);
  const braid = palette.shell('#AEB6B9', 0.35, 0.7);
  const water = palette.liquid(BLUE[0], BLUE[1], { value: 0.55 });
  water.transparent = true;
  water.opacity = 0.62;
  water.depthWrite = false;
  const foam = palette.liquid('#A9DCF1', '#A9DCF1', { value: 0 });

  // --- ceramic ------------------------------------------------------------------
  const lower = curveOf(WAY.map(([b]) => b));
  const upper = curveOf(WAY.map(([, a]) => a));
  const width = curveOf(WAY.map(([, , w], i) => [i, w]));
  const slice = (s: number): { b: Vector3; a: Vector3; w: number } => ({ b: lower.getPoint(s), a: upper.getPoint(s), w: width.getPoint(s).y });
  const slices = Array.from({ length: SLICES + 1 }, (_, i) => slice(i / SLICES));

  const ROUND = 26;
  const inside = (side: 1 | -1): P3[][] =>
    slices.map(({ a, b, w }) =>
      Array.from({ length: ROUND + 1 }, (_, j): P3 => {
        const t = (j / ROUND) * Math.PI;
        return [(a.x + b.x) / 2 + ((a.x - b.x) / 2) * Math.cos(t), (a.y + b.y) / 2 + ((a.y - b.y) / 2) * Math.cos(t), side * w * Math.sin(t)];
      }),
    );
  /** Outline of the skin from the back to the front, squarer at the back where it meets the wall. */
  const around = (y: number, back: number, front: number, w: number, side: 1 | -1): P3[] =>
    Array.from({ length: ROUND + 1 }, (_, j): P3 => {
      const t = (j / ROUND) * Math.PI;
      const c = Math.cos(t);
      const n = c > 0 ? 6 : 2.15;
      return [(back + front) / 2 - ((front - back) / 2) * Math.sign(c) * Math.abs(c) ** (2 / n), y, side * w * Math.sin(t) ** (2 / n)];
    });

  const rear = kit.piece('becken');
  const near = kit.piece('becken', [0.44, 0, -0.16]);
  for (const [group, side] of [[rear, 1], [near, -1]] as const) {
    const rows = inside(side);
    kit.loft(rows, ceramic, group, side === -1);
    const skin = SKIN.map(([y, b, f, w]) => around(y, b, f, w, side));
    const lip = rows[0].map(([x, , z]): P3 => [0.115 + (x - 0.115) * 1.035, 0.4, z * 1.035]);
    kit.loft([...skin, lip, rows[0]], ceramic, group, side === -1);
  }
  kit.lid(near, [0, 0, -0.12]);

  // Cut faces: the ceramic is hollow in its foot and behind the trap.
  const front = SKIN.map(([y, , f]): Vector2 => new Vector2(f, y));
  const low = slices.map(({ b }) => new Vector2(b.x, b.y));
  const high = slices.map(({ a }) => new Vector2(a.x, a.y));
  const foot = new Shape([...low, new Vector2(-0.31, 0), ...front]);
  const footHole = shape([[-0.285, 0.02], [0.125, 0.02], [0.135, 0.06], [0.09, 0.075], [0.04, 0.066], [-0.02, 0.055], [-0.08, 0.054], [-0.13, 0.072], [-0.17, 0.11], [-0.2, 0.15], [-0.285, 0.145]].map(([x, y]): Corner => [x, y, 0.008]));
  foot.holes.push(footHole);
  const behind = new Shape([...high.filter((p) => p.y < 0.345 || p.x < -0.06), new Vector2(-0.31, 0.4), new Vector2(-0.172, 0.4), new Vector2(-0.172, 0.345)]);
  const backHole = shape([[-0.288, 0.29, 0.01], [-0.192, 0.29, 0.01], [-0.192, 0.383, 0.01], [-0.288, 0.383, 0.01]]);
  behind.holes.push(backHole);
  const nose = shape([[-0.138, 0.4], [-0.138, 0.372, 0.004], [-0.0565, 0.372], [-0.055, 0.388], [-0.062, 0.4]]);
  const faces = kit.piece('becken');
  for (const s of [foot, behind, nose]) kit.face(s, cut, faces, -0.0004);
  for (const s of [footHole, backHole]) kit.plate(s, 0.001, hollow, faces, 0.012, 0);
  // Flush channel from the pipe to the back of the bowl.
  kit.box([0.107, 0.026, 0.03], hollow, faces, [-0.1185, 0.3585, 0.016], 0);
  kit.box([0.033, 0.03, 0.016], hollow, faces, [VALVE_X, 0.386, 0.009], 0);

  const seat = kit.piece('brille', [0, 0.1, 0]);
  const seatNear = kit.piece('brille', [0.44, 0.1, -0.16]);
  for (const [group, side] of [[seat, 1], [seatNear, -1]] as const) {
    const outer = around(0, -0.075, 0.318, 0.194, side);
    const inner = around(0, -0.012, 0.248, 0.128, side).reverse();
    const ring = new Shape([...outer, ...inner].map(([x, , z]) => new Vector2(x, z)));
    const plate = kit.plate(ring, 0.018, white.clone() as MeshPhysicalMaterial, group, 0, 0.004);
    plate.material = plastic;
    plate.rotation.x = Math.PI / 2;
    plate.position.y = 0.413;
  }
  kit.lid(seatNear, [0, 0, -0.12]);

  // --- wall with the waste pipe ------------------------------------------------------
  const wall = kit.piece('wand', [-0.2, 0, 0]);
  const wallNear = kit.piece('wand', [-0.46, 0, -0.1]);
  const [w0, w1] = [-0.46, -0.325];
  for (const [group, side] of [[wall, 1], [wallNear, -1]] as const) {
    kit.box([w1 - w0, 0.98, 0.3], grout, group, [(w0 + w1) / 2, 0.49, side * 0.15], 0);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++) kit.box([0.012, 0.155, 0.142], tile, group, [w1 + 0.004, 0.084 + i * 0.163, side * (0.075 + j * 0.15)], 0.003);
  }
  kit.lid(wallNear, [0, 0, -0.12]);
  const cavity: Corner[] = [[w0 + 0.014, 0.285, 0.004], [w1 - 0.014, 0.285, 0.004], [w1 - 0.014, 0.966, 0.004], [w0 + 0.014, 0.966, 0.004]];
  const wallFace = shape(
    [[w0, 0.002], [w1 + 0.002, 0.002], [w1 + 0.002, 0.17], [-0.36, 0.165, 0.03], [-0.36, 0.002], [-0.445, 0.002], [-0.445, 0.24, 0.05], [w1 + 0.002, 0.262], [w1 + 0.002, 0.98], [w0, 0.98]],
    cavity,
  );
  kit.plate(shape(cavity), 0.001, hollow, wall, -0.0004, 0);
  kit.face(wallFace, cut, wall, -0.0006);

  const drain = kit.piece('abfluss', [-0.2, 0, 0]);
  const pipe: P2[] = [[-0.3, 0.2165], [-0.345, 0.212], [-0.385, 0.19], [-0.4, 0.14], [-0.4, 0.07], [-0.4, 0.002]];
  const pipeCurve = curveOf(pipe);
  const pipeRows = Array.from({ length: 41 }, (_, i) => {
    const p = pipeCurve.getPoint(i / 40);
    const t = pipeCurve.getTangent(i / 40);
    return Array.from({ length: 15 }, (_, j): P3 => {
      const a = (j / 14) * Math.PI;
      return [p.x - t.y * 0.045 * Math.cos(a), p.y + t.x * 0.045 * Math.cos(a), 0.045 * Math.sin(a)];
    });
  });
  kit.loft(pipeRows, palette.solid('#7D888B', 0.6, 0, { side: 2 }), drain);

  // --- cistern ------------------------------------------------------------------------
  const x0 = -0.31;
  const x1 = -0.11;
  const top = 0.83;
  const depth = 0.13;
  const t = 0.006;
  const box = kit.piece('spuelkasten', [0, 0.17, 0]);
  const boxNear = kit.piece('spuelkasten', [0.36, 0.17, -0.2]);
  for (const [group, side] of [[box, 1], [boxNear, -1]] as const) {
    const z = side * (depth / 2);
    kit.box([t, top - 0.47, depth], plastic, group, [x0 + t / 2, (top + 0.47) / 2, z], 0);
    kit.box([t, top - 0.47, depth], plastic, group, [x1 - t / 2, (top + 0.47) / 2, z], 0);
    kit.box([x1 - x0, top - 0.47, t], plastic, group, [(x0 + x1) / 2, (top + 0.47) / 2, side * depth], 0.002);
    kit.box([x1 - x0, t, depth], plastic, group, [(x0 + x1) / 2, 0.473, z], 0);
    kit.box([x1 - x0 + 0.014, 0.018, depth + 0.007], plastic, group, [(x0 + x1) / 2, top + 0.006, side * (depth + 0.007) * 0.5], 0.005);
  }
  kit.lid(boxNear, [0, 0, -0.12]);
  kit.face(shape([[x0, 0.47], [VALVE_X - 0.019, 0.47], [VALVE_X - 0.019, FLOOR], [x0 + t, FLOOR], [x0 + t, top - 0.003], [x0 - 0.007, top - 0.003], [x0 - 0.007, top - 0.006], [x0, top - 0.006]]), cut, box, -0.0004);
  kit.face(shape([[x1, 0.47], [VALVE_X + 0.019, 0.47], [VALVE_X + 0.019, FLOOR], [x1 - t, FLOOR], [x1 - t, top - 0.003], [x1 + 0.007, top - 0.003], [x1 + 0.007, top - 0.006], [x1, top - 0.006]]), cut, box, -0.0004);
  kit.face(shape([[x0 - 0.007, top - 0.003], [x1 + 0.007, top - 0.003], [x1 + 0.007, top + 0.015, 0.004], [x0 - 0.007, top + 0.015, 0.004]]), cut, box, -0.0005);

  // Flush pipe between cistern and bowl, half of it cut away with the rest.
  const tubeProfile = [[0.019, 0.396], [0.024, 0.398], [0.024, 0.408], [0.021, 0.412], [0.021, 0.46], [0.026, 0.462], [0.026, 0.47], [0.018, 0.47], [0.018, 0.396]].map(([r, y]) => new Vector2(r, y));
  for (const side of [1, -1]) {
    const group = kit.piece('spuelrohr', side === 1 ? [0, 0.085, 0] : [0.36, 0.085, -0.2]);
    kit.add(new LatheGeometry(tubeProfile, 24, side === 1 ? -Math.PI / 2 : Math.PI / 2, Math.PI), grey, group, [VALVE_X, 0, 0]);
    if (side === -1) kit.lid(group, [0, 0, -0.12]);
  }

  // Button, rocker, flush valve with the overflow pipe in its middle.
  const button = kit.piece('taste', [-0.05, 0.42, 0]);
  const BUTTON_X = -0.232;
  kit.bar('y', 0.021, 0.012, chrome, button, [0, 0, 0], 36);
  kit.bar('y', 0.005, 0.03, steel, button, [0, -0.02, 0], 14);
  const rocker = kit.piece('wippe', [-0.02, 0.42, 0]);
  kit.box([0.088, 0.007, 0.012], white, rocker, [0, 0, 0], 0.002);
  kit.bar('z', 0.005, 0.03, steel, rocker, [0, 0, 0.002], 16);
  const plug = kit.piece('ablaufventil', [0.03, 0.42, 0]);
  kit.turned('y', [[0, 0], [0, 0.03], [0.006, 0.034], [0.012, 0.03], [0.014, 0.019], [0.075, 0.019], [0.08, 0.0165], [TANK.overflow, 0.0165], [TANK.overflow, 0.0135], [0.01, 0.0135], [0.01, 0]], red, plug, [0, 0, 0], 36);
  kit.bar('y', 0.004, 0.09, steel, plug, [0, TANK.overflow + 0.035, 0], 12);
  kit.box([0.03, 0.005, 0.006], steel, plug, [0, TANK.overflow - 0.006, 0], 0);

  // Fill valve with float arm and ball.
  const VX = -0.137;
  const VZ = 0.085;
  const filler = kit.piece('fuellventil', [0.14, 0.3, 0]);
  kit.bar('y', 0.0075, FLOAT.pivot + 0.004, white, filler, [VX, FLOOR + (FLOAT.pivot + 0.004) / 2, VZ], 20);
  kit.box([0.034, 0.034, 0.03], white, filler, [VX, FLOOR + FLOAT.pivot + 0.004, VZ], 0.005);
  kit.bar('y', 0.0055, 0.03, white, filler, [VX + 0.006, FLOOR + FLOAT.pivot - 0.022, VZ - 0.018], 14);
  const pinArm = kit.piece('schwimmer', [0.14, 0.38, 0]);
  kit.bar('x', 0.0028, FLOAT.arm - 0.03, steel, pinArm, [(FLOAT.arm - 0.03) / 2, 0, 0], 12);
  kit.bar('z', 0.0045, 0.04, steel, pinArm, [0, 0, 0], 14);
  const ball = kit.piece('schwimmer', [0.14, 0.38, 0]);
  kit.ball(0.03, yellow, ball, [0, 0, 0], [1, 0.86, 1]);
  kit.bar('x', 0.006, 0.012, steel, ball, [-0.03, 0, 0], 12);

  // Supply from the stop valve in the wall.
  const tap = kit.piece('eckventil', [-0.06, 0, 0.12]);
  kit.bar('x', 0.011, 0.05, chrome, tap, [-0.3, 0.27, 0.2], 20);
  kit.bar('x', 0.026, 0.005, chrome, tap, [-0.318, 0.27, 0.2], 28);
  kit.bar('y', 0.009, 0.03, chrome, tap, [-0.282, 0.283, 0.2], 18);
  kit.bar('x', 0.013, 0.02, steel, tap, [-0.262, 0.27, 0.2], 8);
  const feed = kit.piece('zulauf', [-0.03, 0.1, 0.12]);
  const hose = new Hose(kit, 'zulauf', 0.0075, braid, BLUE, feed, 48, 5);
  hose.lay([[-0.282, 0.298, 0.2], [-0.282, 0.36, 0.2], [-0.27, 0.42, 0.17], [-0.2, 0.44, 0.13], [VX - 0.008, 0.445, 0.095], [VX, 0.475, VZ]]);

  // --- water ---------------------------------------------------------------------------
  const pool = kit.piece('wasser');
  const block = kit.add(still(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0.5)), water, pool, [(x0 + x1) / 2, FLOOR, 0.0002]);
  block.scale.set(x1 - x0 - 2 * t, TANK.full, depth - t);
  const jet = kit.add(still(new CylinderGeometry(0.0035, 0.0042, 1, 12).translate(0, -0.5, 0)), water, pool, [VX + 0.006, FLOOR + FLOAT.pivot - 0.036, VZ - 0.018]);
  const column = kit.add(still(new CylinderGeometry(0.016, 0.014, 0.075, 20)), water, pool, [VALVE_X, 0.435, 0]);
  const bowlWater = new BowlWater(slices);
  const surface = kit.add(bowlWater.geometry, water, pool);
  water.side = 2;
  for (const mesh of [block, jet, column, surface]) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    mesh.userData.moves = true;
  }

  const course = new Track()
    .run(0.1, line([VALVE_X, FLOOR + 0.01, 0], [VALVE_X, 0.385, 0]))
    .run(0.2, line([VALVE_X, 0.385, 0], [-0.06, 0.358, 0]))
    .run(0.62, (k, out) => alongWay(out, mix(0.1, 0.62, k), mix(0.1, 0.5, Math.min(1, k * 2.4))))
    .run(0.86, (k, out) => alongWay(out, mix(0.62, 1, k), k < 0.62 ? mix(0.5, 0.16, k / 0.62) : 0.12))
    .run(1, (k, out) => out.copy(pipeCurve.getPoint(k)).add(new Vector3(-0.02 * k, mix(-0.03, 0, k), 0)));
  /** Point in the ceramic: s along the way, t from the back/upper wall (0) to the front/lower wall. */
  function alongWay(out: Vector3, s: number, t: number): Vector3 {
    const { a, b } = slice(clamp(s));
    return out.lerpVectors(a, b, s > 0.6 ? 1 - t : t);
  }
  const COUNT = 420;
  const beads = new InstancedMesh(still(new SphereGeometry(0.0048, 12, 8)), foam, COUNT);
  beads.frustumCulled = false;
  beads.count = 0;
  pool.add(beads);
  const swarm = Array.from({ length: COUNT }, (_, i) => ({ s: -1, pace: 0.42 + ((i * 7) % 10) * 0.018, off: new Vector3(((i * 13) % 17) / 17 - 0.5, ((i * 5) % 11) / 11 - 0.5, ((i * 3) % 13) / 13) }));

  kit.bake();

  // --- state -----------------------------------------------------------------------------
  let state: Water = calm();
  let lift = 0;
  let press = 0;
  let floats = true;
  let drift = 0;
  let clock = 0;
  let owed = 0;
  let riding: number | null = null;
  const m4 = new Matrix4();
  const spot = new Vector3();

  const moveBeads = (dt: number, flow: number): boolean => {
    owed = Math.min(14, owed + dt * flow * 130000);
    let alive = 0;
    for (const bead of swarm) {
      if (bead.s < 0 || bead.s > 1) {
        if (owed < 1) continue;
        owed -= 1;
        bead.s = 0;
      }
      bead.s += dt * bead.pace;
      if (bead.s > 1) continue;
      course.at(bead.s, spot);
      const spread = bead.s < 0.2 ? 0.018 : bead.s < 0.55 ? mix(0.05, 0.075, Math.min(1, (bead.s - 0.2) * 5)) : 0.03;
      spot.x += bead.off.x * spread * 0.45;
      spot.y += bead.off.y * spread * 0.3;
      spot.z += 0.004 + bead.off.z * spread;
      beads.setMatrixAt(alive++, m4.makeTranslation(spot));
    }
    beads.count = alive;
    beads.instanceMatrix.needsUpdate = true;
    return alive > 0;
  };

  const arrange = (): void => {
    const level = state.tank;
    block.scale.y = Math.max(0.0001, level);
    const angle = floats ? floatAngle(level) : FLOAT.lowest;
    kit.put(pinArm, VX - 0.018, FLOOR + FLOAT.pivot, VZ, Math.PI - angle);
    if (floats) kit.put(ball, VX - 0.018 - Math.cos(angle) * FLOAT.arm, FLOOR + FLOAT.pivot + Math.sin(angle) * FLOAT.arm, VZ, Math.PI - angle);
    else kit.put(ball, -0.235 + Math.sin(drift * 0.7) * 0.022, FLOOR + level + 0.002 + Math.sin(drift * 2.1) * 0.0015, 0.06, Math.sin(drift) * 0.25);
    kit.put(plug, VALVE_X, FLOOR + 0.001 + lift * 0.022, 0);
    kit.put(button, BUTTON_X, top + 0.021 - press * 0.012, 0);
    kit.put(rocker, (BUTTON_X + VALVE_X) / 2, FLOOR + TANK.overflow + 0.09, 0, press * 0.32);
    jet.visible = state.filling > 1e-6;
    jet.scale.set(1, Math.max(0.001, FLOAT.pivot - 0.036 - level), 1);
    column.visible = state.falling > 2e-5;
    const wide = clamp(state.falling / 0.0012, 0.18, 1);
    column.scale.set(wide, 1, wide);
    bowlWater.fill(state.bowl, state.leaving);
  };

  const advance = (dt: number): boolean => {
    const before = state;
    state = step(state, dt, floats);
    // The rocker lifts the valve; its float keeps it up until the tank is nearly empty.
    press = mix(press, 0, 1 - Math.exp(-dt * 5));
    if (press < 0.01) press = 0;
    lift = mix(lift, state.flushing ? 1 : 0, 1 - Math.exp(-dt * 12));
    if (lift < 0.01) lift = 0;
    hose.flow(state.filling * dt);
    clock += dt;
    if (!floats) drift += dt;
    const beadsMove = moveBeads(dt, state.falling);
    const moved = beadsMove || !floats || press > 0 || lift > 0 || Math.abs(before.tank - state.tank) > 1e-7 || Math.abs(before.bowl - state.bowl) > 1e-7;
    if (moved) arrange();
    return moved;
  };

  const flush = (): void => {
    press = 1;
    if (state.tank > 0.05) state = { ...state, flushing: true };
  };

  arrange();

  const scaled = (path: Track) => (s: number, out: Vector3): Vector3 => path.at(s, out).multiplyScalar(SCALE);
  const journey = scaled(
    new Track()
      .run(0.05, line([-0.33, 0.27, 0.2], [-0.282, 0.285, 0.2]))
      .run(0.16, (k, out) => hose.point(k, out))
      .run(0.27, line([VX, 0.475, VZ], [VX, FLOOR + FLOAT.pivot, VZ]))
      .run(0.3, line([VX, FLOOR + FLOAT.pivot, VZ], [VX + 0.006, FLOOR + FLOAT.pivot - 0.03, VZ - 0.018]))
      .run(0.38, (k, out) => out.set(mix(VX + 0.006, -0.22, smooth(0.45, 1, k)), mix(FLOOR + FLOAT.pivot - 0.03, FLOOR + 0.12, k), mix(VZ - 0.018, 0.02, k)))
      .run(0.48, (k, out) => out.set(mix(-0.22, VALVE_X - 0.03, k), mix(FLOOR + 0.12, FLOOR + 0.012, k), mix(0.02, -0.004, k)))
      .run(0.5, line([VALVE_X - 0.03, FLOOR + 0.012, -0.004], [VALVE_X, FLOOR - 0.01, -0.004]))
      .run(0.55, line([VALVE_X, FLOOR - 0.01, -0.004], [VALVE_X, 0.375, -0.004]))
      .run(0.59, line([VALVE_X, 0.375, -0.004], [-0.055, 0.352, -0.004]))
      .run(0.72, (k, out) => alongWay(out, mix(0.1, 0.5, k), mix(0.12, 0.45, k)).setZ(-0.004))
      .run(0.9, (k, out) => alongWay(out, mix(0.5, 1, k), mix(0.55, 0.3, k) * (k > 0.5 ? 1 : 1)).setZ(-0.004))
      .run(1, (k, out) => out.copy(pipeCurve.getPoint(k)).setZ(-0.004)),
  );

  return {
    root: kit.root,
    home: { direction: [4.6, 2.9, -9.6], target: [-0.3, 2.45, 0], size: [4.7, 5.2], apartZoom: 0.42, apartShift: [0.1, 0.5, 0] },
    footprint: [5.2, 3.4],
    setPhases(next: Phases) {
      pool.visible = next.apart < 0.02;
      bowlWater.nearSide(next.cut < 0.4);
      kit.setPhases(next);
      arrange();
    },
    setRunning() {},
    input(control, value) {
      if (control === 'spuelen' && value) flush();
    },
    value: () => 0,
    step: (dt) => (riding === null ? advance(dt) : false),
    setExperiment(on) {
      floats = !on;
      drift = 0;
      arrange();
    },
    tap(part) {
      if (part === 'taste') flush();
    },
    pathAt: journey,
    ride(s) {
      if (s === null) {
        riding = null;
        state = { ...calm(), tank: state.tank };
        return;
      }
      const forward = riding === null ? 0 : Math.max(0, s - riding);
      riding = s;
      const open = s > 0.42 && s < 0.66;
      // It fills up while the drop comes in, and the float shuts the tap. After the flush it begins again.
      const tank = s < 0.42 ? mix(0.55 * TANK.full, TANK.full, smooth(0, 0.4, s)) : mix(TANK.full, TANK.shut + 0.004, smooth(0.43, 0.64, s)) + 0.05 * smooth(0.66, 1, s);
      state = {
        tank,
        bowl: BOWL.weir + 0.05 * smooth(0.55, 0.66, s) * (1 - smooth(0.8, 0.96, s)),
        flushing: open,
        filling: TANK.supply * opening(floatAngle(tank)),
        falling: open ? 0.0016 : 0,
        leaving: 0.0016 * smooth(0.6, 0.72, s) * (1 - smooth(0.85, 1, s)),
      };
      lift = open ? 1 : 0;
      press = open && s < 0.46 ? 1 : 0;
      if (forward > 0) {
        hose.flow(forward * 0.0008);
        moveBeads(1 / 60, state.falling);
      }
      arrange();
    },
  };
}

function curveOf(points: P2[]): CatmullRomCurve3 {
  return new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)), false, 'centripetal');
}

/**
 * Water in the ceramic: the cut face and the free surfaces. Every slice across the way is
 * filled up to the water level; behind the weir it carries a thin stream.
 */
class BowlWater {
  readonly geometry = new BufferGeometry();
  private readonly position: BufferAttribute;
  private near = true;
  private level = -1;
  private stream = -1;

  constructor(private readonly slices: { a: Vector3; b: Vector3; w: number }[]) {
    const n = slices.length;
    // Four points per slice: bottom and top at the cut, top at the far wall, top at the near wall.
    this.position = new BufferAttribute(new Float32Array(n * 4 * 3), 3);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', new BufferAttribute(new Float32Array(n * 4 * 3).map((_, i) => (i % 3 === 1 ? 0.8 : i % 3 === 2 ? -0.6 : 0)), 3));
    still(this.geometry);
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 4;
      const b = a + 4;
      index.push(a, b, a + 1, a + 1, b, b + 1);
      index.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
      index.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
    }
    this.geometry.setIndex(index);
    this.geometry.boundingSphere = null;
  }

  nearSide(on: boolean): void {
    if (on === this.near) return;
    this.near = on;
    this.level = -1;
  }

  fill(level: number, leaving: number): void {
    if (Math.abs(level - this.level) < 1e-6 && Math.abs(leaving - this.stream) < 1e-7) return;
    this.level = level;
    this.stream = leaving;
    const n = this.slices.length;
    const weir = Math.round(WEIR * (n - 1));
    const depth = Math.min(0.045, (leaving / 0.0016) ** (2 / 3) * 0.032);
    const crest = this.slices[weir];
    const atWeir = clamp((level - crest.b.y) / (crest.a.y - crest.b.y));
    this.slices.forEach(({ a, b, w }, i) => {
      const tall = a.y - b.y;
      const wet = i <= weir ? (level - b.y) / tall : mix(atWeir, depth / tall, smooth(0, 7, i - weir));
      const t = clamp(wet);
      const x = mix(b.x, a.x, t);
      const y = mix(b.y, a.y, t);
      const half = w * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * 0.995;
      this.position.setXYZ(i * 4, b.x, b.y, 0);
      this.position.setXYZ(i * 4 + 1, x, y, 0);
      this.position.setXYZ(i * 4 + 2, x, y, half);
      this.position.setXYZ(i * 4 + 3, x, y, this.near ? -half : 0);
    });
    this.position.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}
