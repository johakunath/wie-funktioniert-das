import { BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type MeshPhysicalMaterial } from 'three';
import { shape, type Corner, type Kit, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { teddy as bear } from '../../engine/teddy';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { BRAKES, CAR, CREEP, Coaster, G, HAY, HEART, HILL, HILLSIDE, LENGTH, LIFT, LOW, TRACK, frontAt, press, spot, usual, where, wrap, type Spot } from './motion';

const SCALE = 0.25;
/** Half the distance of the two rails, and their thickness. */
const GAUGE = 0.5;
const RAIL = 0.065;
/** The big pipe below the rails. */
const SPINE = 0.44;
const LINK = 0.28;
const TOOTH = 0.3;
const { at } = TRACK;
const MIDDLE = { x: (Math.min(...TRACK.x) + Math.max(...TRACK.x)) / 2, z: (Math.min(...TRACK.z) + Math.max(...TRACK.z)) / 2 };
const TUBE = { x: [8.2, 10.4], z: 2.4, r: 0.55, low: 0.5, high: 6.2 };

/** A small roller coaster. Metres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  root.position.set(-MIDDLE.x * SCALE, 0, -MIDDLE.z * SCALE);
  const start = new Coaster();
  const rail = palette.solid('#2E8C86', 0.35, 0.1, { clearcoat: 0.5 });
  const pole = palette.solid('#D5DAD8', 0.5, 0.1);
  const grass = palette.solid('#8FAE6E', 0.95);
  const earth = palette.solid('#8A6A4C', 0.95);
  const wood = palette.solid('#B98E5F', 0.8);
  const straw = palette.solid('#E3C160', 0.95);
  const body = palette.shell('#F2B632', 0.3, 0, { clearcoat: 0.8, side: DoubleSide });
  const trim = palette.shell('#2B3538', 0.5, 0, { side: DoubleSide });
  const seat = palette.solid('#3B4A4E', 0.8);
  const tyre = palette.solid('#E9E4D6', 0.6);
  const hub = palette.solid('#5C6A6E', 0.4, 0.4);
  const padding = palette.solid('#2B3538', 0.75);
  const orange = palette.solid('#E9782E', 0.4);
  const copper = palette.solid('#C97B3C', 0.35, 0.6);
  const violet = palette.solid('#8463B4', 0.45);
  const skin = palette.solid('#E8C39A', 0.6);
  const glass = palette.solid('#DDE9EA', 0.06, 0, { transparent: true, opacity: 0.2, clearcoat: 1, side: DoubleSide, depthWrite: false });
  const piece = kit.piece.bind(kit);
  const moving = <T extends Mesh>(mesh: T): T => {
    mesh.userData.moves = true;
    return mesh;
  };

  // --- ground, platform -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const ground = piece('wiese');
  const [gx, gz] = [MIDDLE.x, -2.7];
  kit.box([41, 0.1, 13.6], grass, ground, [gx, -0.05, gz], 0.04);
  kit.box([41, 0.45, 13.6], earth, ground, [gx, -0.33, gz], 0.04);
  const hay = piece('heu', [0, 0, -1.5]);
  for (const [x, z, r, h] of [[0, 0, 1.5, 0.62], [-0.9, 0.3, 0.9, 0.42], [0.8, -0.35, 1, 0.44]]) kit.ball(r, straw, hay, [HAY.x + x, 0, HAY.z + z], [1, h / r, 0.75]);

  const platform = piece('bahnsteig', [0, 0, 2.4]);
  const [p0, p1] = [-5.4, 3.4];
  for (let i = 0; i < 9; i++) kit.box([p1 - p0, 0.09, 0.22], wood, platform, [(p0 + p1) / 2, LOW + 0.15, 1.12 + i * 0.245], 0.02);
  for (const x of [p0 + 0.3, (p0 + p1) / 2, p1 - 0.3]) for (const z of [1.2, 2.95]) kit.box([0.16, LOW + 0.1, 0.16], pole, platform, [x, (LOW + 0.1) / 2, z], 0.02);
  for (let i = 0; i < 7; i++) kit.box([0.34, 0.08, 1.5], wood, platform, [p1 + 0.2 + i * 0.32, LOW - 0.1 - i * 0.25, 2.05], 0.02);
  for (const [a, b] of [[p0, p1]]) {
    for (let x = a + 0.1; x <= b; x += 0.94) kit.rod([x, LOW + 0.15, 3.1], [x, LOW + 1.15, 3.1], 0.035, steelDark, platform, 8);
    for (const y of [0.65, 1.15]) kit.rod([a + 0.1, LOW + y, 3.1], [b - 0.1, LOW + y, 3.1], 0.04, steelDark, platform, 8);
  }

  // --- track --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  // All of the first hill hangs from one height, so it grows and shrinks as a whole.
  const [low, hill] = [piece('schiene'), piece('schiene')];
  const here = spot();
  const side = new Vector3();
  const put = (s: number, up: number, out: number, base = 0): P3 => {
    where(s, 1, here);
    side.crossVectors(here.ahead, here.up);
    return [here.at.x + here.up.x * up + side.x * out, here.at.y + here.up.y * up + side.y * out - base, here.at.z + here.up.z * up + side.z * out];
  };
  function pipe(from: number, to: number, up: number, out: number, r: number, parent: Group, base: number, sides = 8): void {
    const n = Math.ceil((to - from) / 0.32);
    const rows: P3[][] = [];
    for (let i = 0; i <= n; i++) {
      const s = mix(from, to, i / n);
      rows.push(Array.from({ length: sides + 1 }, (_, k) => {
        const a = (k / sides) * 2 * Math.PI;
        return put(s, up + r * Math.sin(a), out + r * Math.cos(a), base);
      }));
    }
    kit.loft(rows, rail, parent, true);
  }
  const runs: [number, number, Group, number][] = [[HILLSIDE.from, HILLSIDE.to, hill, LOW], [HILLSIDE.to, LENGTH + HILLSIDE.from, low, 0]];
  for (const [from, to, group, base] of runs) {
    for (const s of [-1, 1]) pipe(from, to, 0, s * GAUGE, RAIL, group, base);
    pipe(from, to, -SPINE, 0, 0.12, group, base, 10);
    const n = Math.round((to - from) / 0.85);
    for (let i = 0; i < n; i++) {
      const s = from + ((i + 0.5) / n) * (to - from);
      for (const k of [-1, 1]) kit.rod(put(s, -0.03, k * (GAUGE - 0.04), base), put(s, -SPINE + 0.05, 0, base), 0.035, rail, group, 8);
      if (s > LIFT.from && s < LIFT.to) kit.rod(put(s, -0.04, -GAUGE + 0.04, base), put(s, -0.04, GAUGE - 0.04, base), 0.03, rail, group, 8);
    }
  }
  // Teeth beside the chain: a latch below the train clicks over them.
  const rack = piece('sperre');
  for (let s = HILLSIDE.from + TOOTH; s < LIFT.to; s += TOOTH) {
    where(s, 1, here);
    const tooth = kit.box([0.2, 0.1, 0.07], orange, rack, put(s, 0.05, 0.2, LOW), 0);
    tooth.rotation.set(0, 0, 0);
    tooth.quaternion.copy(facing(here)).multiply(tilt);
  }

  // --- chain, wheels of the chain, motor ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const sprockets = [LIFT.from, LIFT.to].map((s) => {
    const g = piece('kette');
    kit.bar('z', 0.15, 0.06, steelDark, g, [0, 0, 0], 24);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * Math.PI;
      kit.box([0.09, 0.07, 0.05], steel, g, [0.17 * Math.cos(a), 0.17 * Math.sin(a), 0], 0.015, [0, 0, a]);
    }
    kit.bar('z', 0.045, 0.5, steel, g, [0, 0, 0], 16);
    return { g, s };
  });
  const motor = piece('motor', [0, 0, -1.6]);
  const [mx, my] = put(LIFT.from, -0.12, 0);
  kit.bar('z', 0.34, 0.75, orange, motor, [mx, my, -1.5], 36);
  for (let i = 0; i < 5; i++) kit.bar('z', 0.37, 0.03, orange, motor, [mx, my, -1.72 + i * 0.11], 36);
  kit.bar('z', 0.24, 0.1, black, motor, [mx, my, -1.92], 28);
  kit.bar('z', 0.06, 1.2, steel, motor, [mx, my, -0.6], 16);
  kit.box([0.62, 0.12, 0.8], steelDark, motor, [mx, my - 0.4, -1.5], 0.02);
  for (const x of [-0.22, 0.22]) for (const z of [-1.75, -1.25]) kit.box([0.1, my - 0.42, 0.1], steelDark, motor, [mx + x, (my - 0.42) / 2, z], 0.01);

  // --- brakes: two rows of jaws, one on each side of the fin below the train ---------------------------------------------------------------------------------------------------------------------------
  const jaws = [-1, 1].map((k) => {
    const g = piece('bremse', [0, 0, k * 0.5]);
    for (let s = BRAKES.from + 0.4; s < BRAKES.to; s += 0.95) {
      const [x, y, z] = put(s, 0, 0);
      kit.box([0.72, 0.17, 0.05], copper, g, [x, y - 0.02, z + k * 0.075], 0.012);
      kit.box([0.6, 0.12, 0.09], steelDark, g, [x, y - 0.02, z + k * 0.145], 0.015);
    }
    return { g, k };
  });

  // --- the cars. Forwards is -x, the rails are at height 0. ---------------------------------------------------------------------------------------------------------------------------------------------
  const tub: Corner[] = [[-0.58, 0.42, 0.04], [-0.63, 0.54, 0.05], [-0.58, 0.76, 0.08], [-0.44, 0.92, 0.04], [-0.41, 0.875, 0.02], [-0.53, 0.74, 0.07], [-0.575, 0.54, 0.05], [-0.53, 0.475, 0.03], [0.5, 0.475, 0.03], [0.555, 0.62, 0.08], [0.46, 1.16, 0.02], [0.515, 1.17, 0.02], [0.61, 0.62, 0.1], [0.61, 0.42, 0.04]];
  const wall: Corner[] = [[-0.58, 0.42, 0.04], [-0.63, 0.54, 0.05], [-0.58, 0.76, 0.08], [-0.44, 0.92, 0.04], [-0.2, 0.86, 0.1], [0.05, 0.7, 0.2], [0.28, 0.76, 0.15], [0.42, 1.12, 0.08], [0.54, 1.12, 0.05], [0.61, 0.62, 0.1], [0.61, 0.42, 0.04]];
  const cars = Array.from({ length: CAR.count }, (_, i) => {
    const car = new Group();
    root.add(car);
    // Only the first car comes apart.
    const own = (part: string, apart: P3): Group => piece(part, i ? [0, 0, 0] : apart, car);
    const frame = own('fahrgestell', [0, 0, 0]);
    kit.box([1.0, 0.07, 0.34], steelDark, frame, [0, 0.36, 0], 0.02);
    for (const x of [-CAR.axle, CAR.axle]) {
      kit.box([0.09, 0.07, 1.66], steelDark, frame, [x, 0.33, 0], 0.02);
      for (const z of [-1, 1]) {
        kit.box([0.1, 0.62, 0.05], steelDark, frame, [x, 0.07, z * 0.83], 0.015);
        kit.bar('z', 0.03, 0.42, steel, frame, [x, 0.225, z * 0.64], 12);
        kit.bar('z', 0.03, 0.4, steel, frame, [x, -0.185, z * 0.63], 12);
        kit.box([0.06, 0.05, 0.16], steelDark, frame, [x, 0.09, z * 0.74], 0.01);
        kit.bar('y', 0.025, 0.2, steel, frame, [x, 0.02, z * 0.68], 12);
      }
    }
    kit.box([0.9, 0.3, 0.03], chrome, frame, [0, 0.17, 0], 0.01);
    if (i < CAR.count - 1) kit.rod([0.5, 0.36, 0], [CAR.apart - 0.5, 0.36, 0], 0.045, steel, frame, 12);
    const shellIn = own('wagen', [0, 1.15, 0]);
    kit.plate(shape(tub), 0.84, body, shellIn, 0, 0);
    for (const z of [-0.425, 0.425]) kit.face(shape(tub), cut, shellIn, z);
    for (const z of [-1, 1]) {
      const w = own('wagen', [0, 1.15, z * 1.1]);
      kit.plate(shape(wall), 0.06, body, w, z * 0.462, 0.012);
      kit.plate(shape([[-0.52, 0.47, 0.03], [-0.55, 0.56, 0.04], [0.52, 0.56, 0.03], [0.52, 0.47, 0.03]]), 0.075, trim, w, z * 0.468, 0);
      kit.lid(w, [0, 0, z * 1.4]);
    }
    const bench = own('sitz', [0.35, 1.75, 0]);
    kit.box([0.44, 0.12, 0.7], seat, bench, [0.1, 0.56, 0], 0.045);
    kit.box([0.1, 0.56, 0.7], seat, bench, [0.34, 0.86, 0], 0.045, [0, 0, -0.2]);
    const bar = own('buegel', [-0.5, 1.75, 0]);
    for (const z of [-0.33, 0.33]) kit.rod([0, 0, z], [0.36, 0, z], 0.025, steel, bar, 12);
    kit.bar('z', 0.025, 0.72, steel, bar, [0, 0, 0], 12);
    kit.bar('z', 0.055, 0.66, padding, bar, [0.36, 0, 0], 20);
    if (i) {
      const doll = piece('figur', [0, 0, 0], car);
      kit.turned('y', [[0.6, 0], [0.6, 0.17], [0.66, 0.19], [0.92, 0.15], [1.06, 0.09], [1.08, 0]], i === 1 ? violet : orange, doll, [0.1, 0, 0], 32);
      kit.ball(0.15, skin, doll, [0.1, 1.2, 0], undefined, 24);
      kit.ball(0.155, i === 1 ? orange : violet, doll, [0.112, 1.225, 0], [1, 0.95, 1], 24);
      for (const z of [-0.05, 0.05]) kit.ball(0.016, black, doll, [-0.045, 1.2, z], undefined, 10);
    }
    return { car, bar, spot: spot(), turn: new Quaternion() };
  });
  // What the front car has below: a hook for the chain and a latch for the teeth.
  const catcher = piece('sperre', [0, -0.35, -0.9], cars[0].car);
  kit.box([0.26, 0.07, 0.05], orange, catcher, [0.11, 0, 0], 0.015);
  kit.bar('z', 0.04, 0.12, steel, catcher, [0, 0, 0], 16);
  const hook = piece('kette', [0, -0.35, 0], cars[0].car);
  kit.box([0.07, 0.24, 0.05], steelDark, hook, [0.52, 0.22, 0], 0.012);
  kit.box([0.13, 0.05, 0.05], steelDark, hook, [0.49, 0.115, 0], 0.012);

  const cub = piece('teddy', [0, 1.6, 0]);
  const inner = new Group();
  cub.add(inner);
  const plush = new Group();
  inner.add(plush);
  plush.scale.setScalar(0.043);
  plush.rotation.y = Math.PI / 2;
  bear(kit, plush, undefined, 20);

  // --- arrow: how strongly the seat is pressed ---------------------------------------------------------------------------------------------------------------------------------------------------------
  const arrow = piece('kraft', [0, 0, 0], cars[0].car);
  const shaft = moving(kit.bar('y', 0.055, 1, orange, arrow, [0, 0.5, 0], 20));
  const tip = moving(kit.add(new ConeGeometry(0.15, 0.26, 28), orange, arrow));
  for (const m of [shaft, tip]) m.castShadow = false;

  // --- two glass pipes: height and speed ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const gauges = (['hoehe', 'schwung'] as const).map((part, i) => {
    const g = piece(part, [0, 0, 1.5]);
    const [x, z] = [TUBE.x[i], TUBE.z];
    kit.turned('y', [[0, 0], [0, 0.85], [0.3, 0.85], [0.42, 0.7], [TUBE.low, 0.7], [TUBE.low, 0]], pole, g, [x, 0, z], 40);
    kit.turned('y', [[TUBE.high, 0], [TUBE.high, 0.66], [TUBE.high + 0.16, 0.66], [TUBE.high + 0.2, 0.6], [TUBE.high + 0.2, 0]], pole, g, [x, 0, z], 40);
    const pane = moving(kit.bar('y', TUBE.r, TUBE.high - TUBE.low, glass, g, [x, (TUBE.high + TUBE.low) / 2, z], 40));
    pane.castShadow = false;
    pane.renderOrder = 3;
    const fill = moving(kit.bar('y', TUBE.r - 0.05, 1, i ? orange : violet, g, [x, 0, z], 36));
    const top = TUBE.high + 0.2;
    if (i) {
      // A wheel for speed.
      for (const r of [0.42]) kit.turned('z', [[-0.08, r - 0.1], [-0.08, r], [0.08, r], [0.08, r - 0.1], [-0.08, r - 0.1]], orange, g, [x, top + 0.46, z], 40);
      for (let k = 0; k < 3; k++) kit.box([0.72, 0.07, 0.07], orange, g, [x, top + 0.46, z], 0.02, [0, 0, (k * Math.PI) / 3]);
    } else for (const [dx, h, r] of [[-0.12, 0.85, 0.46], [0.34, 0.5, 0.32]]) kit.add(new ConeGeometry(r, h, 4), violet, g, [x + dx, top + h / 2, z], [0, Math.PI / 4, 0]);
    return { g, fill };
  });

  kit.bake();

  // --- rows of equal parts: supports, chain, wheels -----------------------------------------------------------------------------------------------------------------------------------------------------
  const many = (geometry: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent: Group): InstancedMesh => {
    const m = moving(new InstancedMesh(geometry, material, count));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  type Point = (hill: number) => P3;
  const beams: [Point, Point, number][] = [];
  const under = (s: number): Point => (h) => {
    where(s, h, here);
    return [here.at.x - here.up.x * SPINE, here.at.y - here.up.y * SPINE, here.at.z - here.up.z * SPINE];
  };
  const leg = (s: number, wide: number, r = 0.09): void => {
    for (const k of [-1, 1]) {
      const top = under(s);
      beams.push([(h) => { const [x, , z] = top(h); return [x, 0, z + k * wide]; }, top, r]);
    }
  };
  const bars = (s: number, wide: number, high: number): void => {
    // Cross bars between the two legs, always at the same share of the height.
    const top = under(s);
    const p = (k: number): Point => (h) => { const [x, y, z] = top(h); return [x, y * high, z + k * wide * (1 - high)]; };
    beams.push([p(-1), p(1), 0.055]);
  };
  for (const s of [-2.6, 0, 2.6, 5.2, 7.4]) leg(wrap(s), 0.45);
  for (const s of [9.6, 11.8, 14, 16.2, 18.4, 20.6]) {
    leg(s, mix(0.5, 1.25, clamp((s - 9) / 10)));
    if (s > 11) bars(s, mix(0.5, 1.25, clamp((s - 9) / 10)), 0.5);
  }
  // One strut from leg to leg, so that the lift looks like a frame.
  for (const [a, b] of [[11.8, 14], [14, 16.2], [16.2, 18.4], [18.4, 20.6]]) {
    const [lower, upper] = [under(a), under(b)];
    beams.push([(h) => { const [x, y, z] = lower(h); return [x, y * 0.5, z]; }, upper, 0.05]);
  }
  for (const s of [at.top + 2.4, at.top + 5.6]) {
    const top = under(s);
    beams.push([(h) => { const [x, , z] = top(h); return [x, 0, z]; }, top, 0.13]);
  }
  for (const s of [at.edge + 1.2, at.edge + 3.4, at.drop + 1, at.out + 0.8]) {
    leg(s, 1);
    bars(s, 1, 0.5);
  }
  for (const s of [at.out + 3.2, at.loop + 0.6, at.up + 0.4, (at.bump + at.down) / 2, at.brake, at.brake + 3, at.back, at.back + 5.4, at.home, (at.home + LENGTH) / 2]) leg(s, 0.45);
  // The loop hangs between two columns that stand behind it.
  const round = Array.from({ length: 60 }, (_, i) => mix(at.loop, at.up, (i + 0.5) / 60));
  const reach = (k: number): number => round.reduce((best, s) => (where(s, 1, here).at.x * k > where(best, 1, spare).at.x * k ? s : best), round[30]);
  const peak = round.reduce((best, s) => (where(s, 1, here).at.y > where(best, 1, spare).at.y ? s : best), round[30]);
  for (const k of [-1, 1]) {
    const by = reach(k);
    const [x, y] = under(by)(1);
    const [cx, cz] = [x + k * 0.9, -2.6];
    const [px, py, pz] = under(peak)(1);
    beams.push([() => [cx, 0, cz], () => [cx, y + 1.4, cz], 0.17]);
    beams.push([() => [cx, y, cz], under(by), 0.09]);
    beams.push([() => [cx, y + 1.4, cz], () => [px, py, pz], 0.1]);
  }
  const supports = many(new CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0), pole, beams.length, piece('stuetze'));
  const [A, B, up1, q, matrix, size] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0), new Quaternion(), new Matrix4(), new Vector3()];
  function stand(h: number): void {
    beams.forEach(([from, to, r], i) => {
      A.set(...from(h));
      B.set(...to(h));
      const long = B.sub(A).length();
      q.setFromUnitVectors(up1, B.normalize());
      supports.setMatrixAt(i, matrix.compose(A, q, size.set(r, Math.max(0.01, long), r)));
    });
    supports.instanceMatrix.needsUpdate = true;
  }

  const upper = LIFT.to - LIFT.from;
  const links = Math.floor((2 * upper) / LINK);
  const chain = many(new CylinderGeometry(0.035, 0.035, 0.2, 8).rotateZ(Math.PI / 2).scale(1, 1.1, 2.1), steelDark, links, piece('kette'));
  function pull(h: number): void {
    for (let i = 0; i < links; i++) {
      const u = (((i / links) * 2 * upper + state.chain) % (2 * upper)) / upper;
      const back = u > 1;
      where(LIFT.from + (back ? 2 - u : u) * upper, h, here);
      A.copy(here.at).addScaledVector(here.up, back ? -0.24 : 0.045);
      chain.setMatrixAt(i, matrix.compose(A, facing(here), size.setScalar(1)));
    }
    chain.instanceMatrix.needsUpdate = true;
    for (const { g, s } of sprockets) {
      where(s, h, here);
      A.copy(here.at).addScaledVector(here.up, -0.1);
      kit.put(g, A.x, A.y, A.z, state.chain / 0.2);
    }
  }

  // Run wheels on top, wheels at the side, wheels below: together they hold on to the rail.
  const spokes = (r: number, wide: number): BufferGeometry => {
    const g = new CylinderGeometry(r, r, wide, 24);
    return g.rotateX(Math.PI / 2);
  };
  const KINDS = [
    { part: 'laufrad', r: 0.155, wide: 0.11, y: RAIL + 0.155, z: GAUGE, turn: 1, off: [0, 0.25, 0.55] },
    { part: 'seitenrad', r: 0.1, wide: 0.09, y: 0, z: GAUGE + RAIL + 0.1, turn: 0, off: [0, -0.1, 0.95] },
    { part: 'unterrad', r: 0.11, wide: 0.11, y: -RAIL - 0.115, z: GAUGE, turn: -1, off: [0, -0.5, 0.55] },
  ] as const;
  const wheels = KINDS.map((k) => {
    const g = piece(k.part);
    return { ...k, tread: many(spokes(k.r, k.wide), tyre, CAR.count * 4, g), cap: many(spokes(k.r * 0.55, k.wide + 0.03), hub, CAR.count * 4, g), nut: many(new CylinderGeometry(k.r * 0.13, k.r * 0.13, k.wide + 0.05, 8).rotateX(Math.PI / 2).translate(k.r * 0.34, 0, 0), chrome, CAR.count * 4, g) };
  });
  // Wheels between the rails drive the train through the station.
  const PUSH = Array.from({ length: 12 }, (_, i) => mix(LENGTH - 11, LENGTH + 6.6, i / 11));
  const pushers = many(spokes(0.17, 0.1), black, PUSH.length, piece('antrieb'));
  const pushHubs = many(new CylinderGeometry(0.03, 0.03, 0.24, 8).rotateX(Math.PI / 2).translate(0.09, 0, 0), chrome, PUSH.length, pushers.parent as Group);

  let state = start;
  let rider: Coaster | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let on = false;
  let rested = false;
  let stood = -1;
  let ran = 0;
  let squash = 1;
  let heard = false;
  /** Turn of the pushing wheels. */
  let pushed = 0;
  const base = spot();
  const home = where(CAR.apart, 1, spot()).at.clone();
  const spin = new Quaternion();
  const local = new Vector3();
  const zAxis = new Vector3(0, 0, 1);

  function arrange(): void {
    const { hill: h } = state;
    for (const g of [ground, hay, platform, low, motor, supports.parent as Group, chain.parent as Group, pushers.parent as Group, ...gauges.map((x) => x.g), ...wheels.map((w) => w.tread.parent as Group)]) kit.put(g, 0, 0);
    for (const g of [hill, rack]) {
      kit.put(g, 0, LOW);
      g.scale.y = h;
    }
    if (stood !== h) {
      stood = h;
      stand(h);
    }
    pull(h);
    for (const { g, k } of jaws) kit.put(g, 0, 0, state.braking ? 0 : k * 0.045);

    cars.forEach((c, i) => {
      const s = state.s + (1 - i) * CAR.apart;
      where(s, h, c.spot);
      c.turn.copy(facing(c.spot));
      c.car.position.copy(c.spot.at);
      c.car.quaternion.copy(c.turn);
      const free = i === 0 && !state.belted;
      kit.put(c.bar, -0.36, 0.76, 0, mix(1.35, 0.02, free ? 0 : smooth(0, 1, state.bars)));
    });
    kit.put(hook, 0, 0);
    // The latch falls from tooth to tooth.
    const front = state.s + CAR.apart;
    const onRack = front - 0.3 > HILLSIDE.from && front < LIFT.to;
    const along = (((front - HILLSIDE.from) / TOOTH) % 1 + 1) % 1;
    kit.put(catcher, -0.05, 0.24, -0.2, onRack ? -0.42 + 0.22 * along : -0.1);
    for (const g of cars[0].car.children) if (g.userData.part === 'fahrgestell' || g.userData.part === 'wagen' || g.userData.part === 'sitz') kit.put(g as Group, 0, 0);

    wheels.forEach((w) => {
      for (let i = 0; i < CAR.count * 4; i++) {
        const c = cars[Math.floor(i / 4)];
        const [fx, fz] = [i % 2 ? 1 : -1, i % 4 < 2 ? -1 : 1];
        const e = i < 4 ? phases.apart : 0;
        local.set(fx * CAR.axle, w.y + e * w.off[1], fz * (w.z + e * w.off[2])).applyQuaternion(c.turn).add(c.spot.at);
        // Forwards is -x: a wheel on top of the rail turns to the left, one below it to the right.
        if (w.turn) spin.setFromAxisAngle(zAxis, (w.turn * ran) / w.r);
        else spin.setFromAxisAngle(up1, (fz * ran) / w.r).multiply(q.setFromAxisAngle(size.set(1, 0, 0), Math.PI / 2));
        spin.premultiply(c.turn);
        matrix.compose(local, spin, size.setScalar(1));
        for (const m of [w.tread, w.cap, w.nut]) m.setMatrixAt(i, matrix);
      }
      for (const m of [w.tread, w.cap, w.nut]) m.instanceMatrix.needsUpdate = true;
    });
    PUSH.forEach((s, i) => {
      where(s, h, here);
      A.copy(here.at).addScaledVector(here.up, 0.02);
      A.z += 0.24;
      matrix.compose(A, spin.setFromAxisAngle(zAxis, -pushed / 0.17), size.setScalar(1));
      pushers.setMatrixAt(i, matrix);
      pushHubs.setMatrixAt(i, matrix);
    });
    pushers.instanceMatrix.needsUpdate = pushHubs.instanceMatrix.needsUpdate = true;

    // Teddy: in the car, above it, or lying in the grass.
    const seatAt = cars[0];
    const { bear: b } = state;
    const p = press(front, state.v, h, HEART);
    const inCar = b.state === 'sits' || b.state === 'floats';
    if (inCar) {
      const high = 0.6 + (b.state === 'floats' ? Math.max(0, b.high) : 0);
      A.copy(seatAt.spot.at).addScaledVector(seatAt.spot.up, high);
      local.set(0.08, 0, 0).applyQuaternion(seatAt.turn);
      A.add(local);
      kit.put(cub, A.x, A.y, A.z);
      cub.quaternion.copy(seatAt.turn);
    } else {
      kit.put(cub, b.at.x, b.at.y + 0.6, b.at.z);
      const flat = b.state === 'lies' ? 1 : 0;
      cub.quaternion.setFromAxisAngle(zAxis, flat ? -1.45 : -b.turned);
    }
    const want = inCar && state.doing !== 'waits' ? clamp(1 - 0.045 * (p - 1), 0.84, 1.08) : 1;
    squash = want;
    inner.scale.set(1 + (1 - squash) * 0.5, squash, 1 + (1 - squash) * 0.5);

    const showing = phases.cut > 0.3 && phases.apart < 0.05 && inCar && (Math.abs(state.v) > 0.3 || riding !== null) && state.doing === 'runs';
    arrow.visible = showing;
    if (showing) {
      const long = clamp(Math.abs(p) * 0.27, 0.02, 1.4);
      kit.put(arrow, 0.08, 1.55, 0);
      // Pointing down: pressed into the seat. Pointing up: lifted out of it.
      shaft.scale.y = long;
      shaft.position.y = (p >= 0 ? 0.24 : 0) + long / 2;
      tip.position.y = p >= 0 ? 0.13 : long + 0.13;
      tip.rotation.z = p >= 0 ? Math.PI : 0;
    }

    const { height, speed } = state.energy;
    const full = G * 9.2;
    gauges.forEach(({ fill }, i) => {
      const high = Math.max(0.02, clamp((i ? speed : height) / full) * (TUBE.high - TUBE.low - 0.05));
      fill.scale.y = high;
      fill.position.y = TUBE.low + high / 2;
    });
    kit.setPhases(phases);
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    const before = state.s;
    state.step(dt);
    let gone = state.s - before;
    if (gone < -LENGTH / 2) gone += LENGTH;
    ran += gone;
    const pushing = state.doing === 'runs' && (state.s < LIFT.from + 3 || state.s > LENGTH - 13);
    if (pushing) pushed += (state.s > LENGTH - 13 ? Math.min(CREEP, state.v) : state.v) * dt;
    if (state.doing === 'waits' && !on) heard = false;
    if (state.calm) {
      if (rested) return false;
      rested = true;
    } else rested = false;
    arrange();
    return !rested;
  }
  arrange();

  const S = (v: number): number => v * SCALE;
  const nosePoint = (s: number, h: number, target: Vector3): Vector3 => {
    where(s, h, base);
    // On the nose of the car, so that the teddy can be seen.
    return target.copy(base.at).addScaledVector(base.up, 1.02).addScaledVector(base.ahead, 0.66).multiplyScalar(SCALE).add(root.position);
  };
  return {
    root,
    home: {
      direction: [2.4, 2.7, -8.6],
      target: [0, S(4.7), 0],
      size: [S(39), S(15)],
      apartZoom: -0.84,
      apartShift: [S(home.x) + root.position.x, S(2.6 - 4.7), S(home.z) + root.position.z],
      cutZoom: -0.8,
      cutShift: [S(home.x + 1.2) + root.position.x, S(2.5 - 4.7), S(home.z) + root.position.z],
    },
    footprint: [S(20), S(6)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      on = value;
      rested = false;
      if (on && state.doing === 'waits') state.go();
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'los' && value) state.go();
      if (control === 'berg') state.wantHill = mix(HILL.low, 1, clamp(value));
      heard = true;
      rested = false;
    },
    value: (control) => (control === 'berg' ? (state.wantHill - HILL.low) / (1 - HILL.low) : 0),
    step,
    setExperiment(value) {
      state.trouble(value);
      rested = false;
    },
    // Close to the train the camera goes along with it.
    around() {
      const near = riding === null ? Math.max(phases.cut, phases.apart) : 0;
      if (!near) return { rise: 0, dark: 0 };
      where(state.front, state.hill, base);
      return { rise: 0, dark: 0, along: [S(base.at.x - home.x) * near, S(base.at.y - home.y) * near, S(base.at.z - home.z) * near] };
    },
    sound(): Sound {
      const loud = heard && riding === null ? 1 : 0;
      const climbing = state.doing === 'runs' && state.front > HILLSIDE.from && state.front < LIFT.to;
      return { tones: [], hiss: loud * 0.3 * clamp(Math.abs(state.v) / 13) ** 2, knock: { count: climbing ? Math.floor((state.front - HILLSIDE.from) / TOOTH) : 0, hz: 1300, power: climbing ? loud * 0.6 : 0 } };
    },
    pathAt: (s, target) => nosePoint(frontAt(clamp(s)), 1, target),
    ride(s) {
      if (s === null) state = start;
      else {
        rider ??= new Coaster();
        state = rider;
        const front = frontAt(s);
        state.s = front - CAR.apart;
        state.v = s >= 1 || s <= 0 ? 0 : usual(state.s);
        state.doing = s > 0 ? 'runs' : 'waits';
        state.bars = smooth(0, 0.02, s);
        state.chain = state.s;
        state.braking = front > BRAKES.from + CAR.apart;
        ran = state.s;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}

const spare = spot();
const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.3);
const [ex, ey, ez, basis, facingTo] = [new Vector3(), new Vector3(), new Vector3(), new Matrix4(), new Quaternion()];
/** Turn of a thing that looks forwards along -x and stands on the track. The same object each time: copy it. */
function facing(at: Spot): Quaternion {
  ex.copy(at.ahead).negate();
  ey.copy(at.up);
  ez.crossVectors(ex, ey);
  return facingTo.setFromRotationMatrix(basis.makeBasis(ex, ey, ez));
}
