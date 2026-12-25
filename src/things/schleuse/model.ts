import { BufferAttribute, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Group, IcosahedronGeometry, Mesh, Vector3, type MeshPhysicalMaterial } from 'three';
import { inset, shape, Track, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BOAT, CREST, EDGE, END, GATES, HALF, HIGH, LEAF, LOW, MITRE, MOUTHS, PLACES, POINT, PORTS, RAPID, SLUICES, START, STEP, TUNNEL, calm, fallAt, flowAt, fresh, moved, placeAt, press, slideAt, step as advance, under, wayIn, wayOut, wish, type Lock, type Wish } from './motion';

const SCALE = 0.29; // one metre in the hall
/** The way up goes to the right of the screen. */
const MID = 5.5;
const X = (u: number): number => MID - u;
const [BOTTOM, WALL, LAND_LOW] = [-1.5, 5, 2.4];
const [WALL_Z, BACK] = [HALF + 0.8, HALF + 4.6];
const TOP = 4.75;

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -BOTTOM * SCALE;
  const stone = palette.shell('#BDB6A6', 0.85);
  const cope = palette.shell('#D8D2C4', 0.8);
  const wet = palette.shell('#8E9A86', 0.6);
  const earth = palette.shell('#8F7657', 0.95);
  const grass = palette.shell('#7E9F5B', 0.95);
  const wood = palette.solid('#7B5533', 0.7);
  const beamWood = palette.solid('#EDE7D8', 0.6);
  const plateSteel = palette.solid('#E58A2C', 0.45, 0.1, { clearcoat: 0.4 });
  const hull = palette.solid('#2B7A86', 0.35, 0, { side: 2, clearcoat: 0.7 });
  const cream = palette.solid('#F0E8D6', 0.5, 0, { clearcoat: 0.4 });
  const deck = palette.solid('#C0935C', 0.65);
  const roof = palette.solid('#D9822E', 0.5, 0, { clearcoat: 0.4 });
  const pane = palette.solid('#27404A', 0.1, 0.2, { clearcoat: 1 });
  const slate = palette.shell('#6B4B3A', 0.8);
  const plaster = palette.shell('#EADFC8', 0.8);
  const leaf = palette.shell('#5E8A4A', 0.95);

  const flat = (points: P2[]): Corner[] => points.map(([u, y]): Corner => [X(u), y]);
  const slab = (points: P2[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Group): void => {
    kit.add(new ExtrudeGeometry(shape(flat(points)), { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), material, parent);
  };
  const block = (u0: number, u1: number, y0: number, y1: number): P2[] => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];

  // --- ground with the tunnel. It is cut along the front wall of the chamber -------------------------------------------------------------------
  const CUT = -HALF;
  const ground = kit.piece('grund', [0, 2.6, 0]);
  const IN = CUT + TUNNEL.wide / 2;
  const edge = 0.07;
  const section = (points: P2[]): void => {
    slab(points, CUT, IN, stone, ground);
    const outline = flat(points);
    kit.face(shape(outline, inset(outline, edge)), cut, ground, CUT - 0.012);
  };
  section([[START, BOTTOM], [END, BOTTOM], [END, STEP], [MOUTHS.in[1], STEP], [MOUTHS.in[1], TUNNEL.floor], [MOUTHS.out[0], TUNNEL.floor], [MOUTHS.out[0], 0], [START, 0]]);
  const GAP = 0.18;
  const ends = [MOUTHS.out[1], ...PORTS.flatMap((p) => [p - GAP, p + GAP])];
  for (let i = 0; i < PORTS.length; i++) section(block(ends[2 * i], ends[2 * i + 1], TUNNEL.top, 0));
  section([[ends[ends.length - 1], TUNNEL.top], [MOUTHS.in[0], TUNNEL.top], [MOUTHS.in[0], STEP], [EDGE, STEP], [EDGE, 0], [ends[ends.length - 1], 0]]);
  slab([[START, BOTTOM], [END, BOTTOM], [END, STEP], [EDGE, STEP], [EDGE, 0], [START, 0]], IN, WALL_Z, stone, ground);

  // --- walls and land --------------------------------------------------------------------------------------------------------------------------------
  const [WL, WR] = [-1.7, END];
  const slope: P2[] = [[START, BOTTOM], [END, BOTTOM], [END, WALL - 0.05], [2.4, WALL - 0.05], [-3.2, LAND_LOW - 0.05], [START, LAND_LOW - 0.05]];
  const turf: P2[] = [[START, LAND_LOW - 0.05], [-3.2, LAND_LOW - 0.05], [2.4, WALL - 0.05], [END, WALL - 0.05], [END, WALL + 0.06], [2.36, WALL + 0.06], [-3.24, LAND_LOW + 0.06], [START, LAND_LOW + 0.06]];
  const wallFar = kit.piece('mauer', [0, 4.6, 1.2]);
  slab(block(WL, WR, BOTTOM + 0.01, WALL), HALF, WALL_Z, stone, wallFar);
  slab(block(START, WL, 0, LAND_LOW), HALF, WALL_Z, stone, wallFar);
  const landFar = kit.piece('land', [0, 4.6, 3.6]);
  slab(slope, WALL_Z, BACK, earth, landFar);
  slab(turf, WALL_Z, BACK, grass, landFar);
  const [wallNear, landNear] = [kit.piece('mauer', [0, 0, -3.4]), kit.piece('land', [0, 0, -5.4])];
  slab(block(WL, WR, BOTTOM + 0.01, WALL), -WALL_Z, CUT, stone, wallNear);
  slab(block(START, WL, BOTTOM + 0.01, LAND_LOW), -WALL_Z, CUT, stone, wallNear);
  slab(slope, -WALL_Z - 1.1, -WALL_Z, earth, landNear);
  slab(turf, -WALL_Z - 1.1, -WALL_Z, grass, landNear);
  for (const [s, g] of [[1, wallFar], [-1, wallNear]] as const) {
    // Coping stones, one after another.
    for (let i = 0; i < 16; i++) kit.box([(WR - WL) / 16 - 0.04, 0.14, 0.86], cope, g, [X(WL + ((i + 0.5) / 16) * (WR - WL)), WALL + 0.05, s * (HALF + 0.4)], 0.03);
    for (let i = 0; i < 6; i++) kit.box([(WL - START) / 6 - 0.04, 0.12, 0.8], cope, g, [X(START + ((i + 0.5) / 6) * (WL - START)), LAND_LOW + 0.04, s * (HALF + 0.42)], 0.03);
  }
  // Where the wall gets wet and dry again, and a ladder.
  slab(block(0.4, EDGE - 0.02, LOW, HIGH), HALF - 0.012, HALF, wet, wallFar);
  for (const du of [-0.22, 0.22]) kit.bar('y', 0.035, 4.6, steel, wallFar, [X(3.9 + du), 2.75, HALF - 0.12], 10);
  for (let i = 0; i < 13; i++) kit.bar('x', 0.025, 0.44, steel, wallFar, [X(3.9), 0.7 + i * 0.35, HALF - 0.12], 8);
  for (const u of [2.2, 5.4, 8.6]) for (const [s, g] of [[1, wallFar], [-1, wallNear]] as const) {
    kit.bar('y', 0.13, 0.4, steelDark, g, [X(u), WALL + 0.3, s * (HALF + 0.42)], 18);
    kit.bar('y', 0.19, 0.08, steelDark, g, [X(u), WALL + 0.5, s * (HALF + 0.42)], 18);
  }
  for (const g of [wallNear, landNear]) kit.lid(g, [0, -0.6, -3]);

  const house = kit.piece('haus', [0, 6.4, 3.6]);
  const [hu, hz] = [6.4, 4.9];
  kit.box([2.6, 1.9, 1.9], plaster, house, [X(hu), WALL + 1, hz], 0.02);
  kit.add(new ExtrudeGeometry(shape([[-1.2, 0], [1.2, 0], [0, 0.95]]), { depth: 2.9, bevelEnabled: false }).translate(0, 0, -1.45).rotateY(Math.PI / 2), slate, house, [X(hu), WALL + 1.93, hz]);
  kit.box([0.56, 1.25, 0.06], wood, house, [X(hu - 0.1), WALL + 0.7, hz - 0.96], 0.01);
  for (const du of [-0.9, 0.75]) kit.box([0.5, 0.5, 0.06], pane, house, [X(hu + du), WALL + 1.2, hz - 0.96], 0.01);
  kit.box([0.3, 0.7, 0.3], slate, house, [X(hu + 0.8), WALL + 2.75, hz + 0.3], 0.01);
  const tree = (u: number, y: number, z: number, s: number): void => {
    kit.bar('y', 0.13 * s, 1.3 * s, wood, landFar, [X(u), y + 0.6 * s, z], 10, 0.09 * s);
    for (const [a, b, c, r] of [[0, 1.9, 0, 0.85], [0.45, 1.5, 0.1, 0.6], [-0.42, 1.55, -0.12, 0.62]]) kit.add(new IcosahedronGeometry(r * s, 2), leaf, landFar, [X(u) + a * s, y + b * s, z + c * s]);
  };
  tree(-6.6, LAND_LOW, 4.8, 1);
  tree(11.6, WALL, 5.1, 1.1);
  tree(17.6, WALL, 4.6, 0.95);

  // --- gates: every leaf turns on the wall, open means along the wall uphill --------------------------------------------------------------------------------
  const doors = GATES.map((u, gate) => [1, -1].map((s) => {
    const piece = kit.piece(gate ? 'obertor' : 'untertor', [0, 8.4, s > 0 ? 0 : -1.6]);
    const base = gate ? STEP : 0;
    const high = TOP - base;
    const long = LEAF - 0.03;
    const boards = Math.round(long / 0.3);
    for (let i = 0; i < boards; i++) kit.box([long / boards - 0.015, high - 0.02, 0.09], wood, piece, [-((i + 0.5) / boards) * long, high / 2, 0], 0.012);
    const bars = gate ? [0.12, 1, 1.9] : [0.12, 0.95, 1.8, 2.7, 3.6, 4.55];
    for (const y of bars) kit.box([long, 0.17, 0.2], steelDark, piece, [-long / 2, y, 0], 0.02);
    for (const x of [-0.08, -long + 0.07]) kit.box([0.15, high, 0.22], steelDark, piece, [x, high / 2, 0], 0.02);
    // The long beam to push it open by hand.
    const arm = kit.piece('balken', [0, 8.4, s > 0 ? 0 : -1.6]);
    kit.box([LEAF + 2.5, 0.24, 0.26], beamWood, arm, [-LEAF / 2 + 1.25, WALL + 0.32 - base, 0], 0.04);
    kit.bar('y', 0.09, 0.62, steelDark, arm, [-0.08, WALL - base, 0], 14);
    kit.bar('y', 0.07, 0.55, steelDark, arm, [-LEAF + 0.12, TOP + 0.2 - base, 0], 14);
    return { piece, arm, s, u, base };
  }));

  // --- sluices with their racks ---------------------------------------------------------------------------------------------------------------------------------------
  const sluices = (['out', 'in'] as const).map((key) => {
    const [gate, wheel] = [kit.piece('schieber', [0, 4.6, -1.8]), kit.piece('winde', [0, 5.6, -1.8])];
    const tall = TUNNEL.top - TUNNEL.floor;
    kit.box([0.16, tall + 0.06, 0.72], plateSteel, gate, [0, TUNNEL.floor + tall / 2, CUT + 0.28], 0.02);
    kit.bar('y', 0.045, WALL + 1.3, steel, gate, [0, (WALL + 1.3) / 2 - 0.3, CUT - 0.1], 12);
    for (let i = 0; i < 12; i++) kit.box([0.12, 0.045, 0.05], steelDark, gate, [0.05, WALL - 0.15 + i * 0.1, CUT - 0.1], 0);
    // A toothed wheel with a hand wheel moves the rack.
    kit.bar('z', 0.17, 0.12, steelDark, wheel, [0, 0, 0], 20);
    kit.bar('z', 0.04, 0.5, steel, wheel, [0, 0, -0.2], 12);
    kit.turned('z', [[-0.47, 0.34], [-0.43, 0.38], [-0.39, 0.34], [-0.43, 0.3], [-0.47, 0.34]], plateSteel, wheel, [0, 0, 0], 32);
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) kit.box([0.68, 0.05, 0.04], plateSteel, wheel, [0, 0, -0.43], 0, [0, 0, a]);
    return { key, gate, wheel };
  });

  // --- the boat -------------------------------------------------------------------------------------------------------------------------------------------------------------
  const boat = kit.piece('schiff', [0, 11.2, 0]);
  const { long: L, wide: B, draught: D } = BOAT;
  const DECK = 0.62;
  /** Half the width and the depth of the hull at a place from stern (0) to bow (1). */
  const beam = (t: number): number => (B / 2) * (t < 0.62 ? 0.9 + 0.1 * smooth(0, 0.35, t) : Math.sqrt(Math.max(0.0004, 1 - ((t - 0.62) / 0.38) ** 2.3)));
  const keel = (t: number): number => -D * (1 - 0.35 * (1 - smooth(0, 0.14, t)) - 0.75 * smooth(0.8, 1, t));
  const sheer = (t: number): number => DECK + 0.3 * smooth(0.6, 1, t);
  const xOf = (t: number): number => L / 2 - t * L;
  const RIBS = 28;
  const rows = Array.from({ length: RIBS + 1 }, (_, i): P3[] => {
    const t = i / RIBS;
    return Array.from({ length: 17 }, (_, j): P3 => {
      const a = (j / 16) * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const flare = 0.86 + 0.14 * (1 - s);
      return [xOf(t), sheer(t) - (sheer(t) - keel(t)) * Math.abs(s) ** 0.55, Math.sign(c) * Math.abs(c) ** 0.55 * beam(t) * flare];
    });
  });
  kit.loft(rows, hull, boat);
  const rim = (y: number): Corner[] => [...Array.from({ length: RIBS + 1 }, (_, i): Corner => [xOf(i / RIBS), beam(i / RIBS) - y]), ...Array.from({ length: RIBS + 1 }, (_, i): Corner => [xOf(1 - i / RIBS), -beam(1 - i / RIBS) + y])];
  kit.add(new ExtrudeGeometry(shape(rim(0.05)), { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2), deck, boat, [0, DECK - 0.14, 0]);
  // Stern plate and a cream line around the top.
  kit.box([0.06, DECK + 0.32, B * 0.8], hull, boat, [L / 2 - 0.02, DECK / 2 - 0.14, 0], 0.02);
  for (const s of [-1, 1]) for (let i = 0; i < RIBS; i++) kit.rod([xOf(i / RIBS), sheer(i / RIBS), s * beam(i / RIBS)], [xOf((i + 1) / RIBS), sheer((i + 1) / RIBS), s * beam((i + 1) / RIBS)], 0.045, cream, boat, 6);
  const cabin = (u0: number, u1: number, high: number, half: number, windows: number): void => {
    const w = u1 - u0;
    kit.box([w, high, half * 2], cream, boat, [-(u0 + u1) / 2, DECK - 0.1 + high / 2, 0], 0.05);
    kit.box([w + 0.24, 0.08, half * 2 + 0.24], roof, boat, [-(u0 + u1) / 2, DECK - 0.06 + high, 0], 0.03);
    for (let i = 0; i < windows; i++) for (const s of [-1, 1]) kit.box([(w / windows) * 0.66, high * 0.42, 0.03], pane, boat, [-(u0 + ((i + 0.5) / windows) * w), DECK - 0.1 + high * 0.62, s * (half + 0.004)], 0.012);
    kit.box([0.03, high * 0.42, half * 1.5], pane, boat, [-u1 - 0.004, DECK - 0.1 + high * 0.62, 0], 0.012);
  };
  cabin(-2.4, -1.2, 1.35, 0.72, 2);
  cabin(-1.15, 1.35, 0.85, 0.86, 4);
  kit.turned('z', [[-0.05, 0.2], [0, 0.26], [0.05, 0.2], [0, 0.14], [-0.05, 0.2]], roof, boat, [1.75, DECK + 0.35, -0.78], 24);
  kit.bar('y', 0.03, 1.1, steel, boat, [1.8, DECK + 1.75, 0], 8);
  kit.add(new ExtrudeGeometry(shape([[0, 0], [0.75, 0.17], [0, 0.34]]), { depth: 0.02, bevelEnabled: false }), roof, boat, [1.82, DECK + 1.92, -0.01]);

  kit.bake();

  // --- water: sheets with a front and a top that are laid anew when a level changes --------------------------------------------------------------------------------------------
  const film = (color: string, opacity: number): MeshPhysicalMaterial => palette.solid(color, 0.14, 0, { transparent: true, opacity, side: 2, depthWrite: false, clearcoat: 1 });
  const [frontWater, topWater, tunnelWater] = [film('#4FA3C7', 0.42), film('#8CCDE8', 0.72), film('#2F93C8', 0.62)];
  interface Body { front: BufferGeometry; top: BufferGeometry; n: number }
  const body = (part: string, n: number, order: number): Body => {
    const group = kit.piece(part, [0, 4.6, 0]);
    const make = (rowsOf: number, material: MeshPhysicalMaterial, at: number): BufferGeometry => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(n * rowsOf * 3), 3));
      const index: number[] = [];
      for (let r = 0; r < rowsOf - 1; r++) for (let i = 0; i < n - 1; i++) {
        const a = r * n + i;
        index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
      g.setIndex(index);
      const mesh = new Mesh(g, material);
      mesh.renderOrder = at;
      mesh.frustumCulled = false;
      mesh.userData.moves = true;
      group.add(mesh);
      return g;
    };
    return { front: make(2, frontWater, order + 1), top: make(3, topWater, order), n };
  };
  /** Points of a body: place, surface, bottom. The middle of its ends may be drawn towards the point of the gates. */
  const lay = ({ front, top, n }: Body, points: [number, number, number][], v0 = 0, v1 = 0): void => {
    const [f, t] = [front, top].map((g) => g.getAttribute('position') as BufferAttribute);
    for (let i = 0; i < n; i++) {
      const [u, y, b] = points[Math.min(i, points.length - 1)];
      f.setXYZ(i, X(u), b, CUT + 0.01);
      f.setXYZ(n + i, X(u), y, CUT + 0.01);
      const shiftBy = i === 0 ? v0 : i === points.length - 1 ? v1 : 0;
      t.setXYZ(i, X(u), y, CUT + 0.01);
      t.setXYZ(n + i, X(u + shiftBy), y, 0);
      t.setXYZ(2 * n + i, X(u), y, HALF - 0.01);
    }
    f.needsUpdate = t.needsUpdate = true;
    top.computeVertexNormals();
    front.computeVertexNormals();
  };
  const [lower, chamber, upper, jet] = [body('unterwasser', 2, 3), body('kammerwasser', 5, 3), body('oberwasser', 24, 3), body('oberwasser', 16, 5)];
  const pipes = kit.piece('tunnel', [0, 2.6, 0]);
  const wetPath: P2[][] = [
    [[MOUTHS.out[0], TUNNEL.floor], [MOUTHS.in[1], TUNNEL.floor], [MOUTHS.in[1], STEP], [MOUTHS.in[0], STEP], [MOUTHS.in[0], TUNNEL.top], [MOUTHS.out[1], TUNNEL.top], [MOUTHS.out[1], 0], [MOUTHS.out[0], 0]],
    ...PORTS.map((p): P2[] => block(p - GAP, p + GAP, TUNNEL.top, 0)),
  ];
  for (const points of wetPath) kit.face(shape(flat(points)), tunnelWater, pipes, CUT + 0.02).renderOrder = 4;

  const FLOW = 110;
  const grains = new Specks(FLOW, '#FFFFFF', '#CFE9F5', 0.4);
  const FOAM = 200;
  const foam = new Specks(FOAM, '#FFFFFF', '#DCEFF7', 0.9);
  root.add(grains.points, foam.points);
  const chance = (i: number): number => {
    const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  interface Way { points: P2[]; lengths: number[]; total: number }
  const way = (points: P2[]): Way => {
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    return { points, lengths, total: lengths[lengths.length - 1] };
  };
  const along = ({ points, lengths }: Way, s: number): P2 => {
    let i = 1;
    while (i < points.length - 1 && lengths[i] < s) i++;
    const f = clamp((s - lengths[i - 1]) / (lengths[i] - lengths[i - 1]));
    return [mix(points[i - 1][0], points[i][0], f), mix(points[i - 1][1], points[i][1], f)];
  };
  const [ways, back] = [PORTS.map((_, i) => way(wayIn(i))), PORTS.map((_, i) => way(wayOut(i)))];

  // --- state --------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let now: Lock = fresh();
  let want: Wish = wish();
  let riding: number | null = null;
  let time = 0;

  const arrange = (): void => {
    const { level, gone } = now;
    doors.forEach((pair, gate) => pair.forEach(({ piece, arm, s, u, base }) => {
      const open = smooth(0, 1, now.gates[gate]);
      const shake = gate === (level - LOW < HIGH - level ? 0 : 1) || now.jam === 0 ? 0.012 * now.jam * Math.sin(now.jam * 38) : 0;
      const a = -s * ((Math.PI / 2 - MITRE) * (1 - open) - shake);
      const up = smooth(0, 1, gone);
      for (const part of [piece, arm]) {
        kit.put(part, X(u), base + 3.4 * up, s * (HALF - 0.02 - 0.11 * open));
        part.rotation.set(0, a, 0);
        part.scale.setScalar(Math.max(0.001, 1 - up));
        part.visible = up < 0.98;
      }
    }));
    for (const { key, gate, wheel } of sluices) {
      const by = 0.72 * now[key];
      kit.put(gate, X(SLUICES[key]), by, 0);
      kit.put(wheel, X(SLUICES[key]) + 0.27, WALL + 0.62, CUT - 0.1, by / 0.17);
    }
    const y = under(now);
    const rough = Math.min(1, flowAt(HIGH - level, now.in) / 3) * (now.boat < GATES[1] ? 1 : 0) + gone * (now.boat < GATES[1] ? 1 : 0);
    kit.put(boat, X(now.boat), y + 0.03 * rough * Math.sin(time * 3.1), 0, 0.012 * rough * Math.sin(time * 2.3));
    boat.rotation.x = 0.02 * rough * Math.sin(time * 1.9);

    // Water.
    const dry = level <= STEP + 0.001;
    const joined = now.gates[1] > 0;
    const [v0, v1] = [POINT * (1 - now.gates[0]) * (1 - gone), POINT * (1 - now.gates[1]) * (1 - gone)];
    const low: [number, number, number][] = [[START, LOW, 0], [GATES[0], mix(LOW, Math.min(level, RAPID), gone), 0]];
    lay(lower, low, 0, v0);
    const last = dry || joined || gone > 0 ? EDGE : GATES[1];
    lay(chamber, [[GATES[0], level, 0], [EDGE / 2, level, 0], [EDGE - 0.01, level, 0], [Math.min(last, EDGE + 0.01), level, dry ? 0 : STEP], [last, level, last > EDGE ? STEP : 0]], v0, last > EDGE ? v1 : 0);
    const first = joined || gone > 0 ? EDGE : GATES[1];
    const over = gone * clamp((HIGH - level) / 1.2);
    lay(upper, Array.from({ length: 24 }, (_, i): [number, number, number] => {
      const u = mix(first, END, (i / 23) ** 1.6);
      return [u, HIGH - (HIGH - STEP - CREST) * over * Math.exp(-(u - EDGE) / 1.5), STEP];
    }), first > EDGE ? v1 : 0, 0);
    // The jet falls until it meets the water of the chamber.
    const deepest = Math.sqrt((2 * Math.max(0, STEP - level + 0.35)) / 9.81);
    lay(jet, Array.from({ length: 16 }, (_, i): [number, number, number] => {
      const [u, b] = fallAt((i / 15) * deepest * (over > 0 ? 1 : 0));
      return [u, b + (over > 0 ? CREST * mix(1, 0.75, i / 15) : 0) - (over > 0 ? 0 : 1), over > 0 ? b : b - 1];
    }));
    jet.front.setDrawRange(0, over > 0.05 ? Infinity : 0);
    jet.top.setDrawRange(0, over > 0.05 ? Infinity : 0);

    // Dots that move by the volume that has really run through.
    const [a, b] = [flowAt(HIGH - level, now.in), flowAt(level - LOW, now.out)];
    for (let i = 0; i < FLOW; i++) {
      const list = a > 0 ? ways : back;
      const w = list[i % PORTS.length];
      const s = (chance(i) * w.total + moved(a > 0 ? now.filled : now.drained)) % w.total;
      const [u, h] = along(w, s);
      const fade = smooth(0, 0.6, s) * (1 - smooth(w.total - 0.8, w.total, s));
      const strength = clamp((a > 0 ? a : b) / 1.2) * (phases.cut > 0.05 ? 1 : 0);
      const spread = (chance(i + 300) - 0.5) * (h < TUNNEL.top && u > MOUTHS.out[1] && u < MOUTHS.in[0] ? 0.44 : 0.2);
      grains.put(i, X(u + (h >= TUNNEL.top ? spread : 0)), h + (h < TUNNEL.top ? spread : 0), CUT + 0.12 + 0.35 * chance(i + 100), 0.1 + 0.05 * chance(i + 200), 0.9 * fade * strength);
    }
    grains.done();
    for (let i = 0; i < FOAM; i++) {
      // Born where the jet hits the water, then carried downhill.
      const s = (chance(i) + time * (0.16 + 0.05 * chance(i + 40))) % 1;
      const u = fallAt(deepest)[0] + 0.6 - s * 15;
      const [sx, z] = [chance(i + 80), (chance(i + 120) - 0.5) * 3.8];
      const splash = 0.55 * Math.exp(-s * 14) * Math.abs(Math.sin(time * 5 + i));
      foam.put(i, X(u), (u < 0 ? LOW : level) + 0.03 + splash, z, 0.35 + 0.9 * sx * sx + 0.7 * s, 0.5 * over * smooth(0, 0.02, s) * (1 - smooth(0.25, 1, s)));
    }
    foam.done();
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    if (calm(now, want)) return false;
    time += dt;
    now = advance(now, want, dt);
    arrange();
    return true;
  };

  // --- ride: a drop from the upper canal to the lower one ---------------------------------------------------------------------------------------------------------------------------------------
  const PORT = 2;
  const RIDE_Z = CUT + 0.3;
  const curve = (points: P2[]): ((s: number, out: Vector3) => Vector3) => {
    const c = new CatmullRomCurve3(points.map(([u, y]) => new Vector3(X(u), y, RIDE_Z)));
    return (s, out) => c.getPointAt(clamp(s), out);
  };
  /** Water in the chamber while the ride is at `t`. */
  const levelAt = (t: number): number => mix(LOW, HIGH, smooth(0.3, 0.6, t) - smooth(0.76, 0.93, t));
  const float = (t: number): number => Math.max(0.9, levelAt(t) - 0.3);
  const wayDown = [...wayOut(PORT), [-3.4, LOW - 0.35], [-5.5, LOW - 0.25]] as P2[];
  const track = new Track()
    .run(0.12, curve([[19, HIGH - 0.3], [17, HIGH - 0.45], wayIn(PORT)[0]]))
    .run(0.4, curve(wayIn(PORT)))
    .run(0.84, (s, out) => {
      const t = mix(0.4, 0.84, s);
      return out.set(X(PORTS[PORT] + 1.1 * smooth(0, 0.3, s) - 1.1 * smooth(0.75, 1, s)), mix(0.9, float(t), smooth(0, 0.35, s) * (1 - smooth(0.8, 1, s))), RIDE_Z);
    })
    .run(1, curve(wayDown));

  arrange();
  return {
    root,
    home: { direction: [-1.2, 4.4, -8], target: [0, 4.2 * SCALE, 0.6 * SCALE], size: [29 * SCALE, 12.5 * SCALE], apartZoom: 0.4, apartShift: [0, 5 * SCALE, 0] },
    footprint: [15.5 * SCALE, 6 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      if (!next) want = { ...want, lever: 0 };
      else if (now.boat < PLACES[0] + 0.1 && now.gates[0] === 1) want = { ...want, boat: PLACES[1] };
    },
    input(control, value) {
      if (control === 'schieber') want = { ...want, lever: value, gates: Math.abs(value) > 0.08 ? [false, false] : want.gates };
      if (control === 'schiff') want = { ...want, boat: placeAt(clamp(value)) };
      if (control === 'tor' && value > 0.5) ({ lock: now, wish: want } = press(now, want));
    },
    value: (control) => (control === 'schiff' ? slideAt(now.boat) : control === 'schieber' ? want.lever : 0),
    step,
    setExperiment(next) {
      want = { ...want, gone: next, lever: 0, gates: [false, false] };
      if (!next) want.boat = now.boat < GATES[0] ? PLACES[0] : want.boat;
    },
    pathAt: (t, v) => track.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        [now, want] = [fresh(), wish()];
        arrange();
        return;
      }
      riding = t;
      time = t * 30;
      const level = levelAt(t);
      now = {
        ...fresh(), level, boat: mix(PLACES[1], PLACES[2], smooth(0.66, 0.75, t)),
        gates: [smooth(0.95, 1, t), smooth(0.61, 0.66, t) * (1 - smooth(0.74, 0.76, t))],
        in: smooth(0.1, 0.17, t) * (1 - smooth(0.58, 0.61, t)), out: smooth(0.75, 0.79, t) * (1 - smooth(0.93, 0.95, t)),
        filled: t * 60, drained: t * 60,
      };
      arrange();
    },
  };
}
