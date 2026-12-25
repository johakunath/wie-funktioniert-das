import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks, glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { Extinguisher, GAS, INSIDE, MOUTH, RIDE, TOP, radius } from './motion';

const SCALE = 0.05;
/** The bottle is red, so its cut edges are yellow, as on the fire engine. */
const CUT_YELLOW = '#FFC21F';
/** The bottle hangs in a stand and turns about this point. Its own heights start at the lowest point inside. */
const HANG = { x: -18, y: 36, mid: 27 };
const BODY = 8.1;
const RISER = 3.3;
const BLOW = -3.3;
/** Mouth of the side outlet, on the bottle. */
const OUTLET: P3 = [6.6, 50.6, 0];
const GUN = { x: 8, y: 41 };
const NOZZLE: P3 = [GUN.x + 12.5, GUN.y - 0.6, 0];
const FIRE: P3 = [46, 6, 0];
const FLAMES = 90;
const CLOUD = 150;
const GASES = 90;
const GRAINS = 60;
const chance = (i: number, k: number): number => Math.abs((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1);
const fract = (x: number): number => ((x % 1) + 1) % 1;

/** A powder fire extinguisher in a stand, and a small fire. Centimetres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut } = palette;
  cut.color.set(CUT_YELLOW);
  root.scale.setScalar(SCALE);
  const red = palette.shell('#C8281E', 0.3, 0, { side: DoubleSide, clearcoat: 0.8 });
  const label = palette.shell('#F1EEE4', 0.5);
  const cap = palette.shell('#2B3336', 0.5, 0, { side: DoubleSide });
  const bottleSteel = palette.solid('#B9C0C3', 0.3, 0.85, { side: DoubleSide });
  const pipe = palette.solid('#AEB9BD', 0.35, 0.5, { side: DoubleSide });
  const dark = palette.solid('#4A5457', 0.7, 0, { side: DoubleSide });
  const edge = palette.solid(CUT_YELLOW, 0.5, 0, { side: DoubleSide });
  const rubber = palette.early(palette.shell('#262D30', 0.7));
  const gun = palette.shell('#2B3336', 0.45);
  const green = palette.solid('#3FA06A', 0.4);
  const ring = palette.solid('#E8C04A', 0.35, 0.4);
  const powder = palette.solid('#E9E2C4', 0.95, 0, { side: DoubleSide });
  const ice = palette.solid('#9CD3EA', 0.15, 0, { transparent: true, opacity: 0.7, depthWrite: false, side: DoubleSide });
  const bark = palette.solid('#7A5233', 0.9);
  const wood = palette.solid('#C99B63', 0.8);
  const tray = palette.solid('#6D777B', 0.5, 0.6);
  const slab = palette.solid('#BDB8AC', 0.95);
  const piece = kit.piece.bind(kit);
  const moving = <T extends Mesh>(mesh: T, order = 0): T => {
    mesh.userData.moves = true;
    mesh.renderOrder = order;
    return mesh;
  };

  // --- floor, stand, fire --------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const stand = piece('staender', [0, 0, 24]);
  kit.box([30, 2, 30], steelDark, stand, [HANG.x, 1, 2], 0.6);
  kit.box([4, HANG.y + 2, 3], steelDark, stand, [HANG.x, HANG.y / 2 + 2, 14.5], 0.5);
  kit.bar('z', 2.4, 4.5, steel, stand, [HANG.x, HANG.y, 12], 28);
  kit.box([2.4, GUN.y - 4, 2.4], steelDark, stand, [GUN.x - 1, (GUN.y - 4) / 2, 7], 0.4);
  kit.box([16, 1.6, 12], steelDark, stand, [GUN.x - 1, 0.8, 5], 0.5);
  kit.bar('z', 1, 6, steel, stand, [GUN.x - 1, GUN.y - 3.4, 4.4], 16);
  const hearth = piece('feuer', [0, 0, 0]);
  kit.turned('y', [[0.4, 0.01], [0.4, 15], [4.4, 17.2], [4.8, 17.6], [4.8, 16.8], [1.4, 14.6], [1.4, 0.01]], tray, hearth, [FIRE[0], 0, 0], 48);
  kit.box([40, 0.4, 38], slab, hearth, [FIRE[0], 0.2, 0], 0.1);
  const logs: [P3, P3][] = [[[-10, 2.8, -6], [9, 3.4, -4]], [[-9, 2.8, 5], [10, 3.2, 6]], [[-6, 5.8, -9], [-3, 6.2, 9]], [[5, 6, -9], [3, 5.8, 10]], [[-8, 9, -1], [9, 8.6, 1]]];
  for (const [a, b] of logs) {
    const [from, to] = [a, b].map(([x, y, z]): P3 => [x + FIRE[0], y, z]);
    kit.rod(from, to, 1.9, bark, hearth, 12);
    const along = new Vector3(...to).sub(new Vector3(...from)).normalize().multiplyScalar(0.06);
    kit.rod([from[0] - along.x, from[1] - along.y, from[2] - along.z], [to[0] + along.x, to[1] + along.y, to[2] + along.z], 1.6, wood, hearth, 12);
  }

  // --- the bottle ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const holder = piece(null);
  const [body, bodyNear] = [piece('behaelter', [0, 0, 16], holder), piece('behaelter', [0, 0, -22], holder)];
  const wall = 0.75;
  const outer: P2[] = INSIDE.map(([y, r], i): P2 => (i === 0 ? [y - wall, 0.01] : i < 4 ? [y - wall * (1 - i / 5), r + wall * (i / 4)] : [y + (y > 38 ? 0.5 : 0), r + wall]));
  outer[outer.length - 1] = [TOP, 4.9 + wall];
  kit.halves([...outer, ...[...INSIDE].reverse()], red, body, bodyNear, cut, 44, 'y');
  // Foot ring and label without words.
  for (const [g, start] of [[body, -Math.PI / 2], [bodyNear, Math.PI / 2]] as const) {
    kit.turned('y', [[-2.6, BODY - 0.5], [-2.6, BODY + 0.1], [3.6, BODY + 0.1]], cap, g, [0, 0, 0], 44, start, Math.PI);
    kit.turned('y', [[14, BODY + 0.12], [31, BODY + 0.12]], label, g, [0, 0, 0], 40, start + 0.35, Math.PI - 0.7);
  }
  // Four pictures: pull the pin, hit the button, press the lever, at the fire.
  const sign = palette.shell('#C8281E', 0.5);
  const drawn: ((g: Group) => void)[] = [
    (g) => {
      kit.add(new TorusGeometry(0.75, 0.2, 8, 24), label, g, [0.7, 0, -0.1]);
      kit.box([1.7, 0.4, 0.2], label, g, [-0.7, 0, -0.1], 0.05);
    },
    (g) => {
      kit.box([2.4, 0.6, 0.2], label, g, [0, -1.1, -0.1], 0.05);
      kit.plate(shape([[0.35, 1.4], [-0.35, 1.4], [-0.35, 0.2], [-0.9, 0.2], [0, -0.7], [0.9, 0.2], [0.35, 0.2]]), 0.2, label, g, -0.1, 0.02);
    },
    (g) => {
      kit.box([2.6, 0.5, 0.2], label, g, [0, 0.9, -0.1], 0.05, [0, 0, 0.2]);
      kit.box([2.4, 0.7, 0.2], label, g, [0.1, 0, -0.1], 0.05);
      kit.box([0.7, 1.5, 0.2], label, g, [-0.7, -0.7, -0.1], 0.05);
    },
    (g) => void kit.plate(shape([[0, 1.5], [-0.6, 0.6], [-1.1, -0.3], [-0.8, -1.2], [0, -1.5], [0.8, -1.2], [1.1, -0.2], [0.7, 0.4], [0.4, 0.1]]), 0.2, label, g, -0.1, 0.02),
  ];
  drawn.forEach((draw, i) => {
    const g = new Group();
    const turn = i % 2 ? -0.31 : 0.31;
    g.position.set(Math.sin(turn) * (BODY + 0.12), i < 2 ? 25.2 : 19.8, -Math.cos(turn) * (BODY + 0.12));
    g.rotation.y = -turn;
    bodyNear.add(g);
    kit.box([4.2, 4.2, 0.3], sign, g, [0, 0, 0.05], 0.3);
    draw(g);
  });
  kit.lid(bodyNear, [0, 0, -20]);
  const band = piece('staender', [0, 0, 24], holder);
  for (const y of [HANG.mid - 2.6, HANG.mid + 2.6]) kit.add(new TorusGeometry(BODY + 0.4, 0.42, 8, 40, Math.PI).rotateX(-Math.PI / 2), steel, band, [0, y, 0]).rotation.y = Math.PI;
  kit.box([5, 8, 1.6], steel, band, [0, HANG.mid, BODY + 1], 0.4);

  const [head, headNear] = [piece('kopf', [0, 8, 0], holder), piece('kopf', [0, 8, -18], holder)];
  kit.halves([[46.2, 6.4], [49, 6.4], [49, 4.8], [54.6, 4.6], [55.4, 3.8], [55.4, 1], [48.4, 1], [48.4, 3.9], [46.2, 3.9]], cap, head, headNear, cut, 36, 'y');
  // The plate that keeps the gas from going straight into the bottle: it has to take the blow pipe.
  kit.halves([[45, 4.85], [46.2, 4.85], [46.2, 1.22], [45, 1.22]], bottleSteel, head, headNear, cut, 36, 'y');
  kit.lid(headNear, [0, 0, -16]);
  const outlet = piece('steigrohr', [0, 4, 0], holder);
  const curve = (points: P3[]): CatmullRomCurve3 => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  const riser = curve([[RISER, MOUTH.riser, 0], [RISER, 12, 0], [RISER, 30, 0], [RISER, 48, 0], [RISER + 0.5, 50, 0], [RISER + 2, 50.6, 0], OUTLET]);
  /** A pipe cut open lengthwise. Inside other cut parts its channel is drawn flat, in front of them. */
  const half = (way: CatmullRomCurve3, r: number, parent: Group, from: number): void => {
    const n = 64;
    const at = (i: number, side: number, z: number): P3 => {
      const [p, t] = [way.getPointAt(i / n), way.getTangentAt(i / n)];
      return [p.x + t.y * side, p.y - t.x * side, z];
    };
    const rows = Array.from({ length: n + 1 }, (_, i) => i);
    const inner = r - 0.2;
    for (const q of [r, inner]) kit.loft(rows.map((i) => Array.from({ length: 11 }, (_, j) => at(i, q * Math.cos((j / 10) * Math.PI), q * Math.sin((j / 10) * Math.PI)))), pipe, parent);
    for (const s of [-1, 1]) kit.loft(rows.map((i) => [at(i, s * r, -0.07), at(i, s * inner, -0.07)]), edge, parent);
    const inside = rows.filter((i) => way.getPointAt(i / n).y > from);
    if (inside.length > 1) kit.loft(inside.map((i) => [at(i, -inner, -0.06), at(i, inner, -0.06)]), dark, parent);
  };
  half(riser, 0.85, outlet, 44.9);
  kit.bar('x', 1.7, 2, chrome, outlet, [OUTLET[0] - 0.2, OUTLET[1], 0], 6);
  const blow = piece('blasrohr', [-5, 4, 0], holder);
  const blowWay = curve([[-0.4, 47.6, 0], [-2, 47.8, 0], [BLOW, 46.6, 0], [BLOW, 40, 0], [BLOW, 20, 0], [BLOW, MOUTH.blow, 0]]);
  half(curve([[BLOW, MOUTH.blow, 0], [BLOW, 20, 0], [BLOW, 40, 0], [BLOW, 46.3, 0]]), 0.7, blow, 44.9);

  // Cartridge, cut open as well.
  const [shot, shotNear] = [piece('patrone', [0, -4, -20], holder), piece('patrone', [0, -4, -30], holder)];
  const [low, high] = [24, 46.6];
  kit.halves([[low, 0.01], [low + 0.5, 1.4], [low + 1.6, 2.05], [high - 4, 2.05], [high - 2, 1.2], [high, 1.2], [high, 0.5], [high - 2.4, 0.6], [high - 4.4, 1.55], [low + 2, 1.55], [low + 1, 0.9], [low + 0.6, 0.01]], bottleSteel, shot, shotNear, cut, 26, 'y');
  kit.lid(shotNear, [0, 0, -12]);
  const inShot = moving(kit.turned('y', [[low + 0.7, 0.01], [low + 1.2, 0.9], [low + 2, 1.45], [high - 4.5, 1.45], [high - 2.6, 0.55], [high - 0.6, 0.45]], ice, shot, [0, 0, 0], 20, -Math.PI / 2, Math.PI), 3);
  inShot.castShadow = false;

  const knob = piece('knopf', [0, 17, 0], holder);
  kit.turned('y', [[57.4, 0.01], [57.4, 3.6], [58, 4], [59.6, 4], [60.4, 3.2], [60.6, 0.01]], green, knob, [0, 0, 0], 36);
  kit.bar('y', 0.5, 9.4, steel, knob, [0, 53.4, 0], 14);
  kit.bar('y', 0.42, 1.6, steel, knob, [0, 48, 0], 14, 0.02).rotation.x = Math.PI;
  const pin = piece('stift', [9, 16, 0], holder);
  kit.bar('x', 0.34, 11, chrome, pin, [1, 56.5, -1.2], 12);
  kit.add(new TorusGeometry(2, 0.3, 10, 30), ring, pin, [8.4, 56.5, -1.2]);
  const collar = piece('kopf', [0, 8, 0], holder);
  for (const x of [-3, 3]) kit.box([1.2, 2.4, 3.4], cap, collar, [x, 56.4, -1.2], 0.3);

  // --- hose and gun ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const pistol = piece('pistole', [14, 6, 0]);
  kit.bar('x', 1.7, 12, gun, pistol, [GUN.x + 2.6, GUN.y, 0], 24);
  kit.turned('x', [[0, 1.2], [0, 1.5], [4.6, 2.6], [4.6, 2.2], [0.2, 1]], gun, pistol, [NOZZLE[0] - 5, NOZZLE[1], 0], 28);
  kit.box([3.4, 9, 2.6], gun, pistol, [GUN.x - 1.4, GUN.y - 5, 0], 0.9, [0, 0, -0.18]);
  const trigger = piece('pistole', [14, 6, 0]);
  kit.box([9, 1, 2], green, trigger, [-4.2, 0, 0], 0.4);
  const hose = piece('schlauch', [4, 0, -14]);
  const skin = moving(new Mesh(new BufferGeometry(), rubber));
  skin.castShadow = true;
  skin.receiveShadow = true;
  hose.add(skin);
  let line = curve([[0, 0, 0], [1, 0, 0]]);

  kit.bake();

  // --- powder and gas: their shape is laid new whenever the level changes --------------------------------------------------------------------------------------------------
  const heap = piece('pulver', [0, 0, 20], holder);
  const free = piece('gas', [0, 0, 20], holder);
  const [ROWS, AROUND, STRIPS] = [14, 22, 4];
  /** Below these heights the front runs on over the place of a pipe. */
  const ENDS = [MOUTH.riser, MOUTH.blow];
  /** Outline of the cartridge from its bottom up: height and radius. */
  const ROUND: P2[] = [[low, 0], [low + 0.5, 1.4], [low + 1.6, 2.05]];
  const FRONT = ROWS + 2 * ENDS.length + ROUND.length;
  const lump = new BufferGeometry();
  lump.setAttribute('position', new BufferAttribute(new Float32Array((ROWS + 2) * (AROUND + 1) * 3), 3));
  const index: number[] = [];
  for (let i = 0; i < ROWS + 1; i++)
    for (let j = 0; j < AROUND; j++) {
      const a = i * (AROUND + 1) + j;
      index.push(a, a + AROUND + 1, a + 1, a + 1, a + AROUND + 1, a + AROUND + 2);
    }
  lump.setIndex(index);
  const strips = (): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(FRONT * STRIPS * 2 * 3), 3));
    const order: number[] = [];
    for (let i = 0; i < FRONT - 1; i++)
      for (let k = 0; k < STRIPS; k++) {
        const [a, b] = [2 * (i * STRIPS + k), 2 * ((i + 1) * STRIPS + k)];
        order.push(a, b, a + 1, a + 1, b, b + 1);
      }
    g.setIndex(order);
    return g;
  };
  const [front, above] = [strips(), strips()];
  const mist = palette.solid('#6FBFE3', 0.4, 0, { transparent: true, opacity: 0.1, depthWrite: false, side: DoubleSide });
  for (const [g, material, parent] of [[lump, powder, heap], [front, powder, heap], [above, mist, free]] as const) {
    const m = moving(new Mesh(g, material), material === mist ? 2 : 0);
    m.frustumCulled = false;
    m.receiveShadow = material === powder;
    parent.add(m);
  }
  /** The flat front between two heights. It leaves room for the pipes and for the cartridge. */
  function face(g: BufferGeometry, from: number, to: number): void {
    const at = g.getAttribute('position') as BufferAttribute;
    const rows = Array.from({ length: ROWS }, (_, i) => ({ y: mix(from, to, i / (ROWS - 1)), over: 0 }));
    for (const end of ENDS) for (const over of [-1, 1]) rows.push({ y: Math.min(to, Math.max(from, end)), over: over * (end > from && end < to ? 1 : 0) });
    for (const [y] of ROUND) rows.push({ y: Math.min(to, Math.max(from, y)), over: 0 });
    rows.sort((a, b) => a.y - b.y || a.over - b.over);
    rows.forEach(({ y, over }, i) => {
      const r = radius(y) - 0.06;
      const [a, b] = ENDS.map((end) => (y > end || (y === end && over > 0) ? 1 : 0));
      const c = y <= low ? 0 : y < ROUND[1][0] ? (1.4 * (y - low)) / 0.5 : mix(1.4, 2.05, clamp((y - ROUND[1][0]) / 1.1));
      const cuts = [-r, BLOW - 0.7 * b, BLOW + 0.7 * b, -c, c, RISER - 0.85 * a, RISER + 0.85 * a, r];
      cuts.forEach((x, k) => at.setXYZ(i * STRIPS * 2 + k, Math.min(r, Math.max(-r, x)), y, -0.02));
    });
    at.needsUpdate = true;
    g.computeVertexNormals();
  }
  function pour(from: number, to: number): void {
    const at = lump.getAttribute('position') as BufferAttribute;
    const ys = Array.from({ length: ROWS }, (_, i) => mix(from, to, i / (ROWS - 1)));
    // Closed above and below by a last row without width.
    const rows: [number, number][] = [[from, 0.01], ...ys.map((y): [number, number] => [y, radius(y) - 0.06]), [to, 0.01]];
    rows.forEach(([y, r], i) => {
      for (let j = 0; j <= AROUND; j++) {
        const a = (j / AROUND) * Math.PI;
        at.setXYZ(i * (AROUND + 1) + j, Math.cos(a) * r, y, Math.sin(a) * r);
      }
    });
    at.needsUpdate = true;
    lump.computeVertexNormals();
    face(front, from, to);
    if (from > 0) face(above, 0.3, from);
    else face(above, to, 45);
  }

  // --- gas, grains, flames, cloud ------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const gases = new Specks(GASES, '#7CC7E8', '#4FA5CF', 0.35);
  free.add(gases.points);
  const grains = moving(new InstancedMesh(new SphereGeometry(0.34, 7, 5), palette.solid('#F3ECCF', 0.9), GRAINS), 1);
  grains.frustumCulled = grains.castShadow = false;
  holder.add(grains);
  const hoseGrains = moving(new InstancedMesh(new SphereGeometry(0.42, 7, 5), palette.solid('#F3ECCF', 0.9), 34), 1);
  hoseGrains.frustumCulled = hoseGrains.castShadow = false;
  hose.add(hoseGrains);
  const air = piece(null);
  const flames = new Specks(FLAMES, '#FFD35A', '#FF5A12', 0.9);
  const cloud = new Specks(CLOUD, '#FBF6E4', '#D9D0B2', 1);
  const smoke = new Specks(40, '#AEB4B4', '#7C8487', 1);
  air.add(smoke.points, flames.points, cloud.points);
  flames.points.renderOrder = 8;
  cloud.points.renderOrder = 9;
  const shine = glow(62, '#FF8A2A');
  air.add(shine.mesh);
  shine.mesh.position.set(FIRE[0], 15, 0);
  const dusty = [bark, wood].map((m) => ({ m, own: m.color.clone() }));
  const pale = new Color('#EDE6CC');

  let state = new Extinguisher();
  let mine = state;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let laid = '';
  let bent = -1;
  let rested = false;
  const matrix = new Matrix4();
  const spot = new Vector3();
  const none = new Quaternion();
  const one = new Vector3(1, 1, 1);

  /** A place on the bottle, seen from the room. */
  const outside = (p: P3, target: Vector3, tilt = state.tilt): Vector3 => {
    const a = -Math.PI * smooth(0, 1, tilt);
    const [x, y] = [p[0], p[1] - HANG.mid];
    return target.set(HANG.x + x * Math.cos(a) - y * Math.sin(a), HANG.y + x * Math.sin(a) + y * Math.cos(a), p[2]);
  };
  const hoseWay = (): CatmullRomCurve3 => {
    const [a, b] = [outside(OUTLET, new Vector3()), outside([OUTLET[0] + 7, OUTLET[1] - 0.6, 0], new Vector3())];
    const up = 1 - 2 * smooth(0.2, 0.8, state.tilt);
    const out = 5 * Math.sin(Math.PI * state.tilt);
    // It hangs down between the bottle and the gun, and swings forwards while the bottle turns.
    const deep = mix(Math.max(7, b.y - 1), Math.min(b.y, GUN.y) - 16, clamp(up));
    const back = GUN.x - 6.5;
    const middle: P3[] = [[mix(b.x, back, 0.02), deep + 5, -2 - out], [mix(b.x, back, 0.5), deep, -3 - out], [mix(b.x, back, 0.98), deep + 5, -2 - out / 2]];
    return new CatmullRomCurve3([a, b, ...(up > 0 ? middle : middle.slice(1)).map((p) => new Vector3(...p)), new Vector3(GUN.x - 5.6, GUN.y - 2.6, -0.6), new Vector3(GUN.x - 3.6, GUN.y - 0.2, 0), new Vector3(GUN.x - 2, GUN.y, 0)], false, 'centripetal');
  };

  function blowAround(): void {
    const { time, out, bar, fire, hit } = state;
    const together = phases.apart < 0.02;
    const [from, to] = state.heap;
    const open = together && phases.cut > 0.2;
    // Gas between the powder and the wall of the bottle: the more dots, the more pressure.
    const crowd = Math.round(GASES * 0.72 * clamp(bar / 12));
    const upside = state.tilt > 0.5;
    for (let i = 0; i < GASES; i++) {
      let [x, y, alpha] = [0, 0, 0];
      if (i < GASES * 0.72) {
        const [a, b] = upside ? [0.6, from - 0.4] : [to + 0.5, 44.6];
        y = mix(a, b, chance(i, 1)) + 0.35 * Math.sin(time * (5 + 4 * chance(i, 2)) + i);
        y = clamp(y, Math.min(a, b), Math.max(a, b));
        x = (chance(i, 3) * 2 - 1) * (radius(y) - 0.6) + 0.35 * Math.cos(time * (6 + 3 * chance(i, 4)) + i);
        alpha = i < crowd && b > a ? 0.85 : 0;
        if (Math.abs(x) < 2.3 && y > low) alpha = 0;
      } else {
        // Bubbles that come out of the blow pipe and climb through the powder.
        const t = fract(time * 1.1 + chance(i, 5));
        y = mix(MOUTH.blow, to, t);
        x = BLOW + (chance(i, 6) * 2 - 1) * mix(0.6, 4, t) * 0.9;
        alpha = !upside && state.cartridge > 0.5 && state.knob === 1 ? 0.9 : 0;
        if (Math.abs(x) > radius(y) - 0.4) alpha = 0;
      }
      gases.put(i, x, y, -0.7, 1.05, open ? alpha : 0);
    }
    gases.done();

    const flow = clamp(out.powder / 300);
    grains.visible = open && flow > 0;
    hoseGrains.visible = open && flow > 0;
    if (grains.visible) {
      const run = state.gone * 0.0016;
      for (let i = 0; i < GRAINS; i++) {
        riser.getPointAt(fract(i / GRAINS + run), spot);
        const a = i * 2.4;
        spot.x += 0.4 * Math.cos(a);
        spot.z += 0.4 * Math.sin(a);
        grains.setMatrixAt(i, matrix.compose(spot, none, one));
      }
      grains.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < hoseGrains.count; i++) {
        line.getPointAt(fract(i / hoseGrains.count + run), spot);
        spot.y += 0.35 * Math.cos(i * 2.4);
        spot.z += 0.35 * Math.sin(i * 2.4);
        hoseGrains.setMatrixAt(i, matrix.compose(spot, none, one));
      }
      hoseGrains.instanceMatrix.needsUpdate = true;
    }

    // Jet from the gun, then a cloud that rolls over the fire.
    const gasOnly = clamp(out.gas / 25);
    const strong = Math.max(flow, gasOnly * 0.35);
    const jets = CLOUD * 0.6;
    for (let i = 0; i < CLOUD; i++) {
      const [a, b] = [chance(i, 1) * 2 * Math.PI, Math.sqrt(chance(i, 2))];
      if (i < jets) {
        const t = fract(time * 2.1 + i / jets);
        const reach = flow > 0 ? 1 : 0.35;
        const wide = mix(0.8, 8, t) * b;
        const x = mix(NOZZLE[0], FIRE[0], t * reach);
        cloud.put(i, x, mix(NOZZLE[1], FIRE[1] + 3, (t * reach) ** 1.15) + Math.sin(a) * wide * 0.7, Math.cos(a) * wide, mix(2.4, 13, t), together ? 0.75 * strong * (1 - 0.45 * t) * (flow > 0 ? 1 : 0.5 * (1 - t)) : 0);
      } else {
        const t = fract(time * 0.55 + chance(i, 3));
        const r = mix(4, 21, Math.sqrt(t)) * mix(0.5, 1, b);
        cloud.put(i, FIRE[0] + Math.cos(a) * r + 5 * t, FIRE[1] + 3 + 16 * t * chance(i, 4), Math.sin(a) * r * 0.8, mix(8, 20, t), together ? 0.42 * clamp(hit / 200) * Math.sin(Math.PI * t) : 0);
      }
    }
    cloud.done();

    for (let i = 0; i < FLAMES; i++) {
      const t = fract(time * mix(0.9, 1.7, chance(i, 1)) + chance(i, 2));
      const big = Math.sqrt(fire);
      const a = chance(i, 3) * 2 * Math.PI + time * 0.6;
      const r = 9.5 * Math.sqrt(chance(i, 4)) * (1 - 0.75 * t) * mix(0.55, 1, big);
      const lick = 1.6 * Math.sin(time * 7 + i) * t;
      flames.put(i, FIRE[0] + Math.cos(a) * r + lick + 2 * t * clamp(hit / 200) * 5, 4 + mix(12, 30, chance(i, 5)) * t * big, Math.sin(a) * r, mix(8.5, 2, t) * mix(0.5, 1, big), together ? clamp(fire * 5) * 0.85 * (1 - t) ** 0.7 : 0);
    }
    flames.done();
    for (let i = 0; i < 40; i++) {
      const t = fract(time * 0.22 + chance(i, 1));
      smoke.put(i, FIRE[0] + (chance(i, 2) - 0.5) * 12 + 5 * Math.sin(time * 0.7 + i) * t, 24 + 36 * t, (chance(i, 3) - 0.5) * 10, mix(7, 19, t), together ? 0.2 * Math.sqrt(fire) * Math.sin(Math.PI * t) : 0);
    }
    smoke.done();
    shine.set(together ? 0.42 * Math.sqrt(fire) * (1 + 0.07 * Math.sin(time * 13)) : 0);
    for (const { m, own } of dusty) m.color.copy(own).lerp(pale, 0.72 * state.dust);
  }

  function arrange(): void {
    kit.put(stand, 0, 0);
    kit.put(hearth, 0, 0);
    kit.put(air, 0, 0);
    kit.put(pistol, 0, 0);
    kit.put(hose, 0, 0);
    kit.put(trigger, GUN.x + 5, GUN.y + 2.9, 0, 0.32 - 0.24 * state.squeeze);
    // The holder carries everything that belongs to the bottle.
    const a = -Math.PI * smooth(0, 1, state.tilt);
    kit.put(holder, HANG.x + HANG.mid * Math.sin(a), HANG.y - HANG.mid * Math.cos(a), 0, a);
    for (const g of [body, bodyNear, band, head, headNear, collar, outlet, blow, shot, shotNear, heap, free]) kit.put(g, 0, 0);
    kit.put(knob, 0, -1.9 * state.knob);
    kit.put(pin, 13 * smooth(0, 1, state.drawn) + (state.jam > 0 ? 0.25 * Math.sin(state.jam * 60) : 0), 0);
    pin.visible = state.drawn < 1 || phases.apart > 0.02;
    kit.setPhases(phases);
    const [from, to] = state.heap;
    const now = `${from.toFixed(2)}|${to.toFixed(2)}`;
    if (now !== laid) {
      laid = now;
      pour(from, to);
    }
    mist.opacity = 0.03 + 0.3 * clamp(state.bar / 11);
    ice.opacity = 0.75 * clamp(state.cartridge / GAS);
    inShot.visible = state.cartridge > 1;
    if (state.tilt !== bent) {
      bent = state.tilt;
      line = hoseWay();
      skin.geometry.dispose();
      skin.geometry = new TubeGeometry(line, 70, 1.05, 12);
    }
    blowAround();
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    state.step(dt);
    if (state.calm) {
      if (rested) return false;
      rested = true;
    } else rested = false;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const part = (a: number, b: number): number => clamp((s - a) / (b - a));
    const on = (p: P3): Vector3 => outside(p, target, 0);
    if (s < RIDE.mouth) return on([0, mix(32, 47.6, part(0, RIDE.mouth)), -0.6]);
    if (s < RIDE.bottom) {
      blowWay.getPointAt(part(RIDE.mouth, RIDE.bottom), spot);
      return on([spot.x, spot.y, -0.5]);
    }
    if (s < RIDE.riser) return on([mix(BLOW, RISER, part(RIDE.bottom, RIDE.riser)), mix(MOUTH.blow, MOUTH.riser, part(RIDE.bottom, RIDE.riser)) + 3 * Math.sin(Math.PI * part(RIDE.bottom, RIDE.riser)), -0.8]);
    if (s < RIDE.head) {
      riser.getPointAt(part(RIDE.riser, RIDE.head), spot);
      return on([spot.x, spot.y, -0.4]);
    }
    if (s < RIDE.nozzle) {
      const u = part(RIDE.head, RIDE.nozzle);
      return u < 0.85 ? line.getPointAt(u / 0.85, target) : target.set(mix(GUN.x - 2, NOZZLE[0], (u - 0.85) / 0.15), GUN.y - 0.3, 0);
    }
    const u = part(RIDE.nozzle, 1);
    return target.set(mix(NOZZLE[0], FIRE[0] - 3, u), mix(NOZZLE[1], FIRE[1] + 5, u ** 1.15), 0);
  };

  return {
    root,
    home: { direction: [2.6, 2.4, -9], target: [11.5 * SCALE, 34 * SCALE, 0], size: [112 * SCALE, 80 * SCALE], apartZoom: 0.12, apartShift: [0, 0.3, 0], cutZoom: -0.07 },
    footprint: [50 * SCALE, 20 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      state.switch(on);
      rested = false;
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'stift' && value) state.pull();
      if (control === 'knopf' && value) state.strike();
      if (control === 'hebel') state.squeeze = clamp(value);
      if (control === 'neu' && value) state.again();
      rested = false;
    },
    value: (control) => (control === 'hebel' ? state.squeeze : 0),
    step,
    setExperiment(on) {
      state.trouble(on);
      rested = false;
    },
    tap(part) {
      if (part === 'stift') state.pull();
      if (part === 'knopf') state.strike();
      rested = false;
    },
    // The rush of the powder, as long as it lasts.
    sound: () => ({ tones: [], hiss: riding === null ? 0.5 * clamp(state.out.powder / 260 + state.out.gas / 40) : 0 }),
    pathAt: (s, target) => dropPlace(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) state = mine;
      } else {
        if (riding === null) mine = state;
        state = new Extinguisher();
        state.on = true;
        state.pin = false;
        state.drawn = state.knob = 1;
        state.struck = true;
        const u = smooth(0.02, RIDE.riser, s);
        state.cartridge = GAS * (1 - 0.97 * u);
        state.gas = GAS - state.cartridge;
        state.loose = u;
        state.squeeze = smooth(RIDE.riser, RIDE.riser + 0.04, s);
        state.powder = 6000 - 900 * smooth(RIDE.riser, 1, s);
        state.gone = 5200 * Math.max(0, s - RIDE.riser);
        state.out.powder = 250 * state.squeeze * (s > RIDE.nozzle ? 1 : 0.999);
        state.hit = s > 0.97 ? 180 : 0;
        state.fire = 1 - 0.4 * smooth(0.95, 1, s);
        state.time = s * 14;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
