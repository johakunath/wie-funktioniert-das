import { CatmullRomCurve3, DoubleSide, InstancedMesh, Matrix4, Mesh, SphereGeometry, TubeGeometry, Vector3, type Curve, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { Pump, TYRE, WHEEL, sinkAt, stroke } from './motion';

const SCALE = 0.066;
/** Places are written the way they look on the screen: right is plus. The scene has it the other way round. */
const at = (u: number, y: number, z = 0): P3 => [-u, y, z];
/** Cylinder: middle, bottom of the room, radius inside, stroke as drawn. */
const CYL = { u: -14, y: 9, r: 4.2, wall: 0.5, stroke: 20 };
const TOP = CYL.y + CYL.stroke + 3.4;
/** Channel in the foot behind the valve. */
const DUCT = { y: 3.6, r: 0.9 };
const HUB = { u: 19, y: WHEEL.outer };
const MID = WHEEL.outer - WHEEL.tube;
const WALL = 0.7;
/** Air: this much is one dot (litres at 1 bar). */
const DOT = 0.0085;
const MAX = { tyre: 640, pump: 70 };

/** Bicycle pump with a small wheel, cut in two. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  const piece = kit.piece.bind(kit);
  const still: Group[] = [];
  const fixed = (part: string | null, apart: P3 = [0, 0, 0]): Group => {
    const g = piece(part, apart);
    still.push(g);
    return g;
  };
  const paint = palette.shell('#D9E0E2', 0.3, 0.6);
  const cast = palette.shell('#2C6E6B', 0.4, 0, { clearcoat: 0.8 });
  const gum = palette.shell('#2A2E31', 0.85);
  const hoseSkin = palette.early(palette.shell('#24292C', 0.6));
  const wood = palette.solid('#C08A52', 0.6);
  const orange = palette.solid('#E9782E', 0.5);
  const rimMetal = palette.solid('#C4CBCE', 0.3, 0.7);
  const pale = palette.solid('#F2EFE6', 0.5);
  const leather = palette.solid('#A9683A', 0.7);
  const frame = palette.solid('#E3A93B', 0.3, 0, { clearcoat: 1 });

  /** Round hollow part around the cylinder's axis, cut in two. */
  const round = (part: string, profile: P2[], material: MeshPhysicalMaterial, apart: P3, segments = 48): void => {
    const [far, near] = [piece(part), piece(part, apart)];
    kit.halves(profile, material, far, near, cut, segments, 'y');
    kit.lid(near, [0, 0, -9]);
    axis.push(far, near);
  };
  const axis: Group[] = [];
  const { r, wall, y: low } = CYL;
  const AWAY: P3 = [13, 0, -3];
  round('zylinder', [[low - 0.2, r], [low - 0.2, r + wall], [TOP, r + wall], [TOP, r]], paint, AWAY);
  round('deckel', [[TOP - 1.4, r + wall], [TOP - 1.4, r + wall + 0.5], [TOP + 0.9, r + wall + 0.5], [TOP + 1.3, r], [TOP + 1.3, 1.3], [TOP + 0.3, 1.3], [TOP + 0.3, r + wall]], cast, [13, 1, -3]);
  // Dark lining, so that the dots can be seen.
  const lining = piece('zylinder');
  kit.halves([[low, r - 0.06], [low, r - 0.01], [TOP - 0.1, r - 0.01], [TOP - 0.1, r - 0.06]], palette.shell('#42535A', 0.6), lining, null, null, 48, 'y');
  axis.push(lining);
  // Foot: a turned bell with the valve room, and a wide plate to stand on.
  const outer: P2[] = [[1, 0], [1, 6.4], [1.8, 6.1], [3.4, 5], [6.4, 4.9], [low - 0.6, 5.5], [low + 0.6, 5.5], [low + 0.6, r + wall], [low - 0.2, r + wall], [low - 0.2, 1.1], [7.5, 1.1], [7.5, 3.4], [DUCT.y - DUCT.r, 3.4], [DUCT.y - DUCT.r, 0]];
  round('fuss', outer, cast, AWAY, 56);
  const plate = fixed('fuss');
  kit.box([22, 1, 11], black, plate, at(CYL.u, 0.5), 0.45);
  for (const s of [-1, 1]) kit.box([4, 0.3, 9], palette.solid('#4A5357', 0.9), plate, at(CYL.u + s * 8.4, 1.1), 0.12);
  // Exit to the right.
  const [exit, exitNear] = [fixed('fuss'), fixed('fuss', AWAY)];
  kit.halves([[-(CYL.u + 9), DUCT.r], [-(CYL.u + 9), 1.6], [-(CYL.u + 4.6), 1.6], [-(CYL.u + 4.6), DUCT.r]], cast, exit, exitNear, cut, 28, 'x');
  kit.lid(exitNear, [0, 0, -9]);
  for (const g of [exit, exitNear]) g.userData.lift = DUCT.y;

  // Valve: a small plate that a spring presses up against the hole.
  const valve = piece('ventil', [0, 0, -9]);
  kit.bar('y', 2.2, 0.4, orange, valve, [0, 0, 0], 40);
  kit.bar('y', 0.7, 0.5, orange, valve, [0, 0.3, 0], 28);
  const springOf = (part: string, radius: number, turns: number, thick: number): [Group, Mesh] => {
    const g = piece(part, [0, 0, -9]);
    const m = kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: turns * 12 + 1 }, (_, i) => new Vector3(radius * Math.cos((i / 6) * Math.PI), i / (turns * 12), radius * Math.sin((i / 6) * Math.PI)))), turns * 18, thick, 7), steel, g);
    m.userData.moves = true;
    return [g, m];
  };
  const [springAt, spring] = springOf('ventil', 1.4, 4, 0.16);

  // Piston with a cup of leather: pressed against the wall when pushed, loose when pulled.
  const piston = piece('kolben', [0, 0, -8]);
  kit.halves([[0.5, 0], [0.5, 1.6], [1.5, 1.6], [1.5, r - 0.45], [2.3, r - 0.45], [2.3, 0]], orange, piston, null, cut, 40, 'y');
  const cup = (lip: number): Group => {
    const g = piece('manschette', [0, 0, -8]);
    kit.halves([[0.9, 1.6], [1.45, 1.6], [1.45, r - 0.5], [1.1, lip], [0, lip], [0, lip - 0.4], [0.85, r - 0.95]], leather, g, null, palette.solid('#C98A57', 0.8, 0, { side: DoubleSide }), 40, 'y');
    return g;
  };
  const [tight, loose] = [cup(r - 0.03), cup(r - 0.62)];
  const rod = piece('stange', [0, 0, -8]);
  kit.bar('y', 0.75, TOP - CYL.y + 1, chrome, rod, [0, 2.2 + (TOP - CYL.y + 1) / 2, 0], 28);
  const grip = piece('griff', [0, 4, 0]);
  const high = TOP - CYL.y + 3.8;
  kit.bar('y', 1.3, 2.4, cast, grip, [0, high - 0.9, 0], 32);
  kit.turned('x', [[-9, 0], [-9, 1], [-8.4, 1.5], [-6, 1.55], [-3, 1.25], [0, 1.35], [3, 1.25], [6, 1.55], [8.4, 1.5], [9, 1], [9, 0]], wood, grip, [0, high, 0], 32);

  // Dial: shows how hard the air in the hose presses.
  const dial = fixed('anzeige', [0, 0, -10]);
  const D: P3 = at(CYL.u - 7.6, 5, -3.4);
  kit.bar('z', 3.1, 1.6, black, dial, D, 48);
  kit.bar('z', 2.7, 0.1, pale, dial, [D[0], D[1], D[2] - 0.82], 48);
  const swing = (bar: number): number => mix(-2.2, 2.2, clamp(bar / 4));
  const arc = (from: number, to: number, a: number, b: number, material: MeshPhysicalMaterial, z: number): void => {
    const dir = (q: number, len: number): P2 => [D[0] - len * Math.sin(q), D[1] + len * Math.cos(q)];
    const steps = Array.from({ length: 13 }, (_, i) => mix(from, to, i / 12));
    kit.plate(shape([...steps.map((q) => dir(q, b)), ...steps.reverse().map((q) => dir(q, a))]), 0.08, material, dial, z, 0);
  };
  arc(swing(1.6), swing(3), 1.75, 2.45, palette.solid('#5BA862', 0.6), D[2] - 0.9);
  for (let i = 0; i <= 8; i++) arc(swing(i / 2) - 0.035, swing(i / 2) + 0.035, i % 2 ? 2.1 : 1.8, 2.5, black, D[2] - 0.95);
  const needle = piece('anzeige', [0, 0, -10]);
  kit.plate(shape([[-0.14, -0.6], [0.14, -0.6], [0.05, 2.2], [-0.05, 2.2]]), 0.12, orange, needle, 0, 0);
  kit.bar('z', 0.35, 0.3, black, needle, [0, 0, 0], 20);

  // --- wheel -----------------------------------------------------------------------------------------------------------------------------------------------
  const rolling: Group[] = [];
  const wheel = (part: string, apart: P3 = [0, 0, 0]): Group => {
    const g = piece(part, apart);
    rolling.push(g);
    return g;
  };
  const inner = MID - WHEEL.tube;
  const rim = wheel('felge');
  kit.turned('z', [[-2.3, inner + 0.9], [-1.9, inner + 0.9], [-1.5, inner + 0.1], [1.5, inner + 0.1], [1.9, inner + 0.9], [2.3, inner + 0.9], [2.1, inner - 0.5], [1, inner - 1], [-1, inner - 1], [-2.1, inner - 0.5]], rimMetal, rim, [0, 0, 0], 72);
  const spokes = wheel('speichen');
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * 2 * Math.PI;
    const b = a + (i % 4 < 2 ? 0.45 : -0.45);
    const z = i % 2 ? 1.7 : -1.7;
    kit.rod([1.3 * Math.cos(b), 1.3 * Math.sin(b), z], [(inner - 0.9) * Math.cos(a), (inner - 0.9) * Math.sin(a), z * 0.2], 0.11, chrome, spokes, 6);
  }
  kit.bar('z', 1, 4.4, steel, spokes, [0, 0, 0], 28);
  for (const s of [-1, 1]) kit.bar('z', 1.6, 0.35, steel, spokes, [0, 0, s * 1.7], 28);
  kit.bar('z', 0.5, 8.4, chrome, spokes, [0, 0, 0], 18);
  // Front of a small bicycle: fork, bars.
  const [fork, forkNear] = [wheel('rad'), wheel('rad', [-9, 0, -6])];
  for (const [g, s] of [[fork, 1], [forkNear, -1]] as const) {
    kit.rod([0, 0, s * 4.4], [2, WHEEL.outer + 3, s * 4.4], 0.75, frame, g, 18, 0.95);
    kit.bar('z', 1.1, 0.7, frame, g, [0, 0, s * 4.4], 24);
    kit.rod([2, WHEEL.outer + 3, s * 4.8], [2, WHEEL.outer + 3, 0], 1, frame, g, 18);
  }
  kit.lid(forkNear, [0, 0, -9]);
  kit.rod([2, WHEEL.outer + 3, 0], [3.6, WHEEL.outer + 19, 0], 1.1, frame, fork, 24);
  kit.rod([2.3, WHEEL.outer + 6, 0], [3.3, WHEEL.outer + 16, 0], 1.5, frame, fork, 24);
  kit.bar('z', 0.7, 26, chrome, fork, [3.6, WHEEL.outer + 19, 0], 20);
  for (const s of [-1, 1]) kit.bar('z', 1.1, 6, black, fork, [3.6, WHEEL.outer + 19, s * 11], 24);

  // Tyre: a ring that the ground presses flat. Its points are worked out anew when the pressure changes.
  const AROUND = 96;
  const ACROSS = 16;
  const tyreFar = wheel('reifen');
  const tyreNear = wheel('reifen', [-13, 0, -5]);
  interface Skin {
    mesh: Mesh;
    rest: Float32Array;
    wall: number;
  }
  const skins: Skin[] = [];
  for (const [g, s] of [[tyreFar, 1], [tyreNear, -1]] as const)
    for (const inside of [0, WALL]) {
      const rows = Array.from({ length: AROUND + 1 }, (_, i) => {
        const a = (i / AROUND) * 2 * Math.PI;
        return Array.from({ length: ACROSS + 1 }, (_, j): P3 => {
          const b = (j / ACROSS) * Math.PI;
          const q = WHEEL.tube - inside;
          const R = MID + q * Math.cos(b);
          return [R * Math.cos(a), R * Math.sin(a), s * q * Math.sin(b)];
        });
      });
      const mesh = kit.loft(rows, gum, g, (s > 0) !== (inside > 0));
      mesh.userData.moves = true;
      mesh.frustumCulled = false;
      skins.push({ mesh, rest: Float32Array.from(mesh.geometry.attributes.position.array), wall: inside });
    }
  // Cut faces of the ring: outer and inner wall.
  const face = (a: number, b: number, inset: number, z = -0.02): void => {
    const mesh = kit.loft(Array.from({ length: AROUND + 1 }, (_, i) => [a, b].map((R): P3 => [R * Math.cos((i / AROUND) * 2 * Math.PI), R * Math.sin((i / AROUND) * 2 * Math.PI), z])), cut, tyreFar);
    mesh.userData.moves = true;
    mesh.frustumCulled = false;
    skins.push({ mesh, rest: Float32Array.from(mesh.geometry.attributes.position.array), wall: inset });
  };
  face(WHEEL.outer, WHEEL.outer - WALL, -1);
  face(inner + WALL, inner, 0);
  kit.lid(tyreNear, [0, 0, -9]);
  let sunk = NaN;
  const press = (sink: number): void => {
    if (Math.abs(sink - sunk) < 0.003) return;
    sunk = sink;
    const ground = -WHEEL.outer + sink;
    for (const { mesh, rest, wall: w } of skins) {
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const [x, y, z] = [rest[3 * i], rest[3 * i + 1], rest[3 * i + 2]];
        const R = Math.hypot(x, y);
        // The cut face of the outer wall keeps its thickness.
        const thick = w === -1 ? (R < WHEEL.outer - 0.01 ? WALL : 0) : w;
        const deep = Math.max(0, ground + thick - y);
        // What is pressed up at the bottom goes out to the sides.
        const near = clamp(1 - (y - ground) / 7) * clamp(sink / 2) * clamp(-y / 8);
        pos.setXYZ(i, x, y + deep, z * (1 + 0.28 * near));
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  };

  // Valve of the tyre, pointing to the hub, and the head of the pump on it.
  const stem = wheel('reifenventil');
  const stemAt = inner;
  kit.turned('x', [[stemAt - 4.2, 0.42], [stemAt - 4.2, 0.7], [stemAt - 0.6, 0.7], [stemAt - 0.4, 1.2], [stemAt + WALL, 1.2], [stemAt + WALL, 0.42]], palette.solid('#C9A24C', 0.35, 0.6), stem, [0, 0, 0], 24, 0, Math.PI * 2);
  const nozzle = wheel('kopf', [0, 3, -5]);
  kit.turned('x', [[stemAt - 7, 0], [stemAt - 7, 1.1], [stemAt - 6.6, 1.35], [stemAt - 3, 1.35], [stemAt - 2.7, 1.1], [stemAt - 2.7, 0]], orange, nozzle, [0, 0, 0], 32);
  kit.box([0.8, 3.4, 1], black, nozzle, [stemAt - 5.6, 1.6, 0], 0.2);

  // Hose from the foot to the valve: in front of the tyre, because the valve looks inwards.
  const HOSE: P3[] = [at(CYL.u + 8.8, DUCT.y), at(CYL.u + 11.5, DUCT.y, -0.6), at(-0.5, 6, -4), at(1, 11, -7), at(4.5, 14.5, -8), at(9, 14.8, -8), at(14, 14.6, -7), at(16.6, 16, -4), at(16.4, HUB.y, -1.4), at(HUB.u - stemAt + 6.9, HUB.y, 0)];
  const hoseLine = new CatmullRomCurve3(HOSE.map((p) => new Vector3(...p)));
  const hose = fixed('schlauch');
  const tube = (): TubeGeometry => new TubeGeometry(hoseLine, 120, 0.85, 16);
  const hoseMesh = kit.add(tube(), hoseSkin, hose);
  hoseMesh.userData.moves = true;
  let hoseSink = 0;
  /** The end of the hose hangs on the valve, and that goes down with a flat tyre. */
  const hang = (sink: number): void => {
    if (sink === hoseSink) return;
    hoseSink = sink;
    for (const [back, share] of [[1, 1], [2, 1], [3, 0.6]]) hoseLine.points[HOSE.length - back].y = HOSE[HOSE.length - back][1] - sink * share;
    hoseLine.updateArcLengths();
    const next = tube();
    for (const name of ['position', 'normal']) {
      const to = hoseMesh.geometry.getAttribute(name);
      (to.array as Float32Array).set(next.getAttribute(name).array);
      to.needsUpdate = true;
    }
    hoseMesh.geometry.computeBoundingSphere();
    next.dispose();
  };
  // Clothes peg that shuts the hose.
  const peg = piece('klammer', [0, 0, -3]);
  for (const s of [-1, 1]) {
    kit.box([6.4, 0.8, 1.6], wood, peg, [1, s * 0.75, 0], 0.2, [0, 0, s * 0.09]);
    kit.box([1.6, 0.5, 1.6], wood, peg, [-1.6, s * 0.55, 0], 0.15);
  }
  kit.bar('z', 0.65, 1.9, steel, peg, [1.2, 0, 0], 20);

  const floor = fixed('boden');
  kit.box([66, 0.6, 26], palette.solid('#A9B0AE', 0.85), floor, at(2, -0.3), 0.25);

  kit.bake();

  // --- air: every dot is the same amount ------------------------------------------------------------------------------------------------------------------
  const live = <T extends Mesh>(m: T, order = 3): T => {
    m.userData.moves = true;
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  };
  const airy = palette.solid('#F4FAF8', 0.5, 0, { emissive: '#FFFFFF', emissiveIntensity: 0.45 });
  const inPump = fixed('luft');
  const inTyre = wheel('luft');
  const dots = (n: number, parent: Object3D, size = 0.3): InstancedMesh => {
    const m = live(new InstancedMesh(new SphereGeometry(size, 7, 5), airy, n));
    parent.add(m);
    return m;
  };
  const [pumpDots, hoseDots, slipDots, tyreDots] = [dots(MAX.pump, inPump, 0.34), dots(40, inPump, 0.28), dots(16, inPump, 0.3), dots(MAX.tyre, inTyre)];
  /** Numbers that spread evenly: Halton. */
  const spread = (i: number, base: number): number => {
    let [f, x, n] = [1, 0, i + 1];
    while (n > 0) {
      f /= base;
      x += f * (n % base);
      n = Math.floor(n / base);
    }
    return x;
  };
  const seeds = Array.from({ length: MAX.tyre }, (_, i): P3 => [spread(i, 2), spread(i, 3), spread(i, 5)]);
  const m4 = new Matrix4();
  const v3 = new Vector3();
  const ductLine = new CatmullRomCurve3([at(CYL.u + 0.6, 7.6, -0.4), at(CYL.u + 1.9, 6, -0.4), at(CYL.u + 2.2, 4.4, -0.4), at(CYL.u + 5, DUCT.y, -0.3), at(CYL.u + 8.8, DUCT.y, -0.2)].map((p) => new Vector3(...p)));

  const start = new Pump();
  let state = start;
  let rider: Pump | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;
  let open = 0;
  let slack = false;
  let shown = 1;
  let filled = -1;

  function arrange(): void {
    const p = state;
    for (const g of still) kit.put(g, 0, g.userData.lift ?? 0);
    for (const g of axis) kit.put(g, -CYL.u, 0);
    const y = CYL.y + CYL.stroke * p.s;
    for (const g of [piston, tight, loose, rod, grip]) kit.put(g, -CYL.u, y);
    tight.visible = !slack;
    loose.visible = slack;
    const plateY = 7.15 - 1.1 * open;
    kit.put(valve, -CYL.u, plateY);
    kit.put(springAt, -CYL.u, DUCT.y - DUCT.r + 0.1);
    spring.scale.y = plateY - 0.25 - (DUCT.y - DUCT.r + 0.1);
    kit.put(needle, D[0], D[1], D[2] - 1.05, swing(shown - 1));
    const sink = sinkAt(p.inTyre - 1);
    press(sink);
    hang(sink);
    for (const g of rolling) kit.put(g, -HUB.u, HUB.y - sink);
    peg.visible = p.clamped;
    hoseLine.getPointAt(0.14, v3);
    kit.put(peg, v3.x, v3.y, v3.z - 0.2, 1.3);

    // Air.
    const whole = phases.apart < 0.05;
    inPump.visible = inTyre.visible = whole;
    let n = Math.min(MAX.pump, Math.round(p.air / DOT));
    const tall = Math.max(0.3, y - CYL.y + 0.4);
    for (let i = 0; i < n; i++) {
      const [a, b, c] = seeds[i];
      const x = (2 * b - 1) * (r - 0.5);
      pumpDots.setMatrixAt(i, m4.makeTranslation(-CYL.u + x, CYL.y + 0.25 + a * (tall - 0.5), c * 0.5 * Math.sqrt(Math.max(0, r * r - x * x))));
    }
    pumpDots.count = n;
    pumpDots.instanceMatrix.needsUpdate = true;
    // In the channel and the hose they stand closer when the pressure is high, and move on with the air that has gone through.
    n = 0;
    const lines: [Curve<Vector3>, number][] = [[ductLine, 5], [hoseLine, 16]];
    const cutAt = p.clamped ? 0.14 : 1;
    for (const [line, many] of lines) {
      const count = Math.min(24, Math.round(many * Math.sqrt(p.behind)));
      for (let i = 0; i < count && n < 40; i++) {
        const u = (i / count + p.through * 14 * (line === ductLine ? 3 : 1)) % 1;
        if (line === hoseLine && u > cutAt - 0.02 && p.clamped) continue;
        line.getPointAt(u, v3);
        hoseDots.setMatrixAt(n++, m4.makeTranslation(v3.x + 0.25 * Math.sin(i * 2.4), v3.y + 0.25 * Math.cos(i * 2.4), v3.z));
      }
    }
    hoseDots.count = n;
    hoseDots.instanceMatrix.needsUpdate = true;
    n = 0;
    if (slack)
      for (let i = 0; i < 16; i++) {
        const u = (i / 16 + p.drawn * 7) % 1;
        const side = i % 2 ? 1 : -1;
        slipDots.setMatrixAt(n++, m4.makeTranslation(-CYL.u + side * (r - 0.3 - 0.9 * smooth(0.6, 1, u)), y + mix(5, -1.6, u), 0.1));
      }
    slipDots.count = n;
    slipDots.instanceMatrix.needsUpdate = true;
    n = Math.min(MAX.tyre, Math.round(p.tyre / DOT));
    if (n !== filled || sink > 0) {
      filled = n;
      const ground = -WHEEL.outer + sink + WALL + 0.25;
      for (let i = 0; i < n; i++) {
        const [a, b, c] = seeds[i];
        const q = (WHEEL.tube - WALL - 0.35) * (2 * b - 1);
        const R = MID + q;
        const x = R * Math.cos(2 * Math.PI * a);
        const yy = R * Math.sin(2 * Math.PI * a);
        // Where the ground pushes in, the dots move together above it.
        const h = yy < ground + 4 ? Math.max(yy, ground + Math.max(0, yy + WHEEL.outer - WALL) * 0.5) : yy;
        tyreDots.setMatrixAt(i, m4.makeTranslation(x, h, c * 0.7 * Math.sqrt(Math.max(0, (WHEEL.tube - WALL) ** 2 - q * q))));
      }
      tyreDots.count = n;
      tyreDots.instanceMatrix.needsUpdate = true;
    }
    kit.setPhases(phases);
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    const drawn = state.drawn;
    state.step(dt);
    const goal = state.flow > 0.002 ? 1 : 0;
    open = clamp(open + clamp(goal - open, -dt / 0.09, dt / 0.09));
    slack = state.drawn > drawn;
    const far = state.behind - shown;
    shown = Math.abs(far) < 0.004 ? state.behind : shown + far * Math.min(1, dt / 0.12);
    const calm = state.calm && open === goal && shown === state.behind;
    if (calm && rested) return false;
    rested = calm;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride: with the air, from above the piston into the tyre --------------------------------------------------------------------------------------------
  /** Where the piston is: goes up past the air, then pushes it out. */
  const pistonOn = (s: number): number => (s < 0.3 ? mix(0.35, 1, smooth(0.05, 0.28, s)) : 1 - 0.72 * smooth(0.36, 0.5, s) - 0.28 * smooth(0.5, 0.92, s));
  const BEFORE = TYRE * 1.5;
  function pathAt(s: number, out: Vector3): Vector3 {
    const line = (points: [number, P3][]): Vector3 => {
      let i = 0;
      while (i < points.length - 2 && s > points[i + 1][0]) i++;
      const [[a, p], [b, q]] = [points[i], points[i + 1]];
      const u = clamp((s - a) / (b - a));
      return out.set(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u));
    };
    const { u } = CYL;
    const y = CYL.y + CYL.stroke * pistonOn(s);
    if (s < 0.56)
      line([[0, at(u + 2.2, 25, -0.9)], [0.12, at(u + r - 0.6, 23, -0.9)], [0.2, at(u + r - 0.5, 20.5, -0.9)], [0.3, at(u + 1.5, 18, -0.9)], [0.36, at(u + 1.5, 18, -0.9)], [0.46, at(u + 1, Math.min(18, y - 1.2), -0.9)], [0.52, at(u + 0.4, 9.4, -0.9)], [0.56, at(u + 0.6, 7.8, -0.9)]]);
    else if (s < 0.66) ductLine.getPointAt(clamp((s - 0.56) / 0.1), out).setZ(-1);
    else if (s < 0.86) hoseLine.getPointAt(clamp((s - 0.66) / 0.2), out);
    else line([[0.86, at(HUB.u - stemAt + 6.9, HUB.y, 0)], [0.92, at(HUB.u - stemAt + 1, HUB.y, -1)], [0.95, at(HUB.u - MID, HUB.y, -1)], [1, at(HUB.u - MID * 0.78, HUB.y + MID * 0.62, -1)]]);
    if (s >= 0.86) out.y -= sinkAt(state.inTyre - 1);
    return out.multiplyScalar(SCALE);
  }

  const U = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [-1, 1.4, -8],
      target: [U(-4), U(27), 0],
      size: [U(62), U(58)],
      apartZoom: 0.12,
      apartShift: [U(3), U(2), 0],
    },
    footprint: [U(34), U(13)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      if (!value) {
        state.hand = 0;
        state.auto = null;
        state.vent = false;
      }
      rested = false;
    },
    input(control, value) {
      if (control === 'pumpen' && value && !state.auto) state.auto = 'up';
      if (control === 'hand') {
        state.hand = -value;
        if (value) state.auto = null;
      }
      if (control === 'raus' && value) state.vent = true;
      rested = false;
    },
    value: () => 0,
    step,
    setExperiment(value) {
      state.clamp(value);
      state.vent = false;
      state.hand = 0;
      state.auto = value ? 'up' : null;
      rested = false;
    },
    sound: () => ({ tones: [], hiss: riding !== null ? 0 : clamp(state.leaving * 0.35 + state.flow * 0.25, 0, 0.5) }),
    pathAt: (s, out) => pathAt(clamp(s), out),
    ride(s) {
      if (s === null) state = start;
      else {
        state = rider ??= new Pump();
        state.s = pistonOn(s);
        Object.assign(state, stroke(state.s, s > 0.3, BEFORE));
        state.through = state.tyre - BEFORE;
        state.drawn = 0.6 * smooth(0.05, 0.28, s);
        slack = s > 0.05 && s < 0.29;
        open = smooth(0.93, 1, state.pressure / state.behind) * (1 - smooth(0.92, 0.96, s));
        shown = state.behind;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
