import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Vector3, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { ARC, COMB, COUNT, EDGE, FLAT, FLOOR, FROM, GAP, LINK, LOOP, LOW, PLATE, RAIL, REAR, RISE, ROLLER, RUN, STEP, TEETH, TO, UP, WHEEL, add, calm, chain, parked, place, rear, riser, stand, step as advance, tilt, type Stairs } from './motion';

const SCALE = 0.98; // one metre in the hall
/** The stairs go up to the right of the screen: there x gets smaller. */
const MID = 2.85;
const X = (u: number): number => MID - u;
/** Half the width of a step, and where the two rows of rollers run. */
const WIDE = 0.39;
const [REAR_Z, CHAIN_Z] = [0.42, 0.48];
const SIDE = 0.64;

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const panel = palette.shell('#CBD3D5', 0.42, 0.35, { side: 2 });
  const stone = palette.shell('#D8D4CA', 0.8, 0, { side: 2 });
  const plateSkin = palette.shell('#98A3A7', 0.4, 0.6);
  const pane = palette.solid('#BFE0E6', 0.05, 0, { clearcoat: 1, transparent: true, opacity: 0.2, depthWrite: false });
  const alu = palette.solid('#B9C1C4', 0.38, 0.55, { side: 2 });
  const line = palette.solid('#F2C230', 0.5);
  const iron = palette.solid('#56636A', 0.5, 0.35);
  /** Each pair of rollers has the colour of its own rail. */
  const first = palette.solid('#2A8E86', 0.45, 0.1, { side: 2, clearcoat: 0.4 });
  const second = palette.solid('#E58A2C', 0.45, 0, { side: 2, clearcoat: 0.4 });
  const rubber = palette.solid('#24292B', 0.6, 0, { clearcoat: 0.3 });
  const mark = palette.solid('#E9ECEA', 0.5);
  const motorSkin = palette.solid('#5C7F92', 0.45, 0.3);
  const bags = ['#2D7F8C', '#D9883A', '#6B8F4E', '#7A5A86'].map((c) => palette.solid(c, 0.55, 0, { clearcoat: 0.3 }));

  /** Outline given in u and y. */
  const flat = (points: P2[]): Corner[] => points.map(([u, y]): Corner => [X(u), y]);
  const slab = (points: P2[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Group, ...holes: P2[][]): void => {
    kit.add(new ExtrudeGeometry(shape(flat(points), ...holes.map(flat)), { depth: z1 - z0, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, z0), material, parent);
  };
  /** The course of the treads, from the first flat piece to the last. */
  const course = (): P2[] => {
    // Points only where it bends.
    const bends = [FLAT, UP - FLAT - ARC].flatMap((from) => Array.from({ length: 11 }, (_, i) => from + (i / 10) * ARC));
    return [0.0001, ...bends, UP].map((s): P2 => [chain(s).u, chain(s).y]);
  };
  const lift = (points: P2[], by: number): P2[] => points.map(([u, y]): P2 => [u, y + by]);

  // --- floors, truss, cladding --------------------------------------------------------------------------------------------------------
  const [LEFT, RIGHT] = [-0.62, RUN + 1.32];
  const GROUND = FLOOR + PLATE;
  const down = kit.piece('boden', [0.7, 0, 0]);
  slab([[-1.35, 0.02], [LEFT - 0.01, 0.02], [LEFT - 0.01, GROUND], [-1.35, GROUND]], -0.85, 0.85, stone, down);
  const upstairs = kit.piece('boden', [-0.7, 0, 0]);
  slab([[RIGHT + 0.01, GROUND + RISE - 0.22], [RIGHT + 0.52, GROUND + RISE - 0.22], [RIGHT + 0.52, GROUND + RISE], [RIGHT + 0.01, GROUND + RISE]], -0.85, 0.85, stone, upstairs);
  slab([[RIGHT + 0.12, 0.02], [RIGHT + 0.42, 0.02], [RIGHT + 0.42, GROUND + RISE - 0.22], [RIGHT + 0.12, GROUND + RISE - 0.22]], -0.3, 0.3, stone, upstairs);

  const top = [[LEFT, LOW + WHEEL] as P2, ...course(), [RIGHT, LOW + WHEEL + RISE] as P2];
  const under = lift(top, -WHEEL * 2 - 0.2);
  const A_SKIN: P3 = [0, 0, 0];
  const [skin, skinNear] = [kit.piece('verkleidung', A_SKIN), kit.piece('verkleidung', [0, 0, -0.9])];
  const outline = [...lift(top, 0.16), ...[...under].reverse()];
  slab(outline, SIDE, SIDE + 0.02, panel, skin);
  slab(outline, -SIDE - 0.02, -SIDE, panel, skinNear);
  const belly = [...under, ...lift([...under].reverse(), 0.02)];
  slab(belly, 0, SIDE, panel, skin);
  slab(belly, -SIDE, 0, panel, skinNear);
  kit.face(shape(flat(belly)), cut, skin, -0.001);
  for (const u of [LEFT, RIGHT - 0.02]) {
    const y = u < 0 ? 0 : RISE;
    const wall: P2[] = [[u, LOW - WHEEL - 0.2 + y], [u + 0.02, LOW - WHEEL - 0.2 + y], [u + 0.02, FLOOR + y], [u, FLOOR + y]];
    slab(wall, 0, SIDE, panel, skin);
    slab(wall, -SIDE, 0, panel, skinNear);
    kit.face(shape(flat(wall)), cut, skin, -0.001);
  }
  kit.lid(skinNear, [0, 0, -0.9]);

  const [truss, trussNear] = [kit.piece('fachwerk', [0, 0.35, 0]), kit.piece('fachwerk', [0, 0.35, -0.9])];
  const ribs = Array.from({ length: 13 }, (_, i) => (i / 12) * UP);
  for (const [z, g] of [[SIDE - 0.05, truss], [-SIDE + 0.05, trussNear]] as const) {
    const point = (s: number, by: number): P3 => {
      const p = chain(s || 0.0001);
      return [X(p.u), p.y + by, z];
    };
    const [high, low] = [0.03, -2 * WHEEL - 0.14];
    ribs.forEach((s, i) => {
      kit.rod(point(s, high), point(s, low), 0.018, iron, g, 8);
      if (!i) return;
      const t = ribs[i - 1];
      kit.rod(point(t, high), point(s, high), 0.024, iron, g, 8);
      kit.rod(point(t, low), point(s, low), 0.024, iron, g, 8);
      kit.rod(i % 2 ? point(t, low) : point(t, high), i % 2 ? point(s, high) : point(s, low), 0.016, iron, g, 8);
    });
    for (const [s, u, y] of [[0, LEFT + 0.05, 0], [UP, RIGHT - 0.05, RISE]]) for (const by of [high, low]) {
      kit.rod(point(s, by), [X(u), LOW + WHEEL + y + by, z], 0.024, iron, g, 8);
      kit.rod([X(u), LOW + WHEEL + y + high, z], [X(u), LOW + WHEEL + y + low, z], 0.024, iron, g, 8);
    }
  }
  kit.lid(trussNear, [0, 0, -0.9]);

  // --- balustrade and handrail -------------------------------------------------------------------------------------------------------------
  const A_RAIL: P3 = [0, 3.4, 0];
  const NEWEL = (RAIL - 0.05) / 2;
  const BASE = 0.06;
  const [S0, S1] = [0.1, UP - 0.1];
  const LEN = S1 - S0;
  const RAILS = 2 * LEN + 2 * Math.PI * NEWEL;
  /** The closed way of the handrail: forwards on top, round the end, back inside the base. */
  const railAt = (way: number): { u: number; y: number; angle: number } => {
    const s = ((way % RAILS) + RAILS) % RAILS;
    if (s <= LEN) {
      const p = chain(S0 + s);
      return { u: p.u, y: p.y + EDGE[1] + RAIL, angle: p.angle };
    }
    const round = Math.PI * NEWEL;
    if (s <= LEN + round) {
      const a = (s - LEN) / NEWEL;
      const p = chain(S1);
      return { u: p.u + NEWEL * Math.sin(a), y: p.y + EDGE[1] + RAIL - NEWEL + NEWEL * Math.cos(a), angle: -a };
    }
    if (s <= 2 * LEN + round) {
      const p = chain(S1 - (s - LEN - round));
      return { u: p.u, y: p.y + EDGE[1] + RAIL - 2 * NEWEL, angle: p.angle - Math.PI };
    }
    const a = (s - 2 * LEN - round) / NEWEL;
    const p = chain(S0);
    return { u: p.u - NEWEL * Math.sin(a), y: p.y + EDGE[1] + RAIL - NEWEL - NEWEL * Math.cos(a), angle: -Math.PI - a };
  };
  const loopPoints = Array.from({ length: 150 }, (_, i) => railAt((i / 150) * RAILS));
  const [glass, glassNear] = [kit.piece('balustrade', A_RAIL), kit.piece('balustrade', [0, 3.4, -0.9])];
  const [band, bandNear] = [kit.piece('handlauf', [0, 4.0, 0]), kit.piece('handlauf', [0, 4.0, -0.9])];
  const deck = [...lift(course(), BASE + EDGE[1] - 0.03), ...lift(course(), EDGE[1] + 0.16).reverse()];
  for (const [s, g, b] of [[1, glass, band], [-1, glassNear, bandNear]] as const) {
    const [z0, z1] = s > 0 ? [WIDE + 0.015, SIDE + 0.03] : [-SIDE - 0.03, -WIDE - 0.015];
    slab(deck, z0, z1, plateSkin, g);
    slab(loopPoints.map((p): P2 => [p.u + 0.03 * Math.sin(p.angle), p.y - 0.03 * Math.cos(p.angle)]), s * 0.53 - 0.007, s * 0.53 + 0.007, pane, g);
    // The belt: a flat oval, laid along its way.
    const rows = [...loopPoints, loopPoints[0]].map((p): P3[] => Array.from({ length: 13 }, (_, j) => {
      const a = (j / 12) * 2 * Math.PI;
      const h = 0.022 * Math.sin(a);
      return [X(p.u - h * Math.sin(p.angle)), p.y + h * Math.cos(p.angle), s * 0.53 + 0.042 * Math.cos(a)];
    }));
    kit.loft(rows, rubber, b, false);
  }

  // --- plates with combs ----------------------------------------------------------------------------------------------------------------------
  const CLEAT = 0.052;
  const cleats = Array.from({ length: 7 }, (_, i) => 0.03 + i * CLEAT);
  for (const end of [0, 1]) {
    const y = FLOOR + end * RISE;
    const u = (d: number): number => (end ? RUN - d : d);
    const apart: P3 = [end ? -0.5 : 0.5, 2.75, 0];
    const [far, near] = [kit.piece('platte', apart), kit.piece('platte', [apart[0], 2.75, -0.9])];
    const edge = end ? RUN - RIGHT : LEFT;
    const board: P2[] = [[u(edge), y + 0.012], [u(COMB - 0.1), y + 0.012], [u(COMB - 0.1), y + PLATE], [u(edge), y + PLATE]];
    slab(board, 0, SIDE, plateSkin, far);
    slab(board, -SIDE, 0, plateSkin, near);
    kit.face(shape(flat(board)), cut, far, -0.001);
    kit.lid(near, [0, 0, -0.9]);
    const [comb, combNear] = [kit.piece('kamm', apart), kit.piece('kamm', [apart[0], 2.75, -0.9])];
    const wedge: P2[] = [[u(COMB - 0.1), y + 0.012], [u(COMB), y + 0.012], [u(COMB), y + 0.02], [u(COMB - 0.1), y + PLATE + 0.001]];
    const tooth: P2[] = [[u(COMB - 0.01), y + 0.002], [u(COMB + 0.075), y + 0.002], [u(COMB + 0.075), y + 0.006], [u(COMB - 0.01), y + 0.02]];
    slab(wedge, 0, WIDE, line, comb);
    slab(wedge, -WIDE, 0, line, combNear);
    for (const z of [...cleats, WIDE + 0.0]) for (const [s, g] of [[1, comb], [-1, combNear]] as const) {
      const m = s * (z - CLEAT / 2);
      if (Math.abs(m) < WIDE - 0.02) slab(tooth, m - 0.009, m + 0.009, line, g);
    }
    kit.lid(combNear, [0, 0, -0.9]);
  }

  // --- rails: a strip that follows the rollers ----------------------------------------------------------------------------------------------------
  const strip = (n: number): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array((n + 1) * 8 * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < n; i++) for (let side = 0; side < 4; side++) {
      const [a, b] = [i * 8 + side * 2, i * 8 + side * 2 + 1];
      index.push(a, b, a + 8, b, b + 8, a + 8);
    }
    g.setIndex(index);
    return g;
  };
  /** Lays a rail along places, on the side that `normal` points to. */
  const lay = (g: BufferGeometry, way: { at: P2; normal: P2 }[], z: number, thick = 0.016, half = 0.02): void => {
    const at = g.getAttribute('position') as BufferAttribute;
    way.forEach(({ at: [u, y], normal: [nu, ny] }, i) => {
      const near = [u + nu * ROLLER, y + ny * ROLLER];
      const far = [u + nu * (ROLLER + thick), y + ny * (ROLLER + thick)];
      const ring: P3[] = [[near[0], near[1], z - half], [near[0], near[1], z + half], [far[0], far[1], z + half], [far[0], far[1], z - half]];
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % 4];
        at.setXYZ(i * 8 + k * 2, X(p[0]), p[1], p[2]);
        at.setXYZ(i * 8 + k * 2 + 1, X(q[0]), q[1], q[2]);
      });
    });
    at.needsUpdate = true;
    g.computeVertexNormals();
  };
  const track = (f: (s: number) => P2, from: number, to: number, n: number, away = -1): { at: P2; normal: P2 }[] => Array.from({ length: n + 1 }, (_, i) => {
    const s = mix(from, to, i / n);
    const [a, b] = [f(s - 0.004), f(s + 0.004)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { at: f(s), normal: [(-away * (a[1] - b[1])) / long, (-away * (b[0] - a[0])) / long * -1].map((v) => v * -1) as P2 };
  });
  const axle = (s: number): P2 => [chain(s).u, chain(s).y];
  const back = (s: number): P2 => rear(s);
  const BACK = [UP + Math.PI * WHEEL, 2 * UP + Math.PI * WHEEL];
  const A_TRACK: P3 = [0, 1.15, 0];
  const N = 70;
  const bent: { g: BufferGeometry; z: number }[] = [];
  for (const s of [1, -1]) {
    const [one, two] = [kit.piece('schiene', s > 0 ? A_TRACK : [0, 1.15, -0.9]), kit.piece('stuetzschiene', s > 0 ? [0, 0.8, 0] : [0, 0.8, -0.9])];
    const put = (way: { at: P2; normal: P2 }[], z: number, m: MeshPhysicalMaterial, g: Group): BufferGeometry => {
      const geometry = strip(way.length - 1);
      lay(geometry, way, z);
      kit.add(geometry, m, g);
      return geometry;
    };
    put(track(axle, 0.05, UP - 0.05, N), s * CHAIN_Z, first, one);
    put(track(axle, BACK[0] + 0.05, BACK[1] - 0.05, N, 1), s * CHAIN_Z, first, one);
    const moving = put(track(back, 0.3, UP, N), s * REAR_Z, second, two);
    two.children[two.children.length - 1].userData.moves = true;
    bent.push({ g: moving, z: s * REAR_Z });
    put(track(back, BACK[0] + 0.32, BACK[1] - 0.02, N, 1), s * REAR_Z, second, two);
    // At the ends the second rail leads the rollers round on the outside.
    put(track(back, UP, BACK[0] + 0.32, 36, 1), s * REAR_Z, second, two);
    put(track(back, BACK[1], LOOP + 0.32, 36, 1), s * REAR_Z, second, two);
    if (s < 0) {
      kit.lid(one, [0, 0, -0.9]);
      kit.lid(two, [0, 0, -0.9]);
    }
  }

  // --- wheels, motor ------------------------------------------------------------------------------------------------------------------------------------
  const cog = (n: number, r: number, tip: number, valley: number): Corner[] => Array.from({ length: n * 6 }, (_, i): Corner => {
    const a = (i / (n * 6)) * 2 * Math.PI;
    const f = 0.5 - 0.5 * Math.cos((i / 6) * 2 * Math.PI);
    const q = r + mix(-valley, tip, smooth(0.1, 0.8, f));
    return [q * Math.sin(a), q * Math.cos(a)];
  });
  const ringHoles = (n: number, at: number, r: number): Corner[][] => Array.from({ length: n }, (_, i) => Array.from({ length: 14 }, (_, j): Corner => {
    const [a, b] = [((i + 0.5) / n) * 2 * Math.PI, -(j / 14) * 2 * Math.PI];
    return [at * Math.sin(a) + r * Math.cos(b), at * Math.cos(a) + r * Math.sin(b)];
  }));
  const A_WHEELS: P3 = [0, 1.75, 0];
  const DRIVE = { r: 0.27, z: 0.2, n: 26 };
  const PINION = { u: RUN + 0.93, y: LOW + RISE + 0.02, r: 0.083, n: 8 };
  const wheels = [0, 1].map((end) => [1, -1].map((s) => {
    const g = kit.piece(end ? 'antriebsrad' : 'umlenkrad', [A_WHEELS[0], A_WHEELS[1], s > 0 ? 0 : -0.9]);
    kit.add(new ExtrudeGeometry(shape(cog(TEETH, WHEEL, 0.02, 0.024), ...ringHoles(6, 0.22, 0.075)), { depth: 0.018, bevelEnabled: false }).translate(0, 0, s * CHAIN_Z - 0.009), steelDark, g);
    kit.bar('z', 0.045, CHAIN_Z + 0.03, steel, g, [0, 0, s * (CHAIN_Z + 0.03) / 2], 24);
    kit.bar('z', 0.085, 0.07, steelDark, g, [0, 0, s * CHAIN_Z], 24);
    if (end && s > 0) kit.add(new ExtrudeGeometry(shape(cog(DRIVE.n, DRIVE.r, 0.014, 0.014), ...ringHoles(5, 0.155, 0.055)), { depth: 0.02, bevelEnabled: false }).translate(0, 0, DRIVE.z - 0.01), iron, g);
    if (s < 0) kit.lid(g, [0, 0, -0.9]);
    return g;
  }));
  const A_MOTOR: P3 = [-0.9, 0.4, 0];
  const motor = kit.piece('motor', A_MOTOR);
  kit.box([0.3, 0.34, 0.24], iron, motor, [X(PINION.u), PINION.y - 0.02, 0.4], 0.04);
  kit.bar('y', 0.14, 0.36, motorSkin, motor, [X(PINION.u), PINION.y - 0.38, 0.4], 32);
  for (let i = 0; i < 12; i++) kit.box([0.018, 0.3, 0.03], motorSkin, motor, [X(PINION.u) + 0.148 * Math.cos(i * 0.5236), PINION.y - 0.38, 0.4 + 0.148 * Math.sin(i * 0.5236)], 0, [0, -i * 0.5236, 0]);
  kit.bar('y', 0.1, 0.05, steelDark, motor, [X(PINION.u), PINION.y - 0.58, 0.4], 28);
  const pinion = kit.piece('motor', A_MOTOR);
  kit.add(new ExtrudeGeometry(shape(cog(PINION.n, PINION.r, 0.014, 0.014)), { depth: 0.02, bevelEnabled: false }).translate(0, 0, DRIVE.z - 0.01), steelDark, pinion);
  kit.bar('z', 0.022, 0.16, steel, pinion, [0, 0, DRIVE.z + 0.05], 14);

  // --- suitcases ----------------------------------------------------------------------------------------------------------------------------------------------
  const luggage = bags.map((m) => {
    const g = kit.piece('koffer');
    kit.box([0.2, 0.4, 0.3], m, g, [0, 0.235, 0], 0.035);
    for (const y of [0.13, 0.34]) kit.box([0.206, 0.018, 0.306], black, g, [0, y, 0], 0.008);
    for (const z of [-0.07, 0.07]) kit.bar('y', 0.007, 0.1, chrome, g, [0, 0.48, z], 8);
    kit.bar('z', 0.013, 0.17, black, g, [0, 0.53, 0], 10);
    for (const x of [-0.07, 0.07]) for (const z of [-0.11, 0.11]) kit.bar('z', 0.02, 0.025, black, g, [x, 0.02, z], 12);
    return g;
  });

  kit.bake();

  // --- rows of equal parts: steps, rollers, links ------------------------------------------------------------------------------------------------------------------
  const row = (geometry: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent: Object3D): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const join = (parts: BufferGeometry[]): BufferGeometry => mergeGeometries(parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    g.deleteAttribute('uv');
    return g;
  }));
  /** Profile of a step, given uphill and upwards from its chain axle. */
  const local = (points: P2[]): Corner[] => points.map(([u, y]): Corner => [-u, y]);
  const extrude = (points: P2[], z0: number, z1: number, ...holes: P2[][]): BufferGeometry => new ExtrudeGeometry(shape(local(points), ...holes.map(local)), { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
  const front = EDGE[0] - STEP + GAP;
  const rise = riser();
  const face: P2[] = [[EDGE[0], EDGE[1]], ...rise, ...[...rise].reverse().map(([u, y]): P2 => [u + 0.016, Math.min(y, EDGE[1] - 0.018)]), [EDGE[0], EDGE[1] - 0.018]];
  const foot = rise[rise.length - 1];
  const frame: P2[] = [[EDGE[0] - 0.01, EDGE[1] - 0.018], [front + 0.02, EDGE[1] - 0.018], [foot[0] + 0.012, foot[1] + 0.01], [REAR[0] - 0.035, REAR[1] - 0.01], [REAR[0], REAR[1] - 0.04], [REAR[0] + 0.045, REAR[1] - 0.02], [0.02, -0.04], [0.045, 0]];
  const window: P2[] = [[-0.02, 0.045], [front + 0.055, 0.045], [REAR[0] + 0.045, REAR[1] + 0.045], [-0.03, -0.012]];
  const half = (s: number): { body: BufferGeometry; yellow: BufferGeometry } => {
    const z = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    const rod = (u: number, y: number, r: number, a: number, b: number): BufferGeometry => new CylinderGeometry(r, r, b - a, 12).rotateX(Math.PI / 2).translate(-u, y, (s * (a + b)) / 2);
    const body = [
      extrude(face, ...z(0, WIDE)),
      extrude(frame, ...z(WIDE - 0.05, WIDE - 0.03), window),
      rod(0, 0, 0.017, WIDE - 0.06, CHAIN_Z + 0.03),
      rod(REAR[0], REAR[1], 0.015, WIDE - 0.06, REAR_Z + 0.02),
      ...cleats.map((c) => new BoxGeometry(STEP - GAP - 0.004, 0.008, 0.014).translate(-(EDGE[0] + front) / 2, EDGE[1] + 0.004, s * c)),
    ];
    const yellow = [
      new BoxGeometry(STEP - GAP - 0.002, 0.004, 0.022).translate(-(EDGE[0] + front) / 2, EDGE[1] + 0.002, s * (WIDE - 0.011)),
      new BoxGeometry(0.022, 0.005, WIDE).translate(-(front + 0.011), EDGE[1] + 0.0025, (s * WIDE) / 2),
    ];
    return { body: join(body), yellow: join(yellow) };
  };
  const plates = (s: number, wide: number): BufferGeometry => {
    const parts: BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const z = s * CHAIN_Z + side * wide;
      parts.push(new BoxGeometry(LINK, 0.03, 0.005).translate(-LINK / 2, 0, z));
      for (const x of [0, -LINK]) parts.push(new CylinderGeometry(0.022, 0.022, 0.005, 8).rotateX(Math.PI / 2).translate(x, 0, z));
    }
    parts.push(new CylinderGeometry(0.012, 0.012, 0.05, 6).rotateX(Math.PI / 2).translate(0, 0, s * CHAIN_Z));
    return join(parts);
  };
  const LINKS = COUNT * 3;
  const A_STEPS: P3 = [0, 2.6, 0];
  const sets = [1, -1].map((s) => {
    const back2: P3 = s > 0 ? A_STEPS : [0, 2.6, -0.9];
    const [stairs, loop, one, two] = [kit.piece('stufe', back2), kit.piece('kette', [0, 1.75, s > 0 ? 0 : -0.9]), kit.piece('kettenrolle', back2), kit.piece('stuetzrolle', back2)];
    const { body, yellow } = half(s);
    const roller = (z: number, wide: number): BufferGeometry => new CylinderGeometry(ROLLER, ROLLER, wide, 18).rotateX(Math.PI / 2).translate(0, 0, s * z);
    const set = {
      steps: [row(body, alu, COUNT, stairs), row(yellow, line, COUNT, stairs)],
      chainRollers: row(roller(CHAIN_Z, 0.026), first, COUNT, one),
      rearRollers: row(roller(REAR_Z, 0.03), second, COUNT, two),
      links: [row(plates(s, 0.021), steelDark, LINKS / 2, loop), row(plates(s, 0.0155), steel, LINKS / 2, loop)],
    };
    if (s > 0) {
      const profile = join([extrude(face, -0.0015, -0.001)]);
      set.steps.push(row(profile, cut, COUNT, stairs));
    } else for (const g of [stairs, loop, one, two]) kit.lid(g, [0, 0, -0.9]);
    return set;
  });
  const DOTS = 44;
  const dots = [band, bandNear].map((g, i) => row(new BoxGeometry(0.07, 0.006, 0.03).translate(0, 0.0215, i ? -0.53 : 0.53), mark, DOTS, g));
  for (const g of [glassNear, bandNear]) kit.lid(g, [0, 0, -0.9]);

  /** The chain from the motor: round two wheels of different size. */
  const [cx, cy, dx, dy] = [RUN, LOW + RISE, PINION.u, PINION.y];
  const far = Math.hypot(dx - cx, dy - cy);
  const lean = Math.atan2(dy - cy, dx - cx);
  const open = Math.acos((DRIVE.r - PINION.r) / far);
  const straight = Math.sqrt(far * far - (DRIVE.r - PINION.r) ** 2);
  const [bigArc, smallArc] = [(2 * Math.PI - 2 * open) * DRIVE.r, 2 * open * PINION.r];
  const BELT = 2 * straight + bigArc + smallArc;
  const BELTS = 2 * Math.round(BELT / 0.066 / 2);
  const beltAt = (way: number): P2 => {
    let s = ((way % BELT) + BELT) % BELT;
    const on = (u: number, y: number, r: number, a: number): P2 => [u + r * Math.cos(a), y + r * Math.sin(a)];
    // Starts where it leaves the big wheel on top and runs to the small one.
    const [a0, b0] = [on(cx, cy, DRIVE.r, lean + open), on(dx, dy, PINION.r, lean + open)];
    if (s < straight) return [mix(a0[0], b0[0], s / straight), mix(a0[1], b0[1], s / straight)];
    s -= straight;
    if (s < smallArc) return on(dx, dy, PINION.r, lean + open - s / PINION.r);
    s -= smallArc;
    const [a1, b1] = [on(dx, dy, PINION.r, lean - open), on(cx, cy, DRIVE.r, lean - open)];
    if (s < straight) return [mix(a1[0], b1[0], s / straight), mix(a1[1], b1[1], s / straight)];
    s -= straight;
    return on(cx, cy, DRIVE.r, lean - open - s / DRIVE.r);
  };
  const beltGroup = kit.piece('antriebskette', [-0.4, 1.2, 0]);
  const beltLink = (wide: number): BufferGeometry => join([-1, 1].map((side) => new BoxGeometry(BELT / BELTS + 0.014, 0.02, 0.005).translate(0, 0, DRIVE.z + side * wide)));
  const belt = [row(beltLink(0.018), steelDark, BELTS / 2, beltGroup), row(beltLink(0.0125), steel, BELTS / 2, beltGroup)];

  // --- state --------------------------------------------------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let now: Stairs = parked();
  let on = false;
  let goal = 0;
  let wrongGoal = 0;
  let riding: number | null = null;
  let laid = NaN;
  let colour = 0;
  /** Which suitcase belongs to which case of the calculation. */
  let bagOf: number[] = [];
  const m = new Matrix4();
  const set = (mesh: InstancedMesh, i: number, u: number, y: number, angle: number): void => {
    mesh.setMatrixAt(i, m.makeRotationZ(-angle).setPosition(X(u), y, 0));
  };

  const arrange = (): void => {
    const wrong = smooth(0, 1, now.wrong);
    const { way } = now;
    for (const [k, { steps, chainRollers, rearRollers, links }] of sets.entries()) {
      for (let i = 0; i < COUNT; i++) {
        const s = way + i * STEP;
        const p = chain(s);
        const a = tilt(s, wrong);
        for (const mesh of steps) set(mesh, i, p.u, p.y, a);
        set(chainRollers, i, p.u, p.y, -way / ROLLER);
        const [u, y] = rear(s, wrong);
        set(rearRollers, i, u, y, -way / ROLLER);
      }
      for (let i = 0; i < LINKS; i++) {
        const s = way + i * LINK;
        const [p, q] = [chain(s), chain(s + LINK)];
        set(links[i % 2], i >> 1, p.u, p.y, Math.atan2(q.y - p.y, q.u - p.u));
      }
      for (let i = 0; i < DOTS; i++) {
        const p = railAt(way + (i / DOTS) * RAILS);
        set(dots[k], i, p.u, p.y, p.angle);
      }
      for (const mesh of [...steps, chainRollers, rearRollers, ...links, dots[k]]) mesh.instanceMatrix.needsUpdate = true;
    }
    if (laid !== wrong) {
      laid = wrong;
      for (const { g, z } of bent) lay(g, track((s) => rear(s, wrong), 0.3, UP, N), z);
    }
    const a = way / WHEEL;
    wheels.forEach((pair, end) => pair.forEach((g) => kit.put(g, X(end ? RUN : 0), LOW + (end ? RISE : 0), 0, a - (end ? UP / WHEEL : 0))));
    // The motor chain runs on its own wheel on the same shaft.
    const pulled = (way / WHEEL) * DRIVE.r;
    kit.put(pinion, X(PINION.u), PINION.y, 0, pulled / PINION.r);
    for (let i = 0; i < BELTS; i++) {
      const s = pulled + (i / BELTS) * BELT;
      const [p, q] = [beltAt(s), beltAt(s + BELT / BELTS)];
      set(belt[i % 2], i >> 1, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0]));
    }
    for (const mesh of belt) mesh.instanceMatrix.needsUpdate = true;
    luggage.forEach((g, i) => {
      const c = now.cases[bagOf.indexOf(i)];
      g.visible = Boolean(c);
      if (!c) return;
      const p = stand(now, c);
      kit.put(g, X(p.u), p.y + 0.008, 0.19, -p.angle);
      g.scale.setScalar(Math.max(0.01, p.size));
    });
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    if (calm(now, goal, wrongGoal)) return false;
    const before = now.cases;
    now = advance(now, dt, goal, wrongGoal);
    // Cases keep their order along the stairs, so the one that is gone can be found by its place.
    if (now.cases.length < before.length) {
      const left = before.map((c, i) => ({ c, bag: bagOf[i] })).filter(({ c }) => now.cases.some((n) => Math.abs(n.s - c.s) < 0.1 && n.on === c.on));
      bagOf = left.map(({ bag }) => bag);
    }
    arrange();
    return true;
  };
  const load = (): void => {
    const free = bags.map((_, i) => (colour + i) % bags.length).find((i) => !bagOf.includes(i));
    if (free === undefined) return;
    const next = add(now, goal);
    if (next === now) return;
    const fresh = next.cases[next.cases.length - 1];
    const cases = [...next.cases].sort((a, b) => a.s - b.s);
    const at = cases.indexOf(fresh);
    bagOf = [...bagOf.slice(0, at), free, ...bagOf.slice(at)];
    colour = (free + 1) % bags.length;
    now = { ...next, cases };
  };

  /** The ride follows one step once round. It begins under the lower comb. */
  const START = FROM - 0.06;
  const wayOf = (t: number): number => START + t * LOOP;
  arrange();
  return {
    root,
    home: { direction: [-0.9, 2.7, -8], target: [-0.2, 1.8, 0], size: [8.75, 4.1], apartZoom: 0.55, apartShift: [0, 1.6, 0] },
    footprint: [4.2, 1.1],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      on = next;
      goal = next ? (goal === 0 ? 1 : goal) : 0;
      if (next && !now.cases.length) load();
    },
    input(control, value) {
      if (control === 'richtung') goal = Math.abs(value - 0.5) < 0.08 ? 0 : clamp((value - 0.5) * 2.2, -1, 1);
      if (control === 'koffer' && value > 0.5) load();
      arrange();
    },
    value: (control) => (control === 'richtung' ? 0.5 + goal / 2 : 0),
    step,
    setExperiment(next) {
      wrongGoal = next ? 1 : 0;
      if (next && !now.cases.some((c) => c.on === 'steps')) load();
    },
    pathAt(t, v: Vector3) {
      const way = wayOf(t);
      const s = way + EDGE[0] - STEP / 2;
      // Below the plates at both ends, above the tread everywhere else.
      const free = smooth(FROM - 0.02, FROM + 0.25, s) * (1 - smooth(TO - 0.25, TO + 0.02, s) + smooth(UP + 0.1, UP + 0.6, s)) * (1 - smooth(LOOP - 0.3, LOOP, s));
      const [u, y] = place(way, [EDGE[0] - STEP / 2, EDGE[1] + mix(-0.05, 0.05, free)]);
      return v.set(X(u), y, -0.02).multiplyScalar(SCALE).add(root.position);
    },
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        now = parked();
        bagOf = [];
        goal = on ? 1 : 0;
        arrange();
        return;
      }
      riding = t;
      wrongGoal = 0;
      now = { ...parked(), way: wayOf(t) };
      bagOf = [];
      arrange();
    },
  };
}
