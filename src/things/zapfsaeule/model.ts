import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CurvePath, DoubleSide, InstancedMesh, LineCurve3, Matrix4, Mesh, Path, PlaneGeometry, QuadraticBezierCurve3, Shape, ShapeGeometry, SphereGeometry, TubeGeometry, Vector2, Vector3, type Curve, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { HEIGHT, LEVER, SLACK, SLITS, Station, TANK, leverAt, levelAt, pistonAt, reading } from './motion';

const SCALE = 0.07;
const FLOOR = -25;
/** Places are written the way they look on the screen: right is plus. The scene has it the other way round. */
const at = (u: number, y: number, z = 0): P3 => [-u, y, z];
const flip = (points: P2[]): P2[] => points.map(([u, y]) => [-u, y]);
/** Rounds every corner by up to `r`. */
const soft = (points: P2[], r: number): P2[] =>
  points.flatMap((p, i) => {
    const [a, b] = [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]];
    const cut = (q: P2): P2 => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const d = Math.min(r, l * 0.45) / l;
      return [mix(p[0], q[0], d), mix(p[1], q[1], d)];
    };
    const [c, d] = [cut(a), cut(b)];
    return [0, 0.25, 0.5, 0.75, 1].map((t): P2 => [0, 1].map((k) => (1 - t) ** 2 * c[k] + 2 * t * (1 - t) * p[k] + t * t * d[k]) as P2);
  });
const outline = (points: P2[], ...holes: P2[][]): Shape => {
  const s = shape(flip(points));
  for (const h of holes) s.holes.push(new Path(flip(h).map(([x, y]) => new Vector2(x, y))));
  return s;
};
const ring = (u: number, y: number, r: number, n = 40): P2[] => Array.from({ length: n }, (_, i) => [u + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** Seven strokes of a digit: top, right up, right down, bottom, left down, left up, middle. */
const STROKES = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];

// --- the way through the nozzle: middle line, direction, half width ---------------------------------------------------------------------------------
interface Row {
  u: number;
  y: number;
  /** Unit vector to the upper right side. */
  n: P2;
  w: number;
}
const COURSE = new CatmullRomCurve3(([[1.2, 4.25], [4.8, 4.25], [8.2, 4.25], [10.3, 3.6], [11.9, 1.9], [14.2, -1.5], [18.2, -7.4]] as P2[]).map(([u, y]) => new Vector3(u, y, 0)));
const ROWS: Row[] = COURSE.getSpacedPoints(90).map((p, i) => {
  const t = COURSE.getTangentAt(i / 90);
  const w = p.x < 8 ? 0.85 : p.x < 10.3 ? mix(0.85, 0.4, smooth(8, 10.3, p.x)) : mix(0.4, 1.12, smooth(10.3, 12, p.x));
  return { u: p.x, y: p.y, n: [-t.y, t.x], w };
});
const THROAT = ROWS.findIndex((r) => r.u > 10.3);
const MOUTH = ROWS.findIndex((r) => r.u > 11.9);
const side = (r: Row, d: number): P2 => [r.u + r.n[0] * d, r.y + r.n[1] * d];
/** Where the little hole is. */
const HOLE = ROWS.length - 1 - Math.round((1.7 / COURSE.getLength()) * 90);
/** Filler pipe of the car. */
const NECK_R = 2.5;
const NECK: Row[] = (() => {
  const c = new CatmullRomCurve3(([[14.8, -2.4], [16.5, -4.9], [18.6, -7.9], [20.8, -11], [21.8, -14.2]] as P2[]).map(([u, y]) => new Vector3(u, y, 0)));
  return c.getSpacedPoints(30).map((p, i) => {
    const t = c.getTangentAt(i / 30);
    return { u: p.x, y: p.y, n: [-t.y, t.x], w: NECK_R };
  });
})();
const BOX = { left: 12.8, right: 27, deep: 6 };

const COLUMN = { left: -38, right: -23, top: 5, deep: 5 };
const PUMP = { u: -30.5, y: -17, r: 2.6, rotor: 1.95, off: 0.6 };
const METER = { u: -30.5, y: -6, bore: 1.25, end: 5.2, crank: 1.4, head: 3 };
const PIPES: P2[][] = [
  [[-35.4, FLOOR], [-35.4, PUMP.y], [PUMP.u - 2.5, PUMP.y]],
  [[PUMP.u + 2.5, PUMP.y], [-25.2, PUMP.y], [-25.2, -11.8], [METER.u, -11.8], [METER.u, METER.y - 2.6]],
  [[METER.u, METER.y + 2.6], [METER.u, 1.5], [COLUMN.right, 1.5]],
];
const HOSE: P2[] = [[-23, 1.5], [-21.2, 1.1], [-20, -2], [-19.5, -7.5], [-17.8, -10.6], [-16.2, -7.8], [-15.6, -3.2], [-14.8, -0.6], [-13, 0]];
const INSIDE: P2[] = [[-13, 0], [-3.4, 0], [-2.4, 0.4], [-1.9, 1.4], [-2.7, 2.6], [-2.2, 4.2], [-0.4, 4.6], [1.2, 4.25]];

/** Petrol pump with its nozzle in a car, cut in two. Centimetres of the nozzle; pump and car are drawn much smaller. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -FLOOR * SCALE;
  const piece = kit.piece.bind(kit);
  const still: Group[] = [];
  const fixed = (part: string | null, apart: P3): Group => {
    const g = piece(part, apart);
    still.push(g);
    return g;
  };
  const white = palette.shell('#E8EBE8', 0.4, 0, { clearcoat: 0.6 });
  const dark = palette.solid('#27333B', 0.45);
  const orange = palette.solid('#E9782E', 0.45);
  const grip = palette.shell('#2F3A40', 0.55);
  const paint = palette.shell('#5E9C8F', 0.28, 0.1, { clearcoat: 1 });
  const plastic = palette.shell('#3A4146', 0.6);
  const alu = palette.solid('#B9C2C6', 0.4, 0.6);
  const brass = palette.solid('#D9B25C', 0.4, 0.35);
  const petrol = palette.solid('#F2B632', 0.15, 0, { clearcoat: 1, side: DoubleSide, emissive: '#B87A10', emissiveIntensity: 0.3 });
  const petrolThin = palette.solid('#F2B632', 0.15, 0, { clearcoat: 1, side: DoubleSide, transparent: true, opacity: 0.86, depthWrite: false, emissive: '#B87A10', emissiveIntensity: 0.3 });
  const glassy = palette.early(palette.shell('#AEB8BC', 0.35, 0.5));
  const rubber = palette.early(palette.shell('#22282B', 0.6));

  /** Thick block with hollows, split in the middle: the near half comes off. */
  const block = (part: string, line: P2[], hollows: P2[][], depth: number, back: number, material: MeshPhysicalMaterial, apart: P3, bevel = 0.25): Group => {
    const far = fixed(part, [0, 0, 0]);
    const near = fixed(part, apart);
    for (const [g, s] of [[far, 1], [near, -1]] as const) {
      kit.plate(outline(line, ...hollows), depth, material, g, (s * depth) / 2, 0);
      kit.plate(outline(line), back + bevel, material, g, s * (depth + (back - bevel) / 2), bevel);
    }
    kit.face(outline(line, ...hollows), cut, far, -0.01);
    kit.lid(near, [0, 0, -9]);
    return far;
  };
  /** Half pipe along a line that bends in the plane of the cut. */
  const gutter = (part: string, rows: Row[], outer: number, inner: number, material: MeshPhysicalMaterial, apart: P3): Group => {
    const far = fixed(part, [0, 0, 0]);
    const near = fixed(part, apart);
    for (const [g, s] of [[far, 1], [near, -1]] as const) {
      const skin = rows.map((r) => {
        const line: P3[] = [];
        for (const [radius, back] of [[outer, 0], [inner, 1]] as const)
          for (let i = 0; i <= 18; i++) {
            const a = (Math.PI * (back ? 18 - i : i)) / 18;
            const [u, y] = side(r, radius * Math.cos(a));
            line.push(at(u, y, s * radius * Math.sin(a)));
          }
        return line;
      });
      for (const cols of [[0, 19], [19, 38]]) kit.loft(skin.map((l) => l.slice(cols[0], cols[1])), material, g, s > 0);
      for (const [r, end] of [[skin[0], 0], [skin[skin.length - 1], 1]] as const) kit.loft([r.slice(0, 19), r.slice(19, 38).reverse()], material, g, (s > 0) === !end);
    }
    for (const s of [1, -1]) kit.face(outline([...rows.map((r) => side(r, s * outer)), ...[...rows].reverse().map((r) => side(r, s * inner))]), cut, far, -0.01);
    kit.lid(near, [0, 0, -9]);
    return far;
  };
  /** Line with rounded corners. */
  const bent = (points: P2[], z = 0, r = 1.1): Curve<Vector3> => {
    const v = points.map(([u, y]) => new Vector3(-u, y, z));
    const path = new CurvePath<Vector3>();
    let from = v[0];
    for (let i = 1; i < v.length - 1; i++) {
      const a = v[i].clone().add(v[i - 1].clone().sub(v[i]).setLength(r));
      const b = v[i].clone().add(v[i + 1].clone().sub(v[i]).setLength(r));
      path.add(new LineCurve3(from, a));
      path.add(new QuadraticBezierCurve3(a, v[i], b));
      from = b;
    }
    path.add(new LineCurve3(from, v[v.length - 1]));
    return path;
  };
  const tube = (curve: Curve<Vector3>, r: number, material: MeshPhysicalMaterial, parent: Object3D, n = 60, around = 16): Mesh => kit.add(new TubeGeometry(curve, n, r, around), material, parent);
  const coil = (parent: Object3D, u: number, r: number, turns: number, thick: number): Mesh => {
    const m = tube(new CatmullRomCurve3(Array.from({ length: turns * 12 + 1 }, (_, i) => new Vector3(-u + r * Math.cos((i / 6) * Math.PI), i / (turns * 12), r * Math.sin((i / 6) * Math.PI)))), thick, steel, parent, turns * 18, 6);
    m.userData.moves = true;
    return m;
  };

  // --- column: cabinet, display ------------------------------------------------------------------------------------------------------------------------
  const { left, right, top, deep } = COLUMN;
  const box = (g: number): P2[] => [[left + g, FLOOR + g], [right - g, FLOOR + g], [right - g, top - g], [left + g, top - g]];
  const ground = fixed('boden', [0, 0, 0]);
  kit.box([19, 0.8, 13], palette.solid('#8E979A', 0.8), ground, at(-30.5, FLOOR - 0.4), 0.2);
  block('saeule', box(0), [box(0.6)], deep - 0.5, 0.5, white, [14.5, 0, -4]);
  const head = fixed('anzeige', [0, 4, 0]);
  kit.box([17, 9.4, 11], dark, head, at(-30.5, 9.7), 0.7);
  kit.box([17.4, 0.9, 11.4], orange, head, at(-30.5, 5.45), 0.3);
  kit.box([17.4, 0.9, 11.4], orange, head, at(-30.5, 14.4), 0.3);
  kit.box([14.4, 5.4, 0.3], palette.solid('#10181C', 0.25), head, at(-30.5, 10, -5.55), 0.12);

  // --- pump with sliding vanes ---------------------------------------------------------------------------------------------------------------------------
  const pump = fixed('pumpe', [0, -1, -5]);
  const housing = ring(PUMP.u, PUMP.y, 3.5);
  kit.plate(outline(housing, ring(PUMP.u, PUMP.y, PUMP.r)), 2.4, alu, pump, 1.2, 0);
  kit.plate(outline(housing), 0.4, alu, pump, 2.6, 0.05);
  kit.face(outline(housing, ring(PUMP.u, PUMP.y, PUMP.r)), cut, pump, -0.01);
  kit.bar('z', 2.2, 1.5, dark, pump, at(PUMP.u, PUMP.y, 3.6), 36);
  const pumpFill = fixed('benzin', [0, -1, -5]);
  kit.plate(outline(ring(PUMP.u, PUMP.y, PUMP.r - 0.02)), 1.6, petrol, pumpFill, 1.5, 0);
  const rotor = piece('pumpe', [0, -1, -5]);
  kit.bar('z', PUMP.rotor, 2.1, steelDark, rotor, [0, 0, 1.15], 48);
  kit.bar('z', 0.45, 2.3, chrome, rotor, [0, 0, 1.12], 20);
  const vanes = Array.from({ length: 6 }, () => {
    const m = kit.box([1.3, 0.26, 2.1], brass, rotor, [0, 0, 1.05], 0.05);
    m.userData.moves = true;
    return m;
  });

  // --- meter: a double piston turns a crank, the crank turns a disc with slits -----------------------------------------------------------------------
  const meter = fixed('zaehler', [0, 0, -5]);
  const { bore, end } = METER;
  const M = (points: P2[]): P2[] => points.map(([u, y]) => [METER.u + u, METER.y + y]);
  const around = (R: number, w: number, h: number): P2[] => {
    const a = Math.asin(h / R);
    const arc = (from: number, to: number): P2[] => Array.from({ length: 15 }, (_, i) => { const q = mix(from, to, i / 14); return [R * Math.cos(q), R * Math.sin(q)]; });
    return M([[-w, -h], ...arc(Math.PI + a, 2 * Math.PI - a), [w, -h], [w, h], ...arc(a, Math.PI - a), [-w, h]]);
  };
  const casing = around(2.95, end + 0.7, bore + 0.65);
  const cavity = around(2.3, end, bore);
  kit.plate(outline(casing, cavity), 1.8, alu, meter, 0.9, 0);
  kit.plate(outline(casing), 0.3, alu, meter, 1.95, 0.04);
  kit.face(outline(casing, cavity), cut, meter, -0.01);
  const pistons = piece('zaehler', [0, 0, -5]);
  for (const s of [-1, 1]) {
    kit.box([0.9, 2 * bore - 0.04, 1.6], steel, pistons, [s * METER.head, 0, 0.85], 0.08);
    kit.box([METER.head - 0.9, 0.6, 0.6], steel, pistons, [s * (METER.head + 0.6) * 0.5, 0, 0.85], 0.05);
    kit.box([0.24, 3.7, 0.6], steel, pistons, [s * 0.62, 0, 0.85], 0.05);
  }
  const crank = piece('zaehler', [0, 0, -5]);
  kit.bar('z', 1.85, 0.3, steelDark, crank, [0, 0, 1.55], 40);
  kit.bar('z', 0.46, 1.4, brass, crank, [0, METER.crank, 0.9], 20);
  const disc = piece('scheibe', [0, 0, 3]);
  const slits: P2[][] = Array.from({ length: SLITS }, (_, i) => {
    const a = (i / SLITS) * 2 * Math.PI;
    const d = Math.PI / SLITS / 2;
    return ([[3.4, -d], [4, -d], [4, d], [3.4, d]] as P2[]).map(([r, q]): P2 => [r * Math.cos(a + q), r * Math.sin(a + q)]);
  });
  kit.plate(outline(ring(0, 0, 4.3, 72), ...slits), 0.2, palette.solid('#F3F1E8', 0.5), disc, 2.6, 0);
  kit.box([1, 0.5, 0.1], orange, disc, [0, 2.7 + 0.2, 2.45], 0.03);
  const eye = fixed('lichtauge', [0, 0, 3]);
  const spot = M([[-2.6, 2.6]])[0];
  kit.box([1.5, 1.5, 0.5], black, eye, at(spot[0], spot[1], 2), 0.12);
  kit.box([1.5, 1.5, 0.5], black, eye, at(spot[0] - 0.35, spot[1] + 0.35, 3.2), 0.12);
  const lamp = kit.ball(0.28, palette.solid('#BDF26B', 0.3, 0, { emissive: '#9BE83C', emissiveIntensity: 1 }), eye, at(spot[0], spot[1], 1.72));
  lamp.userData.moves = true;
  tube(bent([[spot[0] - 0.5, spot[1] + 0.6], [-36.6, 0.5], [-36.6, 5]], 2), 0.13, black, eye, 40, 8);

  // --- pipes and hose --------------------------------------------------------------------------------------------------------------------------------------
  const pipes = fixed('rohr', [0, 0, 0]);
  const pipePetrol = fixed('benzin', [0, 0, 0]);
  const lines = PIPES.map((p) => bent(p));
  for (const c of lines) {
    tube(c, 0.85, glassy, pipes, 50);
    tube(c, 0.6, petrol, pipePetrol, 50, 12);
  }
  const hoseLine = new CatmullRomCurve3(HOSE.map(([u, y]) => new Vector3(-u, y, 0)));
  const hose = fixed('schlauch', [0, 0, 0]);
  tube(hoseLine, 1.15, rubber, hose, 110, 20);
  tube(hoseLine, 0.75, petrol, pipePetrol, 110, 12);
  for (const [u, y] of [[-22.6, 1.5], [-13.4, -0.05]] as P2[]) kit.bar('x', 1.5, 1.4, alu, hose, at(u, y), 32);

  // --- nozzle ------------------------------------------------------------------------------------------------------------------------------------------------
  const mouth = ROWS[MOUTH];
  const body: P2[] = soft([[-13, -2], [-13, 2], [-5.4, 2.3], [-4.6, 5.2], [-3.2, 6.2], [8.6, 6.2], [11, 5.6], side(mouth, 2.2), side(mouth, -2.1), [9.4, -0.5], [6.4, -0.9], [6.4, -3.6], [2.4, -3.6], [2.4, -2], [0.4, -2], [0.4, -3], [-2.4, -3], [-2.4, -2]], 0.7);
  const inNozzle = ROWS.slice(0, MOUTH + 1);
  const channel: P2[] = [
    ...inNozzle.map((r) => side(r, r.w)),
    ...[...inNozzle].reverse().map((r) => side(r, -r.w)),
    [1.2, 1.8], [0.05, 1.8], [0.05, 1.05], [0.4, 1.05], [0.4, -1.05], [-12.98, -1.05], [-12.98, 1.05], [-2.05, 1.05], [-2.05, 1.8], [-3.7, 1.8], [-3.7, 5.4], [1.2, 5.4],
  ];
  const P = LEVER.pin;
  const chamber: P2[] = [[2.1, 0.7], [2.1, 2.7], [8.4, 2.7], [10, 3.12], [10.35, 2.85], [8.6, 1.9], [8.6, 0.7], [P + 1.27, 0.7], [P + 1.27, -1.42], [P + 0.98, -1.5], [P + 0.98, -3.58], [P - 0.98, -3.58], [P - 0.98, -1.5], [P - 1.27, -1.42], [P - 1.27, 0.7]];
  const UP: P3 = [0, 11, -3];
  block('pistole', body, [channel, chamber], 2.3, 0.5, grip, UP, 0.35);
  const guard = fixed('pistole', [0, 0, 0]);
  tube(bent([[-12, -1.8], [-12.6, -9.2], [6.2, -9.2], [6.2, -3.4]], 0, 2.4), 0.36, black, guard, 90, 12);
  const throat = fixed('enge', [0, 0, 0]);
  const narrow = ROWS.filter((r) => r.u > 9.3 && r.u < 11.4);
  for (const s of [1, -1]) kit.plate(outline([...narrow.map((r) => side(r, s * r.w)), ...[...narrow].reverse().map((r) => side(r, s * (r.w + 0.28)))]), 2.2, brass, throat, 1.08, 0);
  gutter('auslauf', ROWS.slice(MOUTH - 1), 1.45, 1.14, alu, [0, 0, -7]);

  const lever = piece('hebel', [0, -5, 0]);
  const span = P - LEVER.hand;
  kit.plate(shape(([[-0.8, -0.3], [0.2, 0.5], [6, 0.35], [span - 1, 0.35], [span + 0.5, 0.5], [span + 0.5, -0.5], [span - 1, -0.45], [8, -0.55], [3, -1], [0, -1]] as P2[]).map(([u, y]): P2 => [-u, y])), 2.2, orange, lever, 0, 0.14);
  kit.bar('z', 0.34, 2.8, chrome, lever, [-span, 0, 0], 20);

  const valve = piece('ventil', [0, 0, -6]);
  const foot = leverAt(LEVER.valve, 0, 0) + 0.38 + SLACK;
  kit.turned('y', [[1.82, 0], [1.82, 1.45], [2.1, 1.5], [2.3, 1.2], [2.35, 0.5], [2.6, 0.4], [2.6, 0]], chrome, valve, at(LEVER.valve, 0), 40);
  kit.bar('y', 1.4, 0.16, palette.solid('#2B2B2B', 0.8), valve, at(LEVER.valve, 1.84), 40);
  kit.bar('y', 0.3, 1.9 - foot, chrome, valve, at(LEVER.valve, (1.9 + foot) / 2), 20);
  const valveSpring = piece('ventil', [0, 0, -6]);
  const valveCoil = coil(valveSpring, LEVER.valve, 0.95, 5, 0.12);

  // Pin in front: a hollow stem with balls in its wall. The bolt keeps them apart.
  const pin = piece('stift', [0, -3.4, -4]);
  const pinCut = palette.solid('#D5DBDE', 0.4, 0.3, { side: DoubleSide });
  kit.turned('y', [[-4.4, 0], [-4.4, 0.6], [-3.7, 0.93], [-2.2, 0.93], [-2.2, 0]], alu, pin, [0, 0, 0], 32);
  for (const [a, b] of [[-2.2, -1.44], [-0.56, 0.25]]) kit.halves([[a, 0.46], [a, 0.93], [b, 0.93], [b, 0.46]], alu, pin, null, pinCut, 32, 'y');
  kit.box([0.8, 1, 0.4], alu, pin, [0, -1, 0.68], 0.02);
  const balls = [-1, 1].map((s) => {
    const m = kit.ball(0.42, chrome, pin, [s * 0.8, -1, 0], [1, 1, 1], 20);
    m.userData.moves = true;
    return m;
  });
  const bolt = piece('membran', [0, 0, -5]);
  kit.bar('y', 0.36, 2.9, brass, bolt, at(P, -0.05), 24);
  kit.bar('y', 1.1, 0.16, brass, bolt, at(P, 1.5), 32);
  const skin = piece('membran', [0, 0, -5]);
  const R = 3.22;
  const sheet = kit.turned('y', [...Array.from({ length: 13 }, (_, i): P2 => [1.2, (R * i) / 12]), ...Array.from({ length: 13 }, (_, i): P2 => [1.42, R - (R * i) / 12])], palette.solid('#2FA08C', 0.6, 0, { side: DoubleSide }), skin, at(P + 0.95, 0), 40, -Math.PI / 2, Math.PI);
  // Oval, so that it fits into the slim body.
  sheet.scale.z = 0.64;
  sheet.userData.moves = true;
  const COLS = 40;
  const edge = kit.loft([1.2, 1.42].map((y) => Array.from({ length: COLS + 1 }, (_, i): P3 => [R - (2 * R * i) / COLS, y, -0.02])), palette.solid('#3CB8A2', 0.6, 0, { side: DoubleSide }), skin);
  edge.position.set(...at(P + 0.95, 0));
  edge.userData.moves = true;
  const edgeRest = Float32Array.from(edge.geometry.attributes.position.array);
  const sheetRest = Float32Array.from(sheet.geometry.attributes.position.array);
  const membraneCoil = coil(piece('membran', [0, 0, -5]), P, 0.75, 3, 0.09);
  const membraneSpring = membraneCoil.parent as Group;

  // Thin tube from the room above the membrane to the hole near the tip.
  const straw = fixed('luftrohr', [0, 0, 0]);
  const inside = ROWS.slice(MOUTH, HOLE + 1).map((r) => side(r, -0.8));
  const hole = side(ROWS[HOLE], -1.55);
  const strawLine = new CatmullRomCurve3(([[8.2, 2], [9.4, 1.85], [10.5, 1.45], ...inside.filter((_, i) => i % 6 === 2), inside[inside.length - 1]] as P2[]).map(([u, y]) => new Vector3(-u, y, -0.12)));
  const strawGlass = tube(strawLine, 0.3, palette.solid('#E8F4F6', 0.15, 0, { transparent: true, opacity: 0.55, depthWrite: false, clearcoat: 1 }), straw, 70, 10);
  strawGlass.userData.moves = true;
  strawGlass.renderOrder = 7;
  const tip = fixed('loch', [0, 0, 0]);
  const inner = side(ROWS[HOLE], -0.75);
  kit.rod([-inner[0], inner[1], -0.12], [-hole[0], hole[1], -0.12], 0.34, brass, tip, 18);
  kit.rod([-hole[0], hole[1], -0.12], [-side(ROWS[HOLE], -1.6)[0], side(ROWS[HOLE], -1.6)[1], -0.12], 0.2, black, tip, 14);
  const clay = piece('knete', [0, 0, 0]);
  clay.userData.moves = true;
  kit.ball(0.72, palette.solid('#B06AB3', 0.8), clay, [0, 0, 0], [1, 0.9, 1], 24);

  // --- car -----------------------------------------------------------------------------------------------------------------------------------------------------
  const AWAY: P3 = [-10, 0, -4];
  const collar = NECK[0];
  const [low, high] = [side(collar, -NECK_R - 0.5), side(collar, NECK_R + 0.5)];
  const sheetLine = (points: P2[]): P2[] => {
    const back = points.map(([u, y], i): P2 => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [u + (0.45 * (b[1] - a[1])) / l, y - (0.45 * (b[0] - a[0])) / l];
    });
    return [...points, ...back.reverse()];
  };
  const flank: P2[] = [[11.6, -24.2], [10.6, -20], [10.2, -14], [10.4, -9], [11.1, -5.9], low];
  const roof: P2[] = [high, [19.6, 0.5], [22.6, 1.6], [25.6, 2.1], [28.2, 2.2]];
  const carFar = fixed('auto', [0, 0, 0]);
  const carNear = fixed('auto', AWAY);
  for (const [g, s] of [[carFar, 1], [carNear, -1]] as const) {
    for (const l of [flank, roof]) kit.plate(outline(sheetLine(l)), 8, paint, g, s * 4, 0.05);
    kit.plate(outline(sheetLine([low, high])), 5, paint, g, s * 5.5, 0.05);
  }
  for (const l of [flank, roof]) kit.face(outline(sheetLine(l)), cut, carFar, -0.01);
  kit.lid(carNear, [0, 0, -9]);
  const [rimFar, rimNear] = [piece('stutzen', [0, 0, 0]), piece('stutzen', AWAY)];
  kit.halves([[-0.3, NECK_R], [-0.3, 3.3], [0.1, 3.8], [0.5, 3.6], [0.5, NECK_R + 0.1]], black, rimFar, rimNear, cut, 40, 'y');
  kit.lid(rimNear, [0, 0, -9]);
  gutter('stutzen', NECK, NECK_R + 0.32, NECK_R, plastic, AWAY);
  const { floor, top: lid } = HEIGHT;
  const tankHole: P2[] = [[BOX.left, floor], [BOX.right, floor], [BOX.right, lid], [24.3, lid], [24.3, lid + 0.68], [19.3, lid + 0.68], [19.3, lid], [BOX.left, lid]];
  block('tank', [[BOX.left - 0.7, floor - 0.7], [BOX.right + 0.7, floor - 0.7], [BOX.right + 0.7, lid + 0.7], [BOX.left - 0.7, lid + 0.7]], [tankHole], BOX.deep, 0.5, plastic, AWAY, 0.3);
  const feet = fixed('boden', [0, 0, 0]);
  kit.box([20.5, 0.8, 17], palette.solid('#8E979A', 0.8), feet, at(19.4, FLOOR - 0.4), 0.2);
  for (const u of [14.5, 25.3]) kit.box([1.4, 1.4, 8], dark, feet, at(u, FLOOR + 0.6, 0), 0.1);

  kit.bake();

  // --- petrol that moves ----------------------------------------------------------------------------------------------------------------------------------------
  const live = <T extends Mesh>(m: T, order = 3): T => {
    m.userData.moves = true;
    m.castShadow = false;
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  };
  const fluid = fixed('benzin', [0, 0, 0]);
  const Z = -0.03;
  // Always full: up to the narrow place.
  const full = [...ROWS.slice(0, THROAT + 1).map((r) => side(r, r.w)), ...ROWS.slice(0, THROAT + 1).reverse().map((r) => side(r, -r.w)), [1.2, 1.8], [0.05, 1.8], [0.05, 1.05], [0.4, 1.05], [0.4, -1.05], [-13, -1.05], [-13, 1.05], [-2.05, 1.05], [-2.05, 1.8], [-3.7, 1.8], [-3.7, 5.4], [1.2, 5.4]] as P2[];
  const steady = live(new Mesh(new ShapeGeometry(outline(full)), petrol));
  steady.position.z = 0.03;
  fluid.add(steady);
  const strip = (rows: P2[][]): Mesh => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(rows.flatMap(([a, b]) => [-a[0], a[1], 0, -b[0], b[1], 0])), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(rows.flatMap(() => [0, 0, -1, 0, 0, -1])), 3));
    g.setIndex(rows.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]));
    return live(new Mesh(g, petrol));
  };
  const spoutRows = ROWS.slice(THROAT);
  const inSpout = strip(spoutRows.map((r) => [side(r, r.w * 0.99), side(r, -r.w * 0.99)]));
  inSpout.position.z = 0.06;
  const last = ROWS[ROWS.length - 1];
  const fallLine = new CatmullRomCurve3(([[last.u, last.y], [19.6, -9.6], [21, -12], [21.6, -15], [21.8, -19], [21.8, floor]] as P2[]).map(([u, y]) => new Vector3(u, y, 0)));
  const fallRows = fallLine.getSpacedPoints(60).map((p, i): Row => {
    const t = fallLine.getTangentAt(i / 60);
    return { u: p.x, y: p.y, n: [-t.y, t.x], w: mix(1, 0.6, smooth(0, 0.4, i / 60)) };
  });
  const fall = strip(fallRows.map((r) => [side(r, r.w), side(r, -r.w)]));
  fall.position.z = 0.4;
  const pool = live(new Mesh(new BufferGeometry(), petrolThin), 4);
  pool.position.z = Z;
  const surface = live(new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), petrolThin), 4);
  fluid.add(inSpout, fall, pool, surface);
  const vessel: P2[] = [[BOX.left, floor], [BOX.right, floor], [BOX.right, lid], [24.3, lid], ...[...NECK].reverse().map((r) => side(r, NECK_R)).filter((p) => p[1] > lid + 0.2), ...NECK.map((r) => side(r, -NECK_R)).filter((p) => p[1] > lid + 0.2), [19.3, lid], [BOX.left, lid]];
  let drawn = NaN;
  const redraw = (level: number): void => {
    if (Math.abs(level - drawn) < 0.004) return;
    drawn = level;
    const wet: P2[] = [];
    vessel.forEach((p, i) => {
      const q = vessel[(i + 1) % vessel.length];
      if (p[1] <= level) wet.push(p);
      if (p[1] <= level !== q[1] <= level) wet.push([mix(p[0], q[0], (level - p[1]) / (q[1] - p[1])), level]);
    });
    pool.geometry.dispose();
    pool.geometry = wet.length > 2 ? new ShapeGeometry(outline(wet)) : new BufferGeometry();
    const h = Math.min(level, lid);
    surface.visible = level < lid - 0.02;
    surface.position.set(-(BOX.left + BOX.right) / 2, h, BOX.deep / 2);
    surface.scale.set(BOX.right - BOX.left, 1, BOX.deep);
  };
  const m4 = new Matrix4();
  const COUNT = 90;
  const beads = live(new InstancedMesh(new SphereGeometry(0.2, 10, 8), palette.solid('#FFF3C9', 0.2, 0, { emissive: '#FFE79A', emissiveIntensity: 0.5 }), COUNT), 6);
  fluid.add(beads);
  const wind = fixed('luft', [0, 0, 0]);
  const puffs = live(new InstancedMesh(new SphereGeometry(0.2, 10, 8), palette.solid('#FFFFFF', 0.5, 0, { emissive: '#FFFFFF', emissiveIntensity: 0.6 }), 16), 8);
  wind.add(puffs);
  const cylinders = [-1, 1].map(() => {
    const m = live(new Mesh(new BoxGeometry(1, 2 * bore - 0.02, 1.5), petrol));
    fluid.add(m);
    return m;
  });
  /** Everything the petrol runs along, as one line for the beads. */
  const ways: { line: Curve<Vector3>; n: number; z: number }[] = [
    ...lines.map((line, i) => ({ line, n: [5, 7, 5][i], z: -0.62 })),
    { line: hoseLine as Curve<Vector3>, n: 18, z: -0.75 },
    { line: new CatmullRomCurve3(INSIDE.map(([u, y]) => new Vector3(-u, y, 0))), n: 12, z: 0 },
    { line: new CatmullRomCurve3(ROWS.filter((_, i) => i % 6 === 0).map((r) => new Vector3(-r.u, r.y, 0))), n: 12, z: 0 },
  ];
  /** From here on the nozzle runs empty when the valve is shut. */
  const dry = THROAT / 90 - 0.02;
  const lengths = ways.map((w) => w.line.getLength());
  const v3 = new Vector3();
  // Digits.
  const digits = fixed('anzeige', [0, 4, 0]);
  const shine = palette.solid('#F6EFD9', 0.5, 0, { emissive: '#F6EFD9', emissiveIntensity: 0.6 });
  const number = live(new InstancedMesh(new BoxGeometry(1, 1, 0.12), shine, 4 * 7));
  const comma = live(new Mesh(new BoxGeometry(0.42, 0.9, 0.12), shine));
  comma.position.set(...at(-30.5, 8, -5.8));
  digits.add(number, comma);
  let shown = '';
  const write = (text: string): void => {
    if (text === shown) return;
    shown = text;
    [...text.replace('.', '')].forEach((digit, k) => {
      const [h, w, d] = [3.6, 2, 0.46];
      const [x, y] = [30.5 - [-5.2, -2.1, 2.1, 5.2][k], 8.2];
      const on = digit === ' ' ? '0000000' : STROKES[Number(digit)];
      const places: [number, number, boolean][] = [[0, h, true], [-w / 2, h * 0.75, false], [-w / 2, h * 0.25, false], [0, 0, true], [w / 2, h * 0.25, false], [w / 2, h * 0.75, false], [0, h / 2, true]];
      places.forEach(([px, py, flat], i) => {
        if (on[i] === '1') m4.makeScale(flat ? w - d * 0.5 : d, flat ? d : h / 2 - d * 0.5, 1).setPosition(x + px, y + py, -5.8);
        else m4.makeScale(0, 0, 0);
        number.setMatrixAt(k * 7 + i, m4);
      });
    });
    number.instanceMatrix.needsUpdate = true;
  };

  const start = new Station();
  let state = start;
  let rider: Station | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;
  let running = false;

  function arrange(): void {
    const s = state;
    for (const g of still) kit.put(g, 0, 0);
    const tilt = Math.atan2(collar.n[1], collar.n[0]);
    for (const g of [rimFar, rimNear]) kit.put(g, -collar.u, collar.y, 0, -tilt);

    // Column.
    const turn = 2 * Math.PI * s.turned;
    kit.put(rotor, -PUMP.u, PUMP.y - PUMP.off, 0, turn);
    vanes.forEach((v, i) => {
      const a = turn + (i / 6) * 2 * Math.PI;
      const o = PUMP.off * Math.sin(a);
      const reach = o + Math.sqrt(o * o + PUMP.r ** 2 - PUMP.off ** 2) - 0.03;
      const b = (i / 6) * 2 * Math.PI;
      v.position.set((reach - 0.65) * Math.cos(b), (reach - 0.65) * Math.sin(b), 1.02);
      v.rotation.z = b;
    });
    const angle = (2 * Math.PI * s.through) / 0.5;
    const shift = pistonAt(s.through) * METER.crank;
    kit.put(pistons, -METER.u - shift, METER.y);
    for (const g of [crank, disc]) kit.put(g, -METER.u, METER.y, 0, angle);
    cylinders.forEach((m, i) => {
      const sign = i ? 1 : -1;
      const inner = sign * (METER.head + 0.45) - shift;
      const wide = Math.max(0.02, METER.end - sign * inner);
      m.position.set(-METER.u + sign * METER.end - (sign * wide) / 2, METER.y, 0.85);
      m.scale.x = wide;
      m.visible = phases.apart < 0.05;
    });
    lamp.visible = Math.floor(s.through * 100) % 2 === 0;
    write(reading(s.litres % 100));

    // Nozzle.
    const a = leverAt(LEVER.hand, s.hand, s.drop);
    const b = leverAt(P, s.hand, s.drop);
    kit.put(lever, -LEVER.hand, a, 0, -Math.asin((b - a) / span));
    const { lift } = s;
    kit.put(valve, 0, lift);
    kit.put(valveSpring, 0, 2.35 + lift);
    valveCoil.scale.y = 5.3 - 2.35 - lift;
    kit.put(pin, -P, -LEVER.drop * s.drop);
    const slip = Math.max(s.membrane, s.drop);
    balls.forEach((m, i) => (m.position.x = (i ? 1 : -1) * mix(0.8, 0.5, smooth(0.7, 1, slip))));
    const rise = 0.95 * s.membrane;
    kit.put(bolt, 0, rise);
    kit.put(skin, 0, 0);
    for (const [mesh, rest] of [[sheet, sheetRest], [edge, edgeRest]] as const) {
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        // The hill lies over the bolt, which is not in the middle of the sheet.
        const [x, z] = [rest[3 * i], rest[3 * i + 2]];
        const r = Math.hypot(x, z) / R;
        const d = Math.hypot(x - 0.95, z) / R;
        pos.setY(i, rest[3 * i + 1] + rise * smooth(0, 0.35, 1 - r) * (1 - smooth(0.35, 1, d) * 0.7));
      }
      pos.needsUpdate = true;
    }
    kit.put(membraneSpring, 0, 1.55 + rise);
    membraneCoil.scale.y = 2.66 - 1.55 - rise;
    clay.visible = s.clogged;
    kit.put(clay, -side(ROWS[HOLE], -1.85)[0], side(ROWS[HOLE], -1.85)[1], -0.2);

    // Petrol.
    const whole = phases.apart < 0.05;
    fluid.visible = wind.visible = whole;
    const level = levelAt(s.tank);
    redraw(level);
    const n = spoutRows.length - 1;
    const [from, to] = [Math.round(s.tail * n), Math.round(s.head * n)];
    inSpout.visible = to > from;
    inSpout.geometry.setDrawRange(6 * from, 6 * (to - from));
    let drops = 0;
    while (drops < 60 && fallRows[drops + 1].y > level) drops++;
    fall.visible = s.head === 1 && s.tail < 1 && drops > 0;
    const gone = Math.round(s.tail * drops);
    fall.geometry.setDrawRange(6 * gone, 6 * (drops - gone));
    // Beads swim along, slower than real petrol would.
    let k = 0;
    ways.forEach(({ line, n: many, z }, w) => {
      for (let i = 0; i < many; i++) {
        const u = (i / many + (s.through * 42) / lengths[w]) % 1;
        if (w === 5 && u > dry && (u - dry > s.head * (1 - dry) || u - dry < s.tail * (1 - dry) || s.head === 0)) continue;
        line.getPointAt(u, v3);
        beads.setMatrixAt(k++, m4.makeTranslation(v3.x, v3.y + 0.3 * Math.sin(i * 2.4), z));
      }
    });
    beads.count = k;
    beads.instanceMatrix.needsUpdate = true;
    // Air on its way up the thin tube, only while the hole is free.
    k = 0;
    if (!s.covered && s.flow > 0)
      for (let i = 0; i < 14; i++) {
        const u = (i / 14 + s.air * 1.3) % 1;
        strawLine.getPointAt(1 - u, v3);
        puffs.setMatrixAt(k++, m4.makeTranslation(v3.x, v3.y, -0.3));
      }
    puffs.count = k;
    puffs.instanceMatrix.needsUpdate = true;
    kit.setPhases(phases);
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    state.step(dt);
    const calm = state.calm;
    if (calm && rested) return false;
    rested = calm;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride: with the petrol, from below the street into the car -----------------------------------------------------------------------------------------
  const flat = (points: Vector3[]): P2[] => points.map((p) => [-p.x, p.y]);
  const course: [number, P2[]][] = [
    [0, flat(lines[0].getPoints(12))],
    [0.1, [[PUMP.u - 2.2, PUMP.y], [PUMP.u - 1.5, PUMP.y + 1.5], [PUMP.u, PUMP.y + 2], [PUMP.u + 1.5, PUMP.y + 1.5], [PUMP.u + 2.2, PUMP.y]]],
    [0.17, flat(lines[1].getPoints(16))],
    [0.27, [[METER.u, METER.y - 2.2], [METER.u - 3.9, METER.y], [METER.u - 4.4, METER.y], [METER.u, METER.y + 2.2]]],
    [0.34, flat(lines[2].getPoints(12))],
    [0.4, flat(hoseLine.getPoints(40))],
    [0.54, [...INSIDE]],
    [0.66, ROWS.slice(0, THROAT + 1).map((r) => [r.u, r.y] as P2)],
    [0.74, ROWS.slice(THROAT).map((r) => [r.u, r.y] as P2)],
    [0.87, fallLine.getPoints(30).filter((p) => p.y > -17.5).map((p) => [p.x, p.y] as P2)],
    [1, [[22, -18]]],
  ];
  function pathAt(s: number, out: Vector3): Vector3 {
    let i = 0;
    while (i < course.length - 2 && s > course[i + 1][0]) i++;
    const [[a, points], [b]] = [course[i], course[i + 1]];
    const f = clamp((s - a) / (b - a)) * (points.length - 1);
    const j = Math.min(points.length - 2, Math.floor(f));
    return out.set(-mix(points[j][0], points[j + 1][0], f - j), mix(points[j][1], points[j + 1][1], f - j) - FLOOR, -1.3).multiplyScalar(SCALE);
  }

  const U = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [-1.2, 1.5, -8],
      target: [U(3.6), U(19.5), 0],
      size: [U(72), U(41)],
      apartZoom: 0.3,
      apartShift: [U(2), U(2), 0],
    },
    footprint: [U(38), U(10)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      running = value;
      if (!value) state.hand = 0;
      rested = false;
    },
    input(control, value) {
      if (control === 'hebel') state.hand = clamp(value);
      if (control === 'tank') {
        state.tank = mix(4, TANK.full, clamp(value));
        state.litres = 0;
      }
      rested = false;
    },
    value: (control) => (control === 'tank' ? clamp((state.tank - 4) / (TANK.full - 4)) : state.hand),
    step,
    setExperiment(value) {
      state.clogged = value;
      state.hand = value ? 1 : 0;
      rested = false;
    },
    sound: () => ({ tones: [], hiss: 0, knock: { count: state.clicks, hz: 1500, power: running && riding === null ? 0.9 : 0 } }),
    pathAt: (s, out) => pathAt(clamp(s), out),
    ride(s) {
      if (s === null) state = start;
      else {
        state = rider ??= new Station();
        state.hand = 1;
        state.head = 1;
        state.flow = 0.6;
        state.tank = 24 + 4 * s;
        state.litres = 8 + 6 * s;
        state.through = 8 + 6 * s;
        state.turned = 9 * s;
        state.air = 5 * s;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
