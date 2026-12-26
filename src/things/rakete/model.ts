import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, SphereGeometry, type Group, type MeshPhysicalMaterial } from 'three';
import { Hose, Track, line, shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks, plume } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { DENSE, DOME, FIRST, INSIDE, LOAD, SECOND, burning, cubic, levelOf, parked, pressure, scale, step as fly, tall, wide, type Flight } from './motion';

const S = 0.126; // one metre in the hall
const BASE = 2.25; // height of the launch table
const R = 3.6;

// Heights above the table, metres.
const EXIT = 1.2;
const [full1, full2] = [cubic(FIRST.fuel), cubic(SECOND.fuel)];
const top = (t: { y: number; high: number }): number => t.y + t.high;
const kero1 = { y: 8, high: tall(full1.kerosene) };
const oxy1 = { y: top(kero1) + 0.38, high: tall(full1.oxygen) };
/** The second stage starts here; its engine hangs in the hollow ring below. */
const HIGH = top(oxy1) + 5.6;
const kero2 = { y: HIGH, high: tall(full2.kerosene) };
const oxy2 = { y: top(kero2) + 0.38, high: tall(full2.oxygen) };
const TANK = { kero1, oxy1, kero2, oxy2 };
const SPLIT = HIGH - 0.4;
const NOSE = top(oxy2) + 1;

/** Two stage rocket on its launch table, metres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(S);
  root.position.y = BASE * S;

  const white = palette.shell('#F1F1EC', 0.42, 0, { side: 2, clearcoat: 0.4 });
  const dark = palette.shell('#3E494E', 0.5, 0, { side: 2 });
  const yellowSkin = palette.shell('#F0B429', 0.42, 0, { side: 2 });
  const bell = palette.solid('#A9A39B', 0.32, 0.85, { side: 2 });
  const copper = palette.solid('#B87345', 0.35, 0.8, { side: 2 });
  const casing = palette.early(palette.shell('#8FA3A8', 0.35, 0.3, { side: 2 }));
  const pipeSkin = palette.early(palette.shell('#C9D1D2', 0.35, 0.2));
  const teal = palette.solid('#3F8F86', 0.45, 0, { clearcoat: 0.3 });
  const yellow = palette.solid('#F0B429', 0.4, 0, { clearcoat: 0.4 });
  const gold = palette.solid('#D9A441', 0.3, 0.75);
  const cells = palette.solid('#2C4A78', 0.25, 0.3, { clearcoat: 1 });
  const lead = palette.solid('#72777B', 0.55, 0.5);
  const concrete = palette.solid('#A7A8A2', 0.95);
  const pale = palette.solid('#E9ECEA', 0.5);
  const oxygen = palette.solid('#8CC9E8', 0.12, 0, { side: 2, clearcoat: 1, emissive: '#2E7BA6', emissiveIntensity: 0.25 });
  const kerosene = palette.solid('#E3AE45', 0.12, 0, { side: 2, clearcoat: 1, emissive: '#8A5A10', emissiveIntensity: 0.25 });
  const half = (profile: P2[], material: MeshPhysicalMaterial, far: Group, near: Group | null, segments = 48, face: MeshPhysicalMaterial | null = cut): void => kit.halves(profile, material, far, near, face, segments, 'y');

  // Everything that flies hangs on `ship`.
  const ship = kit.piece(null);
  const lower: Group[] = [];
  const first = (part: string | null, apart: P3): Group => {
    const group = kit.piece(part, apart, ship);
    lower.push(group);
    return group;
  };
  const upper = (part: string | null, apart: P3): Group => kit.piece(part, apart, ship);

  // --- tanks and skin --------------------------------------------------------------------
  const arc = (t: { y: number; high: number }, more: number): P2[] => {
    const points: P2[] = [];
    for (let i = 0; i <= 9; i++) {
      const a = (i / 9) * (Math.PI / 2);
      points.push([t.y + DOME - (DOME + more) * Math.cos(a), (INSIDE + more) * Math.sin(a)]);
    }
    for (let i = 9; i >= 0; i--) {
      const a = (i / 9) * (Math.PI / 2);
      points.push([top(t) - DOME + (DOME + more) * Math.cos(a), (INSIDE + more) * Math.sin(a)]);
    }
    return points;
  };
  const tank = (part: string, t: { y: number; high: number }, piece: typeof first, apart: P3, aside: P3): void => {
    const [far, near] = [piece(part, apart), piece(part, aside)];
    half([...arc(t, 0), ...arc(t, R - INSIDE).reverse()], white, far, near, 34);
    kit.lid(near, [0, 0, -5]);
  };
  const A = { kero1: [0, 9.5, 0] as P3, oxy1: [8.6, -9, 0] as P3, mid: [-8.6, -17, 0] as P3, top2: [-8.6, -6, 0] as P3, side2: [-17.2, -6, 0] as P3, nose: [-25.8, -28, 0] as P3 };
  tank('kerosin', TANK.kero1, first, A.kero1, [8.6, 10.5, 0]);
  tank('sauerstoff', TANK.oxy1, first, A.oxy1, [17.2, -9, 0]);
  tank('kerosin', TANK.kero2, upper, A.top2, A.side2);
  tank('sauerstoff', TANK.oxy2, upper, A.top2, A.side2);
  const ring = (part: string, from: number, to: number, material: MeshPhysicalMaterial, piece: typeof first, apart: P3, aside: P3, bands: [number, number][] = []): void => {
    const [far, near] = [piece(part, apart), piece(part, aside)];
    half([[from, R - 0.11], [to, R - 0.11], [to, R], [from, R]], material, far, near, 34);
    for (const [a, b] of bands) half([[a, R], [b, R], [b, R + 0.035], [a, R + 0.035]], yellowSkin, far, near, 34, null);
    kit.lid(near, [0, 0, -5]);
  };
  ring('huelle', 3.6, TANK.kero1.y + DOME, dark, first, [0, 5.5, 0], [8.6, 9, 0], [[8.35, 8.8]]);
  ring('huelle', top(TANK.kero1) - DOME, TANK.oxy1.y + DOME, white, first, [0, 12, 0], [8.6, 13, 0]);
  ring('trennstelle', top(TANK.oxy1) - DOME, SPLIT, dark, first, A.mid, [-17.2, -17, 0], [[SPLIT - 0.55, SPLIT - 0.12]]);
  ring('huelle', SPLIT, TANK.kero2.y + DOME, white, upper, A.top2, A.side2);
  ring('huelle', top(TANK.kero2) - DOME, TANK.oxy2.y + DOME, white, upper, A.top2, A.side2);
  ring('computer', top(TANK.oxy2) - DOME, NOSE, dark, upper, A.top2, A.side2);
  // Boxes with the brain, and springs that push the stages apart.
  const brain = upper('computer', A.top2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI;
    kit.box([0.7, 0.62, 0.34], i % 2 ? teal : pale, brain, [Math.cos(a) * 3.2, NOSE - 0.42, Math.sin(a) * 3.2], 0.05, [0, Math.PI / 2 - a, 0]);
  }
  const catches = first('trennstelle', A.mid);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI;
    const at: P3 = [Math.cos(a) * 3.3, SPLIT - 0.35, Math.sin(a) * 3.3];
    kit.bar('y', 0.13, 0.62, yellow, catches, at, 14);
    kit.bar('y', 0.07, 0.5, chrome, catches, [at[0], at[1] + 0.3, at[2]], 10);
  }

  const fills = [
    new Fill(TANK.kero1),
    new Fill(TANK.oxy1),
    new Fill(TANK.kero2),
    new Fill(TANK.oxy2),
  ];
  fills.forEach((fill, i) => {
    const group = (i < 2 ? first : upper)(i % 2 ? 'sauerstoff' : 'kerosin', [A.kero1, A.oxy1, A.top2, A.top2][i]);
    const mesh = kit.add(fill.geometry, i % 2 ? oxygen : kerosene, group);
    mesh.userData.moves = true;
  });

  // --- engines ---------------------------------------------------------------------------------
  const BELL: P2[] = [[1.2, FIRST.exit], [1.9, 1.64], [2.6, 1.43], [3.3, 1.13], [3.9, 0.79], [4.3, 0.56], [4.6, FIRST.throat]];
  const ROOM: P2[] = [[4.6, FIRST.throat], [4.85, 0.5], [5.2, 0.6], [6.2, 0.6]];
  const engine = (y0: number, k: number, piece: typeof first, apart: P3, aside: P3): ReturnType<typeof plume> => {
    const at = ([y, r]: P2): P2 => [y0 + (y - EXIT) * k, r * k];
    const wall = (inner: P2[], thick: number): P2[] => [...inner.map(at), ...[...inner].reverse().map(([y, r]) => at([y, r + thick]))];
    const [bellFar, bellNear] = [piece('duese', apart), piece('duese', aside)];
    half(wall(BELL, 0.1), bell, bellFar, bellNear, 32);
    for (const [y, r] of [[1.28, 1.8], [2.2, 1.58], [3, 1.3], [3.7, 0.95]] as P2[]) half([[y, r + 0.05], [y + 0.12, r + 0.02], [y + 0.12, r + 0.14], [y, r + 0.16]].map((p) => at(p as P2)), steelDark, bellFar, bellNear, 32, null);
    kit.lid(bellNear, [0, 0, -4]);
    const [roomFar, roomNear] = [piece('brennkammer', apart), piece('brennkammer', aside)];
    half(wall(ROOM, 0.13), copper, roomFar, roomNear, 24);
    kit.lid(roomNear, [0, 0, -4]);
    const [headFar, headNear] = [piece('einspritz', apart), piece('einspritz', aside)];
    half([[6.22, 0], [6.22, 0.62], [6.34, 0.62], [6.34, 0]].map((p) => at(p as P2)), steel, headFar, headNear, 24);
    half([[6.34, 0.6], [6.75, 0.55], [6.95, 0.3], [6.98, 0], [7.08, 0], [7.05, 0.34], [6.82, 0.65], [6.34, 0.74]].map((p) => at(p as P2)), casing, headFar, headNear, 24);
    for (let ringNo = 0; ringNo < 4; ringNo++)
      for (let i = 0; i <= ringNo * 5 + 2; i++) {
        const a = (i / (ringNo * 5 + 2)) * Math.PI;
        const r = 0.08 + ringNo * 0.145;
        const [y, q] = at([6.215, r]);
        kit.bar('y', 0.028 * k, 0.02, black, headFar, [Math.cos(a) * q, y, Math.sin(a) * q], 8);
      }
    kit.lid(headNear, [0, 0, -4]);
    // Struts carry the push into the rocket.
    const struts = piece(null, apart);
    for (const x of [-1, -0.4, 0.4, 1]) {
      const [low, r] = at([6.8, 0.6]);
      kit.rod([x * r, low, 0.1 + (1 - Math.abs(x)) * r], [x * 2.5 * k, low + 1.5 * k, 0.2 + (1 - Math.abs(x)) * 2.4 * k], 0.07 * k, steelDark, struts, 10);
    }
    const fire = plume([...ROOM].reverse().map(at).concat([...BELL].reverse().slice(1).map(at)));
    const flame = piece('flamme', apart);
    flame.add(fire.mesh);
    return fire;
  };
  const E1: P3 = [0, 0, 0];
  const fire1 = engine(EXIT, 1, first, E1, [17.2, 13, 0]);
  const fire2 = engine(HIGH - 4.4, 0.73, upper, [-8.6, -10.5, 0], [-17.2, -10.5, 0]);

  // Pump of the first stage: turbine below, two pump wheels above, all on one shaft.
  const P: P3 = [-2, 5.4, 0.1];
  const pump = first('pumpe', E1);
  kit.turned('y', [[0, 0], [0, 0.42], [0.45, 0.46], [0.5, 0.3], [0.62, 0.3], [0.66, 0.48], [1.1, 0.48], [1.14, 0.3], [1.3, 0.3], [1.34, 0.5], [1.82, 0.5], [1.9, 0.25], [1.95, 0]], casing, pump, P, 36);
  kit.rod([P[0], P[1] + 0.1, P[2]], [-2.15, 3.2, 0.1], 0.17, steelDark, pump, 16);
  kit.rod([-2.15, 3.2, 0.1], [-2.02, 1.5, 0.1], 0.17, steelDark, pump, 16);
  const wheel = first('pumpe', E1);
  kit.bar('y', 0.06, 1.7, chrome, wheel, [0, 0.95, 0], 14);
  for (const [y, material, n] of [[0.24, copper, 14], [0.88, yellow, 7], [1.58, teal, 7]] as const) {
    kit.bar('y', 0.16, 0.22, material, wheel, [0, y, 0], 18);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      kit.box([0.24, 0.2, 0.035], material, wheel, [Math.cos(a) * 0.25, y, Math.sin(a) * 0.25], 0.008, [0.5, -a, 0]);
    }
  }
  const OXY: [string, string] = ['#C6E6F6', '#6FB6DF'];
  const KERO: [string, string] = ['#F6D584', '#DB9A2A'];
  const pipe = (part: string, r: number, colours: [string, string], points: P3[], apart: P3, piece = first): Hose => {
    const hose = new Hose(kit, part, r, pipeSkin, colours, piece(null, apart), 28, 0.16);
    hose.lay(points);
    hose.press.value = 0.7;
    return hose;
  };
  const oxyDown = pipe('leitung', 0.3, OXY, [[0, TANK.oxy1.y + 0.1, 0], [0, 10.5, 0], [0, 8.4, 0], [-0.25, 7.8, 0], [-1.2, 7.7, 0.05], [-1.9, 7.72, 0.1], [-2, 7.2, 0.1]], E1);
  const keroIn = pipe('leitung', 0.22, KERO, [[-2.45, 8.35, 0], [-2.68, 7.9, 0], [-2.7, 6.9, 0.05], [-2.62, 6.35, 0.1], [-2.35, 6.28, 0.1]], E1);
  const oxyOut = pipe('leitung', 0.17, OXY, [[-1.6, 7, 0.1], [-1.1, 7.05, 0.05], [-0.4, 6.72, 0]], E1);
  const keroOut = pipe('leitung', 0.15, KERO, [[-1.6, 6.28, 0.1], [-1.1, 6.36, 0.05], [-0.5, 6.5, 0]], E1);
  const oxy2 = pipe('leitung', 0.17, OXY, [[0, TANK.oxy2.y + 0.1, 0], [0, HIGH + 0.6, 0], [0, HIGH - 0.15, 0]], A.top2, upper);
  const kero2 = pipe('leitung', 0.14, KERO, [[-1.2, HIGH + 0.1, 0], [-1.2, HIGH - 0.35, 0], [-0.35, HIGH - 0.5, 0]], A.top2, upper);
  const pipes: [Hose, 0 | 1][] = [[oxyDown, 0], [keroIn, 0], [oxyOut, 0], [keroOut, 0], [oxy2, 1], [kero2, 1]];
  const valves = first('ventil', E1);
  for (const y of [7.05, 6.36]) {
    kit.box([0.3, 0.4, 0.42], teal, valves, [-1.1, y, 0.05], 0.05);
    kit.bar('z', 0.11, 0.3, black, valves, [-1.1, y, -0.24], 16);
  }

  // --- nose and what it carries --------------------------------------------------------------------
  const shellOf = (extra: number): P2[] => {
    const points: P2[] = [[0, R + extra], [4.2, R + extra]];
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      points.push([4.2 + 4.9 * t + (i === 14 ? extra : 0), i === 14 ? 0 : (R + extra) * Math.pow(1 - t ** 1.9, 0.72)]);
    }
    return points;
  };
  const [noseFar, noseNear] = [upper('spitze', A.nose), upper('spitze', [-25.8, -16, 0])];
  half([...shellOf(-0.1), ...shellOf(0).reverse()], white, noseFar, noseNear, 34);
  half([[4.1, R], [4.5, R], [4.5, R + 0.03], [4.1, R + 0.035]], yellowSkin, noseFar, noseNear, 34, null);
  kit.lid(noseNear, [0, 0, -5]);

  const C: P3 = A.nose;
  const holder = upper('satellit', A.nose);
  kit.turned('y', [[0, 1.9], [0.7, 1], [0.78, 1], [0.78, 0.9]], dark, holder, [0, NOSE, 0], 36);
  const satellite = upper('satellit', C);
  kit.box([1.9, 2.2, 1.7], gold, satellite, [0, 1.15, 0], 0.08);
  for (const y of [0.45, 1.15, 1.85]) kit.box([1.94, 0.04, 1.74], steelDark, satellite, [0, y, 0], 0);
  kit.turned('y', [[2.75, 0.75], [2.55, 0.5], [2.42, 0.12], [2.36, 0.16], [2.5, 0.54], [2.72, 0.78], [2.75, 0.75]], pale, satellite, [0, 0, 0], 32);
  kit.rod([0, 2.4, 0], [0, 3.1, 0], 0.035, steel, satellite, 8);
  kit.ball(0.09, yellow, satellite, [0, 3.1, 0]);
  kit.bar('z', 0.24, 0.2, black, satellite, [0.4, 1.45, -0.9], 22);
  const wings = [-1, 1].map((side) => {
    const wing = kit.piece('satellit', [0, 0, 0], satellite);
    kit.rod([0, 0, 0], [side * 0.35, 0, 0], 0.05, steel, wing, 8);
    for (let i = 0; i < 3; i++) {
      kit.box([1.02, 0.05, 1.3], cells, wing, [side * (0.88 + i * 1.06), 0, 0], 0);
      for (const z of [-0.33, 0, 0.33]) kit.box([1, 0.056, 0.02], steel, wing, [side * (0.88 + i * 1.06), 0, z], 0);
    }
    return wing;
  });
  const block = upper('blei', C);
  const edge = Math.cbrt(LOAD.lead / DENSE.lead);
  kit.box([edge, edge, edge], lead, block, [0, edge / 2, 0], 0.12);
  kit.turned('z', [[-0.14, 0.24], [0, 0.34], [0.14, 0.24], [0, 0.15], [-0.14, 0.24]], steel, block, [0, edge + 0.22, 0], 24);

  // --- height gauge: a scale that comes along ---------------------------------------------------------------
  const GAUGE = { x: -7.9, low: 2, high: 29 };
  const board = upper('hoehe', [-26, 0, 0]);
  const onScale = (h: number): number => mix(GAUGE.low, GAUGE.high, scale(h));
  kit.box([0.34, GAUGE.high - GAUGE.low + 1, 0.2], steel, board, [GAUGE.x, (GAUGE.low + GAUGE.high) / 2, 0], 0.08);
  for (let i = 0; i <= 5; i++) kit.box([0.9, 0.12, 0.24], steelDark, board, [GAUGE.x, mix(GAUGE.low, GAUGE.high, i / 5), 0], 0.02);
  const sign = (h: number, draw: (x: number, y: number) => void): void => draw(GAUGE.x - 2.1, onScale(h));
  // House, cloud, aeroplane, planet, space station.
  sign(18, (x, y) => {
    kit.box([1.3, 1.1, 0.3], pale, board, [x, y - 0.3, 0], 0.04);
    kit.plate(shape([[x - 0.95, y + 0.2], [x + 0.95, y + 0.2], [x, y + 1.05]]), 0.36, yellow, board, 0, 0.02);
  });
  sign(2500, (x, y) => {
    for (const [dx, dy, r] of [[-0.65, 0, 0.45], [0, 0.22, 0.62], [0.65, 0, 0.42], [0.2, -0.1, 0.45]] as P3[]) kit.ball(r, pale, board, [x + dx, y + dy, 0], [1, 0.85, 0.35]);
  });
  sign(11_000, (x, y) => {
    kit.bar('x', 0.17, 2, teal, board, [x, y, 0], 16);
    kit.ball(0.17, teal, board, [x + 1, y, 0], [1.6, 1, 1]);
    kit.plate(shape([[x + 0.3, y], [x - 0.15, y], [x - 0.6, y - 0.95], [x - 0.35, y - 0.95]]), 0.12, teal, board, 0, 0.01);
    kit.plate(shape([[x + 0.3, y], [x - 0.15, y], [x - 0.6, y + 0.95], [x - 0.35, y + 0.95]]), 0.12, teal, board, 0, 0.01);
    kit.plate(shape([[x - 0.75, y], [x - 1, y], [x - 1.15, y + 0.4], [x - 1, y + 0.4]]), 0.12, teal, board, 0, 0.01);
  });
  sign(100_000, (x, y) => {
    kit.ball(0.55, gold, board, [x, y, 0], [1, 1, 0.5]);
    kit.add(new SphereGeometry(1.05, 32, 4, 0, Math.PI * 2, Math.PI / 2 - 0.05, 0.1), pale, board, [x, y, 0], [1.2, 0, 0.35]);
  });
  sign(420_000, (x, y) => {
    kit.bar('x', 0.1, 1.9, pale, board, [x, y, 0], 10);
    for (const side of [-1, 1]) for (const v of [-1, 1]) kit.box([0.36, 0.72, 0.06], cells, board, [x + side * 0.75, y + v * 0.48, 0], 0);
    kit.bar('y', 0.2, 0.8, steel, board, [x, y, 0], 16);
  });
  const needle = upper('hoehe', [-26, 0, 0]);
  kit.plate(shape([[0.45, 0], [1.35, 0.55], [1.35, -0.55]]), 0.3, yellow, needle, 0, 0.04);

  // --- ground --------------------------------------------------------------------------------------------------------
  const table = kit.piece('rampe', [0, -0.4, 0]);
  const slab = shape([[-6.5, -4.6], [10, -4.6], [10, 4.6], [-6.5, 4.6]], [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]);
  kit.plate(slab, 0.65, concrete, table, 0, 0.03).rotation.x = Math.PI / 2;
  table.children[0].position.y = -0.33;
  for (const x of [-5.8, 3.4, 9.3]) for (const z of [-3.6, 3.6]) kit.box([1.1, 1.65, 1.6], concrete, table, [x, -1.42, z], 0.04);
  kit.box([16.4, 0.12, 9], palette.solid('#59646A', 0.8), table, [1.75, -2.19, 0], 0.03);
  const wedge = kit.plate(shape([[-3.2, -2.15], [3.2, -2.15], [0.9, -1.55], [0, -0.85], [-0.9, -1.55]]), 5, steelDark, table, 0, 0.03);
  wedge.position.z = 0;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as P2[]) {
    kit.rod([x * 3, 0, z * 3], [x * 2.5, 3.55, z * 2.5], 0.17, yellow, table, 14);
    kit.box([0.7, 0.25, 0.7], steelDark, table, [x * 3, 0.1, z * 3], 0.04);
  }
  const tower = kit.piece('turm', [17, 0, 0]);
  const TX = [7.4, 9.4];
  for (const x of TX) for (const z of [-1, 1]) kit.box([0.26, 33, 0.26], steelDark, tower, [x, 16.5, z], 0);
  for (let i = 0; i <= 8; i++) {
    const y = 0.8 + i * 4;
    for (const z of [-1, 1]) {
      kit.box([2.2, 0.18, 0.18], steelDark, tower, [8.4, y, z], 0);
      if (i < 8) kit.rod([TX[i % 2], y, z], [TX[(i + 1) % 2], y + 4, z], 0.07, steelDark, tower, 8);
    }
    for (const x of TX) kit.box([0.18, 0.18, 2], steelDark, tower, [x, y, 0], 0);
    kit.box([2.1, 0.06, 1.9], steel, tower, [8.4, y + 0.1, 0], 0);
  }
  kit.rod([8.4, 33, 0], [8.4, 38, 0], 0.09, steel, tower, 8);
  const arms = [16.5, 28.6].map((y) => {
    const arm = kit.piece('turm', [17, 0, 0]);
    kit.put(arm, 7.4, y, 1);
    kit.box([3.7, 0.16, 0.16], yellow, arm, [-1.85, 0.5, 0], 0);
    kit.box([3.7, 0.16, 0.16], yellow, arm, [-1.85, -0.3, 0], 0);
    for (let i = 0; i < 4; i++) kit.rod([-0.1 - i * 0.9, -0.3, 0], [-1 - i * 0.9, 0.5, 0], 0.05, yellow, arm, 6);
    kit.rod([0, -0.55, 0], [-3.7, -0.5, 0], 0.13, black, arm, 12);
    return { arm, y };
  });

  kit.bake();

  // --- smoke, clouds, stars, earth -------------------------------------------------------------------------------------------
  const smoke = new Specks(90, '#FFFFFF', '#B9C2C4', 1);
  root.add(smoke.points);
  const clouds = new Specks(84, '#FFFFFF', '#C6D3D9', 1);
  const stars = new Specks(260, '#FFFFFF', '#FFFFFF', 0.4);
  ship.add(clouds.points, stars.points);
  const chance = (n: number): number => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const earth = globe();
  ship.add(earth.mesh);
  const puffs: { age: number; side: number; n: number }[] = [];

  // --- state -----------------------------------------------------------------------------------------------------------------------
  let flight: Flight = parked();
  let slide = 0;
  let wish = false;
  let riding = false;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let time = 0;
  let turn = 0;
  let drift = 0;
  let emitted = 0;
  let due = 0;
  let swing = 0;
  /** What is seen: height above the table and darkness. After a new start they glide back. */
  let rise = 0;
  let night = 0;

  /** Up to here the rocket really leaves its table; later the ground is out of sight anyway. */
  const lift = (h: number): number => (h < 50 ? h : 50 + 25 * (1 - Math.exp(-(h - 50) / 40)));
  const darkAt = (h: number): number => smooth(9000, 60_000, h);

  const arrange = (): void => {
    const { h, throttle, stage, gap } = flight;
    kit.put(ship, 0, rise);
    // The empty stage stays behind and tips over slowly.
    const tip = Math.min(0.35, gap * 0.005);
    const pivot = 15;
    for (const group of lower) {
      kit.put(group, Math.sin(tip) * pivot, -gap + pivot - Math.cos(tip) * pivot, 0, tip);
      group.visible = gap < 110;
    }
    const onAir = burning(flight);
    const power = onAir ? smooth(0, 0.12, throttle) : 0;
    const wideOpen = 1.6 * (1 - pressure(h));
    const free = 3 + throttle * 23;
    fire1.set(stage === 1 ? power : 0, rise < 40 ? Math.min(free, rise + 2.2) : free * (1 + wideOpen * 0.3), wideOpen, time);
    fire2.set(stage === 2 ? power : 0, 3 + throttle * 11, 1.5, time);
    [flight.fuel[0], flight.fuel[1]].forEach((fuel, i) => {
      const v = cubic(fuel);
      fills[i * 2].fill(levelOf(v.kerosene, fills[i * 2].high));
      fills[i * 2 + 1].fill(levelOf(v.oxygen, fills[i * 2 + 1].high));
    });
    // Tip the pump around its own shaft, wherever its stage is.
    const c = [P[0], P[1] - pivot];
    kit.put(wheel, Math.sin(tip) * pivot + Math.cos(tip) * P[0] - Math.sin(tip) * P[1], -gap + pivot - Math.cos(tip) * pivot + Math.sin(tip) * c[0] + Math.cos(tip) * P[1], P[2], tip);
    wheel.rotation.y = turn;
    // The nose opens like a shell and falls away.
    const t = flight.open;
    for (const [group, side] of [[noseFar, 1], [noseNear, -1]] as const) {
      const falling = Math.max(0, t - 0.9);
      kit.put(group, 0, NOSE - 5 * falling ** 2, side * Math.max(0, t) * 1.4);
      group.rotation.x = side * clamp(t * 0.55, 0, 1.3);
    }
    const out = smooth(0, 1.5, flight.free);
    kit.put(satellite, 0, NOSE + 0.8 + out * 4.2);
    kit.put(block, 0, NOSE + 0.8);
    wings.forEach((wing, i) => {
      const side = i ? 1 : -1;
      kit.put(wing, side * 0.98, 1.2, 0, side * mix(Math.PI / 2, 0, smooth(1.2, 3.4, flight.free)));
      // Then they turn towards the sun.
      wing.rotation.x = -1.15 * smooth(2.8, 3.9, flight.free);
    });
    satellite.visible = !flight.heavy;
    block.visible = flight.heavy;
    kit.put(needle, GAUGE.x, onScale(h));
    for (const { arm, y } of arms) {
      kit.put(arm, 7.4, y, 1);
      arm.rotation.y = swing * 1.5;
    }
    for (const group of [table, tower, ...arms.map(({ arm }) => arm)]) group.visible = h < 1500 || rise < 74;

    for (let i = 0; i < smoke.count; i++) {
      const p = puffs[i];
      if (!p) {
        smoke.put(i, 0, 0, 0, 0, 0);
        continue;
      }
      const a = p.age / 3.2;
      const far = 3 + (9 + 7 * chance(p.n)) * (1 - Math.exp(-p.age * 1.1));
      smoke.put(i, p.side * far, -1.2 + p.age * (0.4 + 1.1 * chance(p.n + 0.3)), (chance(p.n + 0.6) - 0.5) * 7, 2.4 + 6.5 * a, 0.5 * Math.min(1, p.age * 5) * (1 - a) ** 1.3);
    }
    smoke.done();
    const cloudy = riding ? 0 : smooth(900, 1800, h) * (1 - smooth(6500, 10_000, h));
    for (let i = 0; i < clouds.count; i++) {
      const group = Math.floor(i / 7);
      const run = 150;
      const y = 95 - ((chance(group) * run + drift) % run);
      const x = (chance(group + 0.2) - 0.5) * 70 + (chance(i + 0.4) - 0.5) * 13;
      const z = 12 + chance(group + 0.7) * 45;
      clouds.put(i, x, y + (chance(i + 0.8) - 0.5) * 3.5, z, 8 + 7 * chance(i + 0.1), cloudy * 0.6);
    }
    clouds.done();
    for (let i = 0; i < stars.count; i++) {
      const [a, up] = [chance(i + 0.15) * Math.PI * 2, chance(i + 0.35) * 1.7 - 0.7];
      const r = Math.sqrt(Math.max(0, 1 - up * up)) * 300;
      stars.put(i, Math.cos(a) * r, 22 + up * 300, Math.sin(a) * r, 0.7 + 1.1 * chance(i + 0.55) ** 3, night * (0.35 + 0.65 * chance(i + 0.75)));
    }
    stars.done();
    earth.set(night, time);
    kit.setPhases(phases);
    // The shells of the open nose are gone after a while, the lid counts for the near one too.
    if (t > 4) noseFar.visible = noseNear.visible = false;
    else noseFar.visible = true;
    for (const group of lower) if (gap >= 110) group.visible = false;
  };

  const step = (dt: number): boolean => {
    const before = flight;
    flight = fly(flight, dt, slide, wish);
    wish = false;
    const on = burning(flight);
    const up = lift(flight.h);
    const [was, wasNight, wasSwing] = [rise, night, swing];
    rise = Math.max(up, rise - 60 * dt);
    if (rise > up && rise - up < 0.01) rise = up;
    const sky = darkAt(flight.h);
    night = sky > night ? sky : Math.max(sky, night - 0.9 * dt);
    const open = flight.throttle > 0.05 || flight.h > 0 || rise > 0.5 ? 1 : 0;
    swing += clamp(open - swing, -dt, dt * 1.6);
    if (on) {
      time += dt;
      turn += flight.throttle * dt * 14;
      for (const [hose, k] of pipes) if (k === flight.stage - 1) hose.shift.value += flight.throttle * dt * 0.42;
    }
    drift += Math.sign(flight.v) * Math.min(55, Math.abs(flight.v) * 0.4) * dt;
    if (drift < 0) drift += 15000;
    const smoky = puffs.length > 0;
    for (const p of puffs) p.age += dt;
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].age > 3.2) puffs.splice(i, 1);
    if (on && rise < 45 && flight.stage === 1) {
      due += dt * 26 * flight.throttle * (1 - rise / 50);
      while (due > 1) {
        due -= 1;
        emitted++;
        if (puffs.length < smoke.count) puffs.push({ age: 0, side: emitted % 2 ? 1 : -1, n: emitted % 997 });
      }
    }
    const same = (['h', 'throttle', 'stage', 'gap', 'open', 'free', 'heavy'] as const).every((key) => flight[key] === before[key]) && flight.fuel.every((f, i) => f === before.fuel[i]);
    const moves = !same || on || smoky || rise !== was || night !== wasNight || swing !== wasSwing;
    if (moves) arrange();
    return moves;
  };

  arrange();

  // --- ride: one drop of kerosene ------------------------------------------------------------------------------------------------------
  const Z = -0.12;
  const LEAVE = 0.8;
  const track = new Track()
    .run(0.14, line([-1.7, 11, Z], [-2.45, 8.35, Z]))
    .run(0.24, (t, v) => keroIn.point(t, v))
    .run(0.34, (t, v) => {
      const a = Math.PI + t * Math.PI * 4;
      return v.set(P[0] + Math.cos(a) * 0.36, mix(6.28, 6.3, t), P[2] + Math.sin(a) * 0.36);
    })
    .run(0.42, (t, v) => keroOut.point(t, v))
    .run(0.5, line([-0.5, 6.5, 0], [-0.26, 6.2, Z]))
    .run(0.66, (t, v) => v.set(mix(-0.26, 0, smooth(0, 1, t)), mix(6.2, 4.6, t), Z))
    .run(LEAVE, (t, v) => v.set(0.5 * t * t, mix(4.6, EXIT, t), Z))
    .run(0.86, line([0.5, EXIT, Z], [1.1, -1.2, Z]))
    .run(1, (t, v) => v.set(1.1 + 7 * t, -1.2 + 1.4 * t * t, Z));

  return {
    root,
    home: { direction: [2.2, 0.9, -8], target: [0, 2.42, 0], size: [3.5, 5.75], apartZoom: 0.24, apartShift: [-0.7, -0.6, 0] },
    footprint: [2.6, 1.6],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      if (on) return;
      slide = 0;
      flight = parked(flight.heavy);
    },
    input(control, value) {
      if (control === 'schub') slide = clamp(value);
      if (control === 'stufe' && value > 0.5) wish = true;
    },
    value: (control) => (control === 'schub' ? slide : 0),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      flight = parked(on);
      slide = on ? 1 : 0;
      arrange();
    },
    // Once the first stage is gone, the camera looks a little higher.
    around: () => ({ rise: riding ? 0 : (rise - 2.5 * (1 - Math.exp(-rise / 5)) + (rise > 60 ? 6 * smooth(15, 110, flight.gap) : 0)) * S, dark: riding ? 0 : night }),
    pathAt: (s, v) => track.at(s, v).multiplyScalar(S).add(root.position),
    ride(s) {
      riding = s !== null;
      puffs.length = 0;
      flight = parked();
      slide = 0;
      rise = night = swing = 0;
      if (s !== null) {
        const lit = smooth(0.44, 0.5, s);
        const t = clamp((s - LEAVE - 0.03) / (1 - LEAVE - 0.03));
        flight = { ...flight, throttle: lit, h: 15 * t * t };
        rise = flight.h;
        swing = smooth(0.4, 0.6, s);
        time = s * 20;
        turn = s * 160;
        for (const [hose, k] of pipes) if (!k) hose.shift.value = s * 6;
        if (lit > 0.5) for (let i = 0; i < 70; i++) puffs.push({ age: (chance(i) * 3.2 + s * 20) % 3.2, side: i % 2 ? 1 : -1, n: i });
      }
      arrange();
    },
  };
}

/** Liquid in a tank, cut in the middle: the round back, the flat front and the surface. */
class Fill {
  readonly geometry = new BufferGeometry();
  readonly high: number;
  private readonly rows = 16;
  private readonly around = 20;
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  private last = -1;

  constructor(
    private readonly tank: { y: number; high: number },
  ) {
    this.high = tank.high;
    const { rows, around } = this;
    const wideRow = around + 1;
    // Back, front, surface.
    const count = rows * wideRow + rows * 2 + wideRow + 1;
    this.position = new BufferAttribute(new Float32Array(count * 3), 3);
    this.normal = new BufferAttribute(new Float32Array(count * 3), 3);
    const index: number[] = [];
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < around; j++) {
        const a = i * wideRow + j;
        index.push(a, a + wideRow, a + 1, a + 1, a + wideRow, a + wideRow + 1);
      }
    const f = rows * wideRow;
    for (let i = 0; i < rows - 1; i++) index.push(f + i * 2, f + i * 2 + 2, f + i * 2 + 1, f + i * 2 + 1, f + i * 2 + 2, f + i * 2 + 3);
    const s = f + rows * 2;
    for (let j = 0; j < around; j++) index.push(s + around + 1, s + j + 1, s + j);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', this.normal);
    this.geometry.setIndex(index);
  }

  fill(level: number): void {
    if (Math.abs(level - this.last) < 1e-5) return;
    this.last = level;
    const { rows, around, tank } = this;
    const wideRow = around + 1;
    const f = rows * wideRow;
    const s = f + rows * 2;
    for (let i = 0; i < rows; i++) {
      // Rows close together at the bottom, where the dome is.
      const y = level * (i / (rows - 1)) ** 1.6;
      const r = wide(y, tank.high) * 0.992;
      for (let j = 0; j <= around; j++) {
        const a = (j / around) * Math.PI;
        this.position.setXYZ(i * wideRow + j, Math.cos(a) * r, tank.y + y, Math.sin(a) * r);
        this.normal.setXYZ(i * wideRow + j, Math.cos(a), 0, Math.sin(a));
        if (i === rows - 1) {
          this.position.setXYZ(s + j, Math.cos(a) * r, tank.y + y, Math.sin(a) * r);
          this.normal.setXYZ(s + j, 0, 1, 0);
        }
      }
      for (const side of [0, 1]) {
        this.position.setXYZ(f + i * 2 + side, (side ? 1 : -1) * r, tank.y + y, 0.005);
        this.normal.setXYZ(f + i * 2 + side, 0, 0, -1);
      }
    }
    this.position.setXYZ(s + around + 1, 0, tank.y + level, 0);
    this.normal.setXYZ(s + around + 1, 0, 1, 0);
    this.position.needsUpdate = this.normal.needsUpdate = true;
    this.geometry.computeBoundingSphere();
    this.geometry.boundingBox = null;
  }
}

/** The earth far below, seen once the sky is dark. */
function globe(): { mesh: Mesh; set(power: number, time: number): void } {
  const uniforms = { uPower: { value: 0 }, uSea: { value: new Color('#2F6F9E') }, uLand: { value: new Color('#7E9A6A') } };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 vAt; varying vec3 vNormalSeen; varying vec3 vEye;
    void main() {
      vAt = normalize(position);
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vNormalSeen = normalMatrix * normal;
      vEye = -seen.xyz;
      gl_Position = projectionMatrix * seen;
    }`,
    fragmentShader: `uniform float uPower; uniform vec3 uSea; uniform vec3 uLand; varying vec3 vAt; varying vec3 vNormalSeen; varying vec3 vEye;
    float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise(vec3 p) {
      vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float layers(vec3 p) { return 0.5 * noise(p) + 0.25 * noise(p * 2.1) + 0.13 * noise(p * 4.3) + 0.07 * noise(p * 8.9); }
    void main() {
      float edge = dot(normalize(vNormalSeen), normalize(vEye));
      float land = smoothstep(0.50, 0.53, layers(vAt * 5.0 + 3.0));
      vec3 colour = mix(uSea, uLand, land);
      float cloud = smoothstep(0.46, 0.68, layers(vAt * vec3(9.0, 9.0, 14.0) + layers(vAt * 7.0) * 2.0));
      colour = mix(colour, vec3(0.95, 0.97, 0.98), cloud * 0.85);
      colour = mix(vec3(0.55, 0.82, 0.97), colour, smoothstep(0.0, 0.32, edge));
      gl_FragColor = vec4(colour, uPower * smoothstep(0.0, 0.05, edge));
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new Mesh(new SphereGeometry(230, 72, 48), material);
  mesh.position.set(0, -262, 60);
  mesh.raycast = () => {};
  mesh.renderOrder = -5;
  mesh.visible = false;
  return {
    mesh,
    set(power) {
      uniforms.uPower.value = power;
      mesh.visible = power > 0.01;
    },
  };
}
