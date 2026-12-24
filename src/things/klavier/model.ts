import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Object3D, Quaternion, ShapeGeometry, Vector3, type Group, type MeshPhysicalMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Track, inset, line, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { CATCH, HAMMER, JACK, KEY, LET_GO, LIFTER, NOTES, WHITES, calm, driven, isBlack, keyAngle, lifted, lifterAngle, parked, pitch, step as advance, stringLength, type Piano } from './motion';

const SCALE = 5.9; // one metre in the hall
const FLOOR = 0.44; // height of the keys
const WHITE = 0.0236; // width of a white key
const ROW = 0.0138; // the hammers stand closer than the keys
const SIDE = 0.2; // half width inside
const WALL = 0.02;
const STRING = 0.425; // plane of the strings
const TOP = 0.3; // where they begin to sound
const PIN_Y = -0.012;

/** From the side: corners are [away from the player, up]. The slab reaches from x0 to x1. */
const slab = (corners: Corner[], x0: number, x1: number): BufferGeometry => new ExtrudeGeometry(shape(corners), { depth: x1 - x0, bevelEnabled: false, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(x1, 0, 0);
/** x of a white key, counted from the lowest. Low tones are on the left. */
const whiteX = (w: number): number => (7 - w) * WHITE;
const keyX = (note: number): number => (isBlack(note) ? whiteX(WHITES.indexOf(note - 1)) - WHITE / 2 : whiteX(WHITES.indexOf(note)));
const rowX = (note: number): number => ((NOTES - 1) / 2 - note) * ROW;

/** Two octaves of an upright piano, metres. We sit where the player sits. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut } = palette;
  root.scale.setScalar(SCALE);
  const lacquer = palette.shell('#23292C', 0.18, 0, { side: 2, clearcoat: 1 });
  const board = palette.solid('#C99A66', 0.7, 0, { side: 2 });
  const wood = palette.solid('#D9B383', 0.65, 0, { side: 2 });
  const dark = palette.solid('#A9794A', 0.65, 0, { side: 2 });
  const ivory = palette.solid('#F8F6EE', 0.28, 0, { clearcoat: 0.6 });
  const ebony = palette.solid('#23272A', 0.3, 0, { clearcoat: 0.6 });
  const felt = palette.solid('#F1EFE6', 0.95);
  const green = palette.solid('#4B7F5C', 0.95);
  const teal = palette.solid('#2F8C7E', 0.45, 0, { clearcoat: 0.3 });
  const gold = palette.solid('#B99A55', 0.42, 0.6);
  const brass = palette.solid('#CFA24A', 0.3, 0.75);
  const spruce = palette.solid('#E3C48F', 0.6, 0, { side: 2 });
  const wire = palette.solid('#D7DCDE', 0.25, 0.8);

  const piece = (part: string | null, apart: P3): Group => {
    const group = kit.piece(part, apart);
    kit.put(group, 0, FLOOR, 0);
    return group;
  };
  /** End of a board in the plane of the cut on the right: red edge, wood inside. */
  const end = (corners: Corner[], group: Group, filling: MeshPhysicalMaterial = board, edge = 0.0028): void => {
    kit.add(new ShapeGeometry(shape(corners)).rotateY(-Math.PI / 2), cut, group, [-SIDE - 0.0004, 0, 0]);
    kit.add(new ShapeGeometry(shape(inset(corners, edge))).rotateY(-Math.PI / 2), filling, group, [-SIDE - 0.0011, 0, 0]);
  };
  const plank = (z0: number, y0: number, z1: number, y1: number): Corner[] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];

  // --- case -------------------------------------------------------------------------------------------------------------
  const cheek: Corner[] = [[-0.024, -0.075, 0.006], [0.24, -0.075, 0.02], [0.24, -0.395], [0.1, -0.395, 0.004], [0.1, -0.42], [0.505, -0.42], [0.505, 0.372], [0.236, 0.372], [0.236, 0.055, 0.03], [0.2, 0.026, 0.02], [-0.024, 0.02, 0.01]];
  const left = piece('gehaeuse', [0.3, 0, 0.16]);
  kit.add(slab(cheek, SIDE, SIDE + WALL), lacquer, left);
  const right = piece('gehaeuse', [-0.34, 0, 0.16]);
  kit.add(slab(cheek, -SIDE - WALL, -SIDE), lacquer, right);
  kit.lid(right, [-0.3, 0, 0]);
  const lid = piece('gehaeuse', [0, 0.27, 0.12]);
  kit.box([2 * (SIDE + WALL) + 0.016, 0.014, 0.284], lacquer, lid, [0, 0.38, 0.366], 0.004);
  kit.lid(lid, [0, 0.25, 0.1]);
  const panel = piece('gehaeuse', [0, 0.3, -0.06]);
  kit.box([2 * SIDE, 0.35, 0.014], lacquer, panel, [0, 0.196, 0.25], 0.002);
  kit.box([2 * SIDE - 0.05, 0.008, 0.03], lacquer, panel, [0, 0.075, 0.236], 0.003);
  kit.box([2 * SIDE, 0.007, 0.092], lacquer, panel, [0, 0.0185, 0.204], 0.002);
  kit.lid(panel, [0, 0, -0.35]);
  const lower = piece('gehaeuse', [0, -0.02, -0.02]);
  kit.box([2 * SIDE, 0.318, 0.014], lacquer, lower, [0, -0.236, 0.256], 0.002);
  kit.lid(lower, [0, 0, -0.35]);
  const base = piece('gehaeuse', [0, -0.02, 0.1]);
  kit.add(slab(plank(0.1, -0.42, 0.505, -0.4), -SIDE, SIDE), lacquer, base);
  end(plank(0.1, -0.42, 0.505, -0.4), base);
  for (const x of [-0.17, 0.17]) for (const z of [0.13, 0.47]) kit.bar('y', 0.014, 0.018, steelDark, base, [x, -0.43, z], 20);

  // --- bed and rails under the keys ----------------------------------------------------------------------------------------------
  const bed = piece('klaviaturboden', [0, -0.1, -0.12]);
  kit.add(slab(plank(-0.022, -0.072, 0.38, -0.047), -SIDE, SIDE), dark, bed);
  end(plank(-0.022, -0.072, 0.38, -0.047), bed);
  kit.box([2 * SIDE, 0.036, 0.012], lacquer, bed, [0, -0.031, -0.014], 0.002);
  kit.box([2 * SIDE, 0.064, 0.006], lacquer, bed, [0, -0.045, -0.0235], 0.002);
  for (const [z, high] of [[0.03, -0.0345], [KEY.pin, -0.024], [0.352, -0.0225]]) {
    kit.box([2 * SIDE, high + 0.047 - 0.003, 0.026], wood, bed, [0, (high - 0.003 - 0.047) / 2, z], 0.001);
    kit.box([2 * SIDE - 0.01, 0.003, 0.018], green, bed, [0, high - 0.0015, z], 0.001);
  }
  for (let n = 0; n < NOTES; n++) kit.bar('y', 0.0014, 0.028, steel, bed, [rowX(n), -0.01, KEY.pin], 8);

  // --- frame, strings, sounding board -------------------------------------------------------------------------------------------------
  const foot = (n: number): number => TOP - stringLength(n);
  const frame = piece('eisenrahmen', [0, 0, 0.09]);
  kit.box([2 * SIDE - 0.008, 0.056, 0.022], gold, frame, [0, 0.333, 0.449], 0.003);
  for (const x of [-0.188, 0.188]) kit.box([0.018, 0.75, 0.016], gold, frame, [x, -0.02, 0.446], 0.003);
  const under = (off: number): P2[] => Array.from({ length: 27 }, (_, k): P2 => { const n = clamp((k - 1) / 24) * 24; return [k === 0 ? 0.196 : k === 26 ? -0.196 : rowX(n), foot(n) - off]; });
  kit.plate(shape([...under(0.036), ...under(0.07).reverse()]), 0.014, gold, frame, 0.446, 0.0015);
  for (let n = 0; n < NOTES; n++) {
    for (let k = -1; k <= 1; k++) {
      const x = rowX(n) + k * 0.0029;
      kit.bar('z', 0.0023, 0.032, steel, frame, [x, 0.332 + k * 0.012 - (n % 2) * 0.004, 0.428], 9);
      kit.bar('z', 0.0011, 0.014, steelDark, frame, [x, foot(n) - 0.05, 0.434], 6);
    }
  }
  const strings = piece('saite', [0, 0, 0.02]);
  for (let n = 0; n < NOTES; n++) for (let k = -1; k <= 1; k++) {
    const x = rowX(n) + k * 0.0029;
    kit.rod([x, TOP, STRING], [x, 0.332 + k * 0.012 - (n % 2) * 0.004, 0.4255], 0.0005, wire, strings, 5);
    kit.rod([x, foot(n), STRING], [x, foot(n) - 0.05, 0.4285], 0.0005, wire, strings, 5);
    kit.rod([x, foot(n), STRING], [x, TOP, STRING], 0.0006, wire, strings, 6);
  }
  kit.bar('x', 0.0032, 2 * SIDE - 0.012, steel, strings, [0, TOP + 0.002, STRING - 0.0036], 14);
  const sound = piece('resonanzboden', [0, 0, 0.27]);
  kit.box([2 * SIDE, 0.69, 0.008], spruce, sound, [0, -0.05, 0.462], 0.001);
  end(plank(0.458, -0.395, 0.466, 0.295), sound, spruce, 0.0016);
  for (let k = 0; k < 5; k++) kit.rod([0.19, -0.33 + k * 0.13, 0.472], [-0.19, -0.27 + k * 0.13, 0.472], 0.007, board, sound, 8);
  for (const x of [-0.18, 0, 0.18]) kit.box([0.034, 0.77, 0.026], dark, sound, [x, -0.02, 0.4915], 0.003);
  kit.box([2 * SIDE, 0.05, 0.03], dark, sound, [0, 0.338, 0.481], 0.003);
  const bridge = piece('steg', [0, 0, 0.16]);
  const over = (off: number): P2[] => Array.from({ length: 27 }, (_, k): P2 => [rowX(clamp((k - 1) / 24) * 24) + (k === 0 ? 0.008 : k === 26 ? -0.008 : 0), foot(clamp((k - 1) / 24) * 24) + off]);
  kit.plate(shape([...over(0.007), ...over(-0.009).reverse()]), 0.0315, dark, bridge, 0.4422, 0.001);

  // --- rails of the action ------------------------------------------------------------------------------------------------------------------------
  const rails = piece('hammermechanik', [0, 0.02, -0.06]);
  const beam: Corner[] = [[0.386, 0.068], [0.398, 0.068], [0.398, 0.126], [0.386, 0.126]];
  kit.add(slab(beam, -SIDE + 0.004, SIDE - 0.004), dark, rails);
  const restRail: Corner[] = [[0.322, 0.2], [0.335, 0.2], [0.335, 0.22], [0.322, 0.22]];
  kit.add(slab(restRail, -SIDE + 0.004, SIDE - 0.004), dark, rails);
  kit.box([2 * SIDE - 0.02, 0.016, 0.003], green, rails, [0, 0.21, 0.3362], 0.0005);
  for (const x of [-0.188, 0.188]) {
    kit.box([0.006, 0.27, 0.012], gold, rails, [x, 0.09, 0.392], 0.001);
    kit.box([0.006, 0.012, 0.07], gold, rails, [x, 0.21, 0.36], 0.001);
  }
  for (let n = 0; n < NOTES; n++) {
    kit.box([0.004, 0.009, 0.016], wood, rails, [rowX(n), HAMMER.height, 0.379], 0);
    kit.box([0.004, 0.03, 0.007], wood, rails, [rowX(n), 0.057, LIFTER.pivot - 0.004], 0);
  }

  // --- pedal ------------------------------------------------------------------------------------------------------------------------------------------
  const pedal = kit.piece('pedal', [0, -0.03, -0.16]);
  kit.add(slab([[-0.09, -0.004, 0.003], [0.13, -0.004], [0.13, 0.004], [-0.03, 0.004, 0.02], [-0.09, 0.0035, 0.003]], -0.009, 0.009), brass, pedal);
  kit.box([0.03, 0.007, 0.036], brass, pedal, [0, 0.0005, -0.083], 0.003);
  const pusher = kit.piece('pedal', [0, -0.03, -0.1]);
  kit.bar('y', 0.0035, 0.405, wood, pusher, [0, -0.152, 0.38], 12);
  kit.bar('x', 0.004, 2 * SIDE - 0.03, steel, pusher, [0, 0.052, 0.4095], 14);

  kit.bake();

  // --- rows of equal parts: one drawing each, 25 places -----------------------------------------------------------------------------------------------------
  const rowOf = (group: Group, parts: BufferGeometry[], material: MeshPhysicalMaterial, count: number = NOTES): InstancedMesh => {
    const plain = parts.map((g) => {
      const flat = g.index ? g.toNonIndexed() : g;
      for (const name of Object.keys(flat.attributes)) if (!['position', 'normal'].includes(name)) flat.deleteAttribute(name);
      flat.clearGroups();
      return flat;
    });
    const mesh = new InstancedMesh(mergeGeometries(plain)!, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const box = (x: number, y: number, z: number, at: P3 = [0, 0, 0], r = 0): BufferGeometry => (r ? new RoundedBoxGeometry(x, y, z, 2, r) : new RoundedBoxGeometry(x, y, z, 1, 0.0002)).translate(...at);
  const stick = (a: P3, b: P3, r: number, sides = 8): BufferGeometry => {
    const [from, to] = [new Vector3(...a), new Vector3(...b)];
    const way = to.clone().sub(from);
    return new CylinderGeometry(r, r, way.length(), sides).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray());
  };
  const thick = (corners: Corner[], wide: number): BufferGeometry => slab(corners, -wide / 2, wide / 2);

  const keyApart: P3 = [0, -0.07, -0.3];
  const whites = piece('weisse-taste', keyApart);
  const blacks = piece('schwarze-taste', keyApart);
  // From the pin on which a key rocks: z back, y up.
  const y0 = -0.002 - PIN_Y;
  const heads = rowOf(whites, [box(WHITE - 0.0011, 0.0045, 0.0515, [0, y0 - 0.0022, 0.0258 - KEY.pin], 0.0011)], ivory, WHITES.length);
  const headWood = rowOf(whites, [box(WHITE - 0.0018, 0.0165, 0.05, [0, y0 - 0.0125, 0.0262 - KEY.pin])], wood, WHITES.length);
  const tails = rowOf(whites, [box(1, 0.0045, 0.112, [0, y0 - 0.0022, 0.105 - KEY.pin])], ivory, WHITES.length);
  const tailWood = rowOf(whites, [box(0.94, 0.0165, 0.112, [0, y0 - 0.0125, 0.105 - KEY.pin])], wood, WHITES.length);
  const sharps = rowOf(blacks, [thick([[0.051 - KEY.pin, y0 - 0.014], [0.0535 - KEY.pin, y0 + 0.0115, 0.002], [0.15 - KEY.pin, y0 + 0.0115], [0.15 - KEY.pin, y0 - 0.014]], 0.0102)], ebony, NOTES - WHITES.length);
  // The rest of the key, right back to the pilot that lifts the lifter.
  const backs = piece('taste-hinten', keyApart);
  const lever = rowOf(backs, [box(0.0098, 0.018, 0.216, [0, y0 - 0.01, 0.257 - KEY.pin]), stick([0, y0 - 0.002, KEY.pilot - KEY.pin], [0, 0.026 - PIN_Y, KEY.pilot - KEY.pin], 0.0016)], wood);
  const pilots = rowOf(backs, [stick([0, 0.0235 - PIN_Y, KEY.pilot - KEY.pin], [0, 0.0298 - PIN_Y, KEY.pilot - KEY.pin], 0.0042, 14)], brass);

  const lifterPiece = piece('hebeglied', [0, -0.05, -0.17]);
  const pad: Corner[] = [[-0.0865, 0.066], [-0.0795, 0.066], [-0.0795, 0.09], [-0.0865, 0.09]];
  const lifters = rowOf(lifterPiece, [thick([[-0.086, -0.0145], [0.003, -0.0145, 0.004], [0.005, 0.004, 0.004], [-0.006, 0.004, 0.004], [-0.014, -0.003], [-0.086, -0.004, 0.003]], 0.0092)], wood);
  const checkWires = rowOf(lifterPiece, [stick([0, -0.005, -0.078], [0, 0.07, -0.082], 0.0009, 6)], steel);
  const checks = rowOf(lifterPiece, [thick(pad, 0.0092)], green);
  const jackPiece = piece('stosszunge', [0, 0.0, -0.14]);
  const jackZ = HAMMER.pivot - JACK - LIFTER.pivot;
  const jackTop = HAMMER.height - 0.008 - LIFTER.height;
  // From its own pivot on the lifter.
  const jacks = rowOf(jackPiece, [thick([[-0.017, 0.0], [-0.017, 0.006, 0.002], [-0.0035, 0.007, 0.003], [-0.0028, jackTop, 0.001], [0.0026, jackTop, 0.001], [0.0036, 0], [-0.004, -0.003]], 0.0074)], teal);

  const hammerPiece = piece('hammer', [0, 0.1, -0.13]);
  const [c, s] = [Math.cos(HAMMER.rest), Math.sin(HAMMER.rest)];
  const leather: P2 = [-0.008 * s - JACK * c, -0.008 * c + JACK * s];
  const hammers = rowOf(hammerPiece, [
    thick([[leather[0] - 0.004, leather[1] + 0.0004], [leather[0] + 0.004, leather[1]], [0.004, -0.0065, 0.002], [0.0085, 0.006, 0.004], [0.0042, 0.026], [-0.0042, 0.026], [-0.0155, 0.009, 0.003]], 0.0092),
    stick([0, 0.02, 0], [0, 0.152, 0], 0.0026, 10),
    thick([[-0.022, HAMMER.long + 0.0065, 0.003], [-0.022, HAMMER.long - 0.0065, 0.003], [0.034, HAMMER.long - 0.0032], [0.034, HAMMER.long + 0.0032]], 0.0088),
    stick([0, 0.008, -0.012], [0, 0.013, -0.036], 0.0016, 6),
    thick([[-0.043, 0.003], [-0.035, 0.0045], [-0.035, 0.0225], [-0.043, 0.021]], 0.0092),
  ], wood);
  const nose = HAMMER.reach;
  const egg: Corner[] = [[0.008, 0.0135, 0.004], [0.03, 0.0148, 0.006], [nose - 0.006, 0.0105, 0.004], [nose - 0.0004, 0.0032], [nose, 0], [nose - 0.0004, -0.0032], [nose - 0.006, -0.0105, 0.004], [0.03, -0.0148, 0.006], [0.008, -0.0135, 0.004], [0.033, 0]];
  const felts = rowOf(hammerPiece, [thick(egg.map(([z, y, r]): Corner => (r ? [z, y + HAMMER.long, r] : [z, y + HAMMER.long])), 0.0094)], felt);

  const damperPiece = piece('daempfer', [0, 0.0, -0.05]);
  const DAMP: P2 = [0.4085, 0.078];
  const damperWood = rowOf(damperPiece, [
    thick([[-0.004, -0.024], [0.0015, -0.024], [0.004, 0], [0.003, 0.014], [-0.003, 0.014], [-0.004, 0]], 0.0088),
    thick([[0.0028, 0.062], [0.0098, 0.062], [0.0098, 0.102], [0.0028, 0.1, 0.002]], 0.0094),
  ], dark);
  const damperWire = rowOf(damperPiece, [stick([0, 0.01, 0], [0, 0.07, 0.0055], 0.0009, 6)], steel);
  const damperFelt = rowOf(damperPiece, [thick([[0.0098, 0.063], [STRING - DAMP[0] - 0.0006, 0.065], [STRING - DAMP[0] - 0.0006, 0.099], [0.0098, 0.101]], 0.0094)], green);

  // A string that trembles looks like a slim blurred belly.
  const belly = new BufferGeometry();
  const steps = 24;
  const at: number[] = [];
  for (let k = 0; k < steps; k++) {
    const [a, b] = [k / steps, (k + 1) / steps];
    const [u, w] = [Math.sin(a * Math.PI), Math.sin(b * Math.PI)];
    at.push(-u, -a, 0, u, -a, 0, w, -b, 0, -u, -a, 0, w, -b, 0, -w, -b, 0);
  }
  belly.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  belly.computeVertexNormals();
  const blur = palette.solid('#FF7A1A', 0.6, 0, { transparent: true, opacity: 0.78, side: 2, depthWrite: false, emissive: '#FF6A00', emissiveIntensity: 0.55 });
  const bellies = new InstancedMesh(belly, blur, NOTES);
  bellies.frustumCulled = false;
  bellies.raycast = () => {};
  strings.add(bellies);

  // --- state -------------------------------------------------------------------------------------------------------------------------------------------------------
  let piano: Piano = parked();
  /** Everything at rest. The blows go on being counted, or the next one would not be heard. */
  const rest = (): Piano => {
    const next = parked();
    next.notes.forEach((n, i) => (n.hits = piano.notes[i].hits));
    return next;
  };
  let on = false;
  let sticks = false;
  let damped = true;
  let riding: number | null = null;
  /** The key under the finger, and how far the finger is down. */
  let chosen = 12;
  let finger = 0;
  /** Seconds that a tapped key still stays down. */
  const tapped = new Array<number>(NOTES).fill(0);
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let clock = 0;
  let dirty = true;
  const LAST = NOTES - 1; // the note at the open side
  const [plain, marked] = [new Color('#FFFFFF'), new Color('#FFC21F')];
  const m = new Matrix4();
  const [spot, size, bend] = [new Vector3(), new Vector3(), new Quaternion()];
  const across = new Vector3(1, 0, 0);
  const place = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, angle: number, mark = false, sx = 1): void => {
    mesh.setMatrixAt(i, m.compose(spot.set(x, y, z), bend.setFromAxisAngle(across, angle), size.set(sx, 1, 1)));
    mesh.setColorAt(i, mark ? marked : plain);
  };
  const tail = WHITES.map((n): [number, number] => {
    const x = keyX(n);
    const l = n > 0 && isBlack(n - 1) ? keyX(n - 1) - 0.006 : x + WHITE / 2 - 0.0005;
    const r = n < LAST && isBlack(n + 1) ? keyX(n + 1) + 0.006 : x - WHITE / 2 + 0.0005;
    return [(l + r) / 2, l - r];
  });
  const all = [heads, headWood, tails, tailWood, sharps, lever, pilots, lifters, checkWires, checks, jacks, hammers, felts, damperWood, damperWire, damperFelt];

  const arrange = (): void => {
    dirty = false;
    let [w, b] = [0, 0];
    piano.notes.forEach((note, n) => {
      const mark = riding === null ? on && n === chosen : n === LAST;
      const [kx, x] = [keyX(n), rowX(n)];
      const turn = -keyAngle(note.key);
      if (isBlack(n)) place(sharps, b++, kx, PIN_Y, KEY.pin, turn, mark);
      else {
        for (const mesh of [heads, headWood]) place(mesh, w, kx, PIN_Y, KEY.pin, turn, mark);
        for (const mesh of [tails, tailWood]) place(mesh, w, tail[w][0], PIN_Y, KEY.pin, turn, mark, tail[w][1]);
        w++;
      }
      for (const mesh of [lever, pilots]) place(mesh, n, x, PIN_Y, KEY.pin, turn, mark && mesh === lever);
      const up = lifterAngle(note.key);
      for (const mesh of [lifters, checkWires, checks]) place(mesh, n, x, LIFTER.height, LIFTER.pivot, up);
      const trip = sticks || !note.free ? 0 : 0.32 * smooth(LET_GO.key - 0.02, 1, note.key);
      // The jack stands upright on the lifter.
      place(jacks, n, x, LIFTER.height - jackZ * Math.sin(up), LIFTER.pivot + jackZ * Math.cos(up), -trip);
      const swing = (note.hammer - 1) * HAMMER.rest;
      for (const mesh of [hammers, felts]) place(mesh, n, x, HAMMER.height, HAMMER.pivot, swing, mark);
      const off = -0.075 * lifted(note.key, piano.pedal);
      for (const mesh of [damperWood, damperWire, damperFelt]) place(mesh, n, x, DAMP[1], DAMP[0], off);
      const long = stringLength(n);
      const wide = note.ring > 0 ? 0.0085 * note.ring ** 0.7 * Math.sqrt(long / 0.55) * (0.8 + 0.2 * Math.sin(clock * (22 + n * 1.7))) : 0;
      bellies.setMatrixAt(n, m.compose(spot.set(x, TOP, STRING - 0.0012), bend.identity(), size.set(Math.max(1e-5, wide), long, 1)));
    });
    for (const mesh of [...all, bellies]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    kit.put(pedal, 0, FLOOR - 0.378, 0.262, 0);
    pedal.rotation.x = -0.1 * piano.pedal;
    kit.put(pusher, 0, FLOOR + 0.005 * piano.pedal, 0);
    kit.setPhases(phases);
  };

  const keys = new Array<number>(NOTES).fill(0);
  const step = (dt: number): boolean => {
    clock += dt;
    if (riding !== null) {
      if (piano.notes[LAST].ring > 0) arrange();
      return piano.notes[LAST].ring > 0;
    }
    let busy = false;
    for (let n = 0; n < NOTES; n++) {
      tapped[n] = Math.max(0, tapped[n] - dt);
      const want = Math.max(n === chosen ? finger : 0, tapped[n] > 0 ? 1 : 0);
      busy ||= want !== keys[n] || piano.notes[n].key !== want || tapped[n] > 0;
      keys[n] = want;
    }
    busy ||= !calm(piano) || piano.pedal !== (damped ? 0 : 1);
    if (!busy && !dirty) return false;
    piano = advance(piano, dt, { keys, pedal: !damped, sticks });
    arrange();
    return true;
  };

  // The rows know which note a finger has met.
  const blackNotes = Array.from({ length: NOTES }, (_, n) => n).filter(isBlack);
  const noteOf = (object: Object3D, index: number): number | null => (object === sharps ? blackNotes[index] : [heads, headWood, tails, tailWood].includes(object as InstancedMesh) ? WHITES[index] : object === lever ? index : null);

  // --- ride: the push of a finger, from the key to the ear ----------------------------------------------------------------------------------------------------------------
  const keyAt = (t: number): number => 0.86 * smooth(0.02, 0.36, t) + 0.14 * smooth(0.36, 0.42, t);
  const hammerAt = (t: number): number => (t < 0.42 ? driven(Math.min(LET_GO.key, keyAt(t))) : t < 0.5 ? mix(1 - LET_GO.way, 1, (t - 0.42) / 0.08) : mix(1, CATCH, smooth(0.5, 0.56, t)));
  const px = rowX(LAST);
  const turned = (y: number, z: number, angle: number, py: number, pz: number, v: Vector3): Vector3 => v.set(px - 0.004, FLOOR + py + y * Math.cos(angle) - z * Math.sin(angle), pz + y * Math.sin(angle) + z * Math.cos(angle));
  const onKey = (t: number, z: number, v: Vector3): Vector3 => turned(0.012, z - KEY.pin, -keyAngle(keyAt(t)), PIN_Y, KEY.pin, v);
  const end1 = foot(LAST);
  const track = new Track()
    .run(0.2, (t, v) => onKey(t * 0.2, mix(0.02, KEY.pilot, smooth(0.15, 1, t)), v))
    .run(0.27, (t, v) => turned(mix(-0.012, 0.004, t), mix(KEY.pilot - LIFTER.pivot, jackZ, t), lifterAngle(keyAt(0.2 + 0.07 * t)), LIFTER.height, LIFTER.pivot, v))
    .run(0.35, (t, v) => turned(mix(0.004, jackTop, t), jackZ, 0, LIFTER.height - jackZ * Math.sin(lifterAngle(keyAt(0.27 + 0.08 * t))), LIFTER.pivot, v))
    .run(0.45, (t, v) => turned(mix(0.004, HAMMER.long, t), 0, (hammerAt(0.35 + 0.1 * t) - 1) * HAMMER.rest, HAMMER.height, HAMMER.pivot, v))
    .run(0.5, (t, v) => turned(HAMMER.long, mix(0, HAMMER.reach, t), (hammerAt(0.45 + 0.05 * t) - 1) * HAMMER.rest, HAMMER.height, HAMMER.pivot, v))
    .run(0.66, line([px, FLOOR + HAMMER.height + HAMMER.long, STRING - 0.004], [px, FLOOR + end1, STRING - 0.004]))
    .run(0.76, line([px, FLOOR + end1, STRING - 0.004], [px + 0.02, FLOOR + end1 - 0.01, 0.455]))
    .run(0.88, line([px + 0.02, FLOOR + end1 - 0.01, 0.455], [-0.02, FLOOR - 0.2, 0.452]))
    .run(0.95, line([-0.02, FLOOR - 0.2, 0.452], [0, FLOOR - 0.14, -0.1]))
    .run(1, line([0, FLOOR - 0.14, -0.1], [0, FLOOR + 0.22, -0.22]));

  return {
    root,
    home: { direction: [-3.6, 2.6, -8], target: [-0.15, 2.4, 1.1], size: [5.6, 5.3], apartZoom: 0.42, apartShift: [0, 0.35, -0.4] },
    footprint: [1.7, 1.9],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(now) {
      on = now;
      if (!now) {
        finger = 0;
        damped = true;
      }
      dirty = true;
    },
    input(control, value) {
      if (control === 'taste') finger = clamp(-value * 1.08);
      if (control === 'ton') {
        const next = WHITES[Math.round(clamp(value) * (WHITES.length - 1))];
        if (next !== chosen) dirty = true;
        chosen = next;
      }
      if (control === 'pedal' && value > 0.5) damped = !damped;
    },
    value: (control) => (control === 'ton' ? (7 - keyX(chosen) / WHITE) / (WHITES.length - 1) : 0),
    step,
    setExperiment(now) {
      // Show it at once: the key goes down by itself.
      if (now && !sticks) tapped[chosen] = 1.4;
      sticks = now;
    },
    tap(_, object, index = 0) {
      const note = object && riding === null ? noteOf(object, index) : null;
      if (note === null) return false;
      tapped[note] = 0.45;
      if (on && finger === 0) chosen = note;
      // Somebody who only looks also wants to hear the name of the key.
      return on;
    },
    pathAt: (t, v) => track.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        piano = rest();
      } else {
        if (riding === null) {
          piano = rest();
          tapped.fill(0);
        }
        riding = t;
        sticks = false;
        const ring = t < 0.5 ? 0 : 1 - 0.45 * smooth(0.5, 1, t);
        piano.notes[LAST] = { ...piano.notes[LAST], key: keyAt(t), hammer: hammerAt(t), free: t > 0.36, ring };
      }
      arrange();
    },
    sound: (): Sound => ({ tones: [], hiss: 0, strings: piano.notes.map((n, i) => ({ hz: pitch(i), count: n.hits, power: n.power, level: n.level })).filter((x) => x.count > 0) }),
  };
}
