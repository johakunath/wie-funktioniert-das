import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, Quaternion, SRGBColorSpace, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import {
  BEND, CHANNEL, FACE, FEELER, FLOORS, GATE, LOST, NOTE, OUTSIDE, SLOT, SPEED, TRAY, BIN,
  advance, machine, order, placeOn, still, take, way, type Kind, type Machine,
} from './motion';

const SCALE = 0.031; // one centimetre
const CUT = -8.2; // everything in front of this comes off
const DEEP = 13;
const PAPER = 0.12; // drawn twelve times as thick as it is
const FEEL = { pivot: [9.6, FEELER] as P2, arm: 1.6, r: 0.8, long: 8.2 };
const HINGE: P2 = [12.75, GATE - 0.3];
const WHEEL: P2 = [18, TRAY[1] - 6];
const INKS = ['#4E9A51', '#E58A2B', '#8258B5'] as const;
const TINTS = ['#DDEBCB', '#F8E2C0', '#E6DAF2'] as const;

// --- play money: own drawings, nothing like a real note ------------------------------------------------------------------------------------------------
const DIGITS: Record<string, string[]> = {
  '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
};
/** Fish, tree and star, each inside a square from -1 to 1. */
const motif = [
  (x: number, y: number): boolean => (((x + 0.2) / 0.72) ** 2 + (y / 0.46) ** 2 < 1 && Math.hypot(x + 0.55, y - 0.1) > 0.09) || (x > 0.4 && x < 0.95 && Math.abs(y) < (x - 0.35) * 0.85),
  (x: number, y: number): boolean => (Math.abs(x) < 0.13 && y < -0.3 && y > -0.95) || [-0.45, 0, 0.42].some((b, i) => y > b && Math.abs(x) < (0.72 - i * 0.14) * (1 - (y - b) / 0.62)),
  (x: number, y: number): boolean => {
    const a = (((Math.atan2(x, y) / (2 * Math.PI)) * 5) % 1 + 1) % 1;
    return Math.hypot(x, y) < 0.42 + 0.5 * Math.abs(a - 0.5) * 2 - 0.02;
  },
];
function print(kind: Kind): DataTexture {
  const [w, h, fine] = [256, 128, 3];
  const [paper, ink] = [new Color(TINTS[kind]), new Color(INKS[kind])].map((c) => c.convertLinearToSRGB());
  const text = ['5', '10', '20'][kind];
  const at = (x: number, y: number): number => {
    const edge = Math.min(x, w - x, y, h - y);
    if (edge < 5) return 0;
    if (edge < 9) return 1;
    if (motif[kind]((x - 188) / 44, (y - 64) / 44)) return 1;
    const size = 9;
    const wide = text.length * 6 * size - size;
    const [cx, cy] = [Math.floor((x - 78 + wide / 2) / size), 6 - Math.floor((y - 32) / size)];
    if (cy >= 0 && cy < 7 && cx >= 0 && cx < text.length * 6 && DIGITS[text[Math.floor(cx / 6)]][cy][cx % 6] === '1') return 1;
    // Fine waves over the whole note.
    return Math.abs(((y + 6 * Math.sin(x / 14)) % 16) - 8) < 1 ? 0.28 : 0;
  };
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let n = 0;
      for (let q = 0; q < fine * fine; q++) n += at(i + ((q % fine) + 0.5) / fine, j + (Math.floor(q / fine) + 0.5) / fine);
      const t = n / fine / fine;
      data.set([mix(paper.r, ink.r, t) * 255, mix(paper.g, ink.g, t) * 255, mix(paper.b, ink.b, t) * 255, 255], (j * w + i) * 4);
    }
  const map = new DataTexture(data, w, h);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/** A note that bends with its way. It is laid anew in every picture. */
class Ribbon {
  static readonly PARTS = 14;
  readonly mesh: Mesh;
  private readonly at = new Float32Array((Ribbon.PARTS + 1) * 12);
  constructor(material: MeshPhysicalMaterial, parent: Object3D) {
    const g = new BufferGeometry();
    const [uv, index]: [number[], number[]] = [[], []];
    // Front and back, each printed so that it can be read: on the way up from the front, on the pile from above.
    for (const back of [0, 1])
      for (let i = 0; i <= Ribbon.PARTS; i++) {
        const v = back ? 1 - i / Ribbon.PARTS : i / Ribbon.PARTS;
        uv.push(0, v, 1, v);
        const k = (back * (Ribbon.PARTS + 1) + i) * 2;
        if (i < Ribbon.PARTS) index.push(...(back ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2]));
      }
    g.setAttribute('position', new BufferAttribute(this.at, 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.at.length), 3));
    g.setIndex(index);
    this.mesh = new Mesh(g, material);
    this.mesh.userData.moves = true;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  lay(place: (u: number) => P2, z = 0): void {
    for (let i = 0; i <= Ribbon.PARTS; i++) {
      const [x, y] = place((i / Ribbon.PARTS - 0.5) * NOTE.high);
      const pair = [x, y, z + NOTE.long / 2, x, y, z - NOTE.long / 2];
      this.at.set(pair, i * 6);
      this.at.set(pair, (Ribbon.PARTS + 1 + i) * 6);
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    this.mesh.visible = true;
  }
}

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#E6E1D5', 0.42, 0, { clearcoat: 0.5 });
  const armour = palette.shell('#5E6E78', 0.4, 0.55);
  const trim = palette.shell('#2F7378', 0.4, 0, { clearcoat: 0.5 });
  const tin = palette.shell('#AEB8BC', 0.35, 0.7);
  const dark = palette.solid('#2B3134', 0.6);
  const rubber = palette.solid('#33383B', 0.85);
  const brass = palette.solid('#D3A548', 0.35, 0.8);
  const belt = palette.solid('#454B4F', 0.75);
  const board = palette.solid('#2F6E4E', 0.55);
  const teal = palette.solid('#2F8288', 0.5);
  const guide = palette.solid('#DDE6E8', 0.15, 0, { transparent: true, opacity: 0.3, side: 2, depthWrite: false });
  const orange = palette.solid('#E9862F', 0.5, 0, { clearcoat: 0.4 });
  const inks = INKS.map((c) => palette.solid(c, 0.5, 0, { clearcoat: 0.3 }));
  const paperOf = ([0, 1, 2] as Kind[]).map((k) => palette.solid('#FFFFFF', 0.85, 0, { map: print(k) }));

  const arcAt = (x: number, y: number, r: number, from: number, to: number, n = 16): Corner[] => Array.from({ length: n + 1 }, (_, i): Corner => [x + r * Math.cos(from + ((to - from) * i) / n), y + r * Math.sin(from + ((to - from) * i) / n)]);
  const rect = (x0: number, x1: number, y0: number, y1: number, r = 0): Corner[] => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];
  const slab = (outline: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh =>
    kit.plate(shape(outline, ...holes.map((h) => [...h].reverse())), z1 - z0, material, parent, (z0 + z1) / 2, 0.02);
  /** Part of a wall that runs round: outline from corner a to corner b, and back on the inside. */
  const run = (outer: Corner[], inner: Corner[], a: number, b: number): Corner[] => [...outer.slice(a, b + 1), ...inner.slice(a, b + 1).reverse()];
  /** Belt round two pulleys of the same size. */
  const loop = (a: P2, b: P2, r: number, z: number, wide: number, parent: Object3D): void => {
    const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const round = (q: number): Corner[] => [...arcAt(b[0], b[1], q, dir - Math.PI / 2, dir + Math.PI / 2), ...arcAt(a[0], a[1], q, dir + Math.PI / 2, dir + 1.5 * Math.PI)];
    slab(round(r), z - wide / 2, z + wide / 2, belt, parent, round(r - 0.18));
  };
  const Z = NOTE.long / 2 + 0.6; // half the width of all openings for notes

  // --- safe: floor, back and roof stay, the near wall and the door come off ----------------------------------------------------------------------------------------
  const [SX0, SX1, SY] = [-36, 22, 74];
  const [safe, safeNear] = [kit.piece('tresor'), kit.piece('tresor', [-66, 0, 8])];
  const around: Corner[] = [[15.8, SY], [9.4, SY], [SX0, SY], [SX0, 0], [SX1, 0]];
  const within: Corner[] = [[15.8, SY - 3.2], [9.4, SY - 3.2], [SX0 + 3.2, SY - 3.2], [SX0 + 3.2, 2.6], [SX1, 2.6]];
  const lintel: Corner[] = rect(15.8, SX1, SY - 3.2, SY);
  const wholeSafe: Corner[] = [[SX1, SY], ...around.slice(2), ...within.slice(2).reverse(), [SX1, SY - 3.2]];
  slab(run(around, within, 1, 4), CUT, Z, armour, safe);
  slab(lintel, CUT, Z, armour, safe);
  slab(wholeSafe, Z - 0.04, DEEP, armour, safe);
  slab(rect(SX0 + 3, SX1, 2.4, SY - 3), DEEP - 3, DEEP - 0.02, armour, safe);
  kit.face(shape(run(around, within, 1, 4)), cut, safe, CUT - 0.03);
  kit.face(shape(lintel), cut, safe, CUT - 0.03);
  slab(wholeSafe, -DEEP, CUT + 0.02, armour, safeNear);
  slab(rect(SX0 + 3, SX1, 2.4, SY - 3), -DEEP + 0.02, -DEEP + 3, armour, safeNear);
  const door = kit.piece('tuer', [30, 0, 4]);
  kit.box([3, SY - 0.4, 2 * DEEP], armour, door, [SX1 + 1.5, SY / 2, 0], 0.5);
  kit.box([2.4, SY - 7, 2 * DEEP - 7], armour, door, [SX1 - 1.1, SY / 2, 0], 0.4);
  for (const y of [14, 37, 60]) for (const z of [-1, 1]) kit.bar('z', 1, 2.6, chrome, door, [SX1 - 1, y, z * (DEEP - 4.4)], 18);
  kit.bar('x', 3.4, 0.8, steelDark, door, [SX1 + 3.3, 41, 0], 32);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * Math.PI + 0.5;
    kit.rod([SX1 + 4, 41, 0], [SX1 + 5, 41 + 4.6 * Math.cos(a), 4.6 * Math.sin(a)], 0.55, chrome, door, 14);
    kit.ball(0.95, black, door, [SX1 + 5, 41 + 4.6 * Math.cos(a), 4.6 * Math.sin(a)]);
  }

  // --- upper part with the front ------------------------------------------------------------------------------------------------------------------------------------------
  const [head, headNear] = [kit.piece('gehaeuse', [0, 0, 0]), kit.piece('gehaeuse', [-66, 0, 8])];
  const skin: Corner[] = [[15.8, SY], [28, SY], [SLOT, 81], [SLOT, 87.4], [SLOT, 92.6], [SLOT, 95], [41, 97.4], [41, 99.4], [33, 104], [27, 133], [22, 138], [SX0, 138], [SX0, SY], [9.4, SY]];
  const lining = inset(skin, 1.2);
  const pieces = [run(skin, lining, 0, 3), run(skin, lining, 4, 13)];
  for (const p of pieces) {
    slab(p, CUT, Z, paint, head);
    kit.face(shape(p), cut, head, CUT - 0.03);
  }
  slab(skin, Z - 0.04, DEEP, paint, head, lining);
  slab(lining, DEEP - 1.2, DEEP - 0.02, paint, head);
  slab(skin, -DEEP, CUT + 0.02, paint, headNear, lining);
  slab(lining, -DEEP + 0.02, -DEEP + 1.2, paint, headNear);
  // A teal frame round the slot.
  kit.box([0.5, 1.2, 2 * Z + 3], trim, head, [SLOT + 0.2, 93.4, 0], 0.15);
  for (const z of [-1, 1]) kit.box([0.5, 13, 1.4], trim, head, [SLOT + 0.2, 87.4, z * (Z + 0.8)], 0.15);

  // Screen, keys and card reader sit on slanting faces: x is the way out of the face.
  const slanted = (part: string, at: P2, turn: number, apart: P3): Object3D => {
    const p = kit.piece(part, apart);
    const g = new Group();
    g.position.set(at[0], at[1], 0);
    g.rotation.z = turn;
    p.add(g);
    return g;
  };
  const LEAN = Math.atan2(6, 29);
  const screen = slanted('bildschirm', [30, 118.5], LEAN, [16, 6, 0]);
  kit.box([1.4, 23, 18], dark, screen, [0.2, 1, -2], 0.4);
  const lit = palette.solid('#1F4A55', 0.3, 0, { emissive: '#2B6E7C', emissiveIntensity: 0.5 });
  kit.box([0.3, 20.6, 15.6], lit, screen, [0.95, 1, -2], 0.1);
  const pictures = ([0, 1, 2] as Kind[]).map((k) => {
    const m = palette.solid('#FFFFFF', 0.5, 0, { map: paperOf[k].map, emissive: '#FFFFFF', emissiveMap: paperOf[k].map, emissiveIntensity: 0.25 });
    const picture = new Mesh(new BufferGeometry(), m);
    const [a, b] = [5, 2.55];
    picture.geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, -b, a, 0, -b, -a, 0, b, -a, 0, b, a]), 3));
    picture.geometry.setAttribute('normal', new BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), 3));
    picture.geometry.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    picture.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    picture.position.set(1.16, -5.3 + k * 6.3, -2);
    picture.userData.moves = true;
    screen.add(picture);
    return m;
  });
  const keys = slanted('tasten', [37, 101.7], 1.048, [14, 0, -4]);
  kit.box([0.5, 8, 11], steelDark, keys, [0.1, 0, -2.5], 0.2);
  for (let i = 0; i < 12; i++) kit.box([0.7, 1.4, 2.2], i % 4 === 3 ? inks[Math.floor(i / 4)] : steel, keys, [0.55, 2.4 - 2.4 * Math.floor(i / 4), 1.1 - 2.5 * (i % 4)], 0.18);
  const reader = slanted('karte', [30, 118.5], LEAN, [16, 6, 6]);
  const glowing = palette.solid('#8BE0A0', 0.4, 0, { emissive: '#3FCB6B', emissiveIntensity: 0.6 });
  kit.box([1.6, 3.2, 4.6], glowing, reader, [0.6, -6, 9.7], 0.5);
  kit.box([1.2, 0.36, 3.6], black, reader, [1, -6, 9.7], 0.05);
  kit.box([7, 2.6, 4], dark, reader, [-4, -6, 9.7], 0.3);
  kit.box([4.4, 0.14, 3.4], orange, reader, [2.6, -6, 9.7], 0.03);

  // --- boxes with notes ------------------------------------------------------------------------------------------------------------------------------------------------------------
  const sheets = 52;
  const stocks = new InstancedMesh(new BoxGeometry(0.36, NOTE.high, NOTE.long), palette.solid('#FFFFFF', 0.9), sheets * 3);
  const matrix = new Matrix4();
  const first: Ribbon[] = [];
  for (const k of [0, 1, 2] as Kind[]) {
    const y = FLOORS[k];
    const away: P3 = [0, 0, -34];
    const box = kit.piece('kassette', away);
    const near = kit.piece('kassette', away);
    const profile: Corner[] = [[-29, y], [8.4, y], [8.4, y + 0.6], [-28.4, y + 0.6], [-28.4, y + 12.3], [3, y + 12.3], [3, y + 12.9], [-29, y + 12.9]];
    slab(profile, -7.6, 7.6, tin, box);
    kit.face(shape(profile), cut, box, -7.63);
    slab(rect(-29, 8.4, y, y + 12.9), 7.56, 8.1, tin, box);
    slab(rect(-29, 8.4, y, y + 12.9), -8.15, -7.6, tin, near);
    kit.lid(near, [0, 0, -2]);
    for (const z of [-4, 4]) kit.box([35, 1.75, 1.4], steelDark, box, [-10.8, y + 1.47, z], 0.1);
    kit.box([0.7, 5, 9], inks[k], box, [-29.3, y + 6.4, 0], 0.2);
    kit.box([1.4, 1, 6], dark, box, [-30.2, y + 6.4, 0], 0.3);
    // Plate and spring that push the notes forward.
    const pusher = kit.piece('schieber', away);
    const back = FACE - sheets * 0.5;
    kit.box([0.6, 9, 12], orange, pusher, [back - 0.4, y + 6.6, 0], 0.15);
    kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => new Vector3(-28.3 + ((back + 27.6) * i) / 72, y + 6.4 + 2.4 * Math.sin((i / 12) * 2 * Math.PI), 2.4 * Math.cos((i / 12) * 2 * Math.PI)))), 144, 0.2, 8), chrome, pusher);
    const notes = kit.piece('scheine', away);
    if (k === 0) notes.add(stocks);
    for (let i = 0; i < sheets; i++) {
      const j = Math.sin(i * 12.9 + k * 5) * 0.5;
      matrix.makeScale(1, 1 - 0.012 * (1 + j), 1 - 0.008 * (1 - j));
      matrix.setPosition(FACE - 0.24 - i * 0.5, y + 6 + 0.06 * j, 0.06 * j);
      stocks.setMatrixAt(k * sheets + i, matrix);
      stocks.setColorAt(k * sheets + i, new Color(i % 2 ? TINTS[k] : INKS[k]).lerp(new Color('#FFFFFF'), 0.35));
    }
    first.push(new Ribbon(paperOf[k], notes));
    first[k].lay((u) => [FACE, y + 6 + u]);
  }
  stocks.userData.moves = true;
  stocks.castShadow = stocks.receiveShadow = true;

  // --- rollers: rubber tyres on steel shafts, all turned by the same way ------------------------------------------------------------------------------------------------------------------
  interface Roller { x: number; y: number; r: number; turn: number }
  const sets: { at: Roller[]; tyre: InstancedMesh; mark: InstancedMesh; shaft: InstancedMesh }[] = [];
  const rollers = (part: string, apart: P3, at: Roller[], tyre: MeshPhysicalMaterial): void => {
    const g = kit.piece(part, apart);
    const make = (geometry: BufferGeometry, material: MeshPhysicalMaterial, n: number): InstancedMesh => {
      const m = new InstancedMesh(geometry.rotateX(Math.PI / 2), material, n);
      m.userData.moves = true;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    sets.push({
      at,
      tyre: make(new CylinderGeometry(1, 1, 1.9, 28), tyre, at.length * 2),
      mark: make(new CylinderGeometry(0.2, 0.2, 2, 12), tyre === rubber ? brass : dark, at.length * 2),
      shaft: make(new CylinderGeometry(0.42, 0.42, 16.6, 14), steel, at.length),
    });
  };
  // On the +x side of a note that runs up they turn one way, on the other side the other way.
  rollers('rollen', [10, 0, 0], FLOORS.flatMap((y): Roller[] => [{ x: FACE + 1.56, y: y + 5, r: 1.5, turn: -1 }, { x: FACE + 1.36, y: y + 10.8, r: 1.2, turn: -1 }]), rubber);
  rollers('gegenrolle', [3, 0, -10], FLOORS.map((y): Roller => ({ x: FACE - 1.18, y: y + 10.8, r: 1.2, turn: -0.12 })), brass);
  const idle = (x: number, y: number, turn = 1, r = 1): Roller => ({ x, y, r, turn });
  rollers('band', [18, 0, 0], [
    idle(13.4, 13.5, -1, 1.12), idle(13.4, 58, -1, 1.12), idle(13.4, 64.9, -1, 1.12), idle(13.4, 77, -1, 1.12), idle(13.4, FEELER, -1, 1.12),
    idle(10.94, 26.2), idle(10.94, 40.2), idle(10.94, 51.5), idle(10.94, 58), idle(10.94, 65.1), idle(10.94, 71.5), idle(10.94, 77),
    idle(6.6, GATE + BEND + 1.06, -1), idle(6.6, GATE + BEND - 1.06, 1),
    idle(10.94, WHEEL[1]), idle(WHEEL[0] - 7.06 * Math.SQRT1_2, WHEEL[1] + 7.06 * Math.SQRT1_2),
    idle(24.4, 88.86, -1), idle(31.4, 88.86, -1),
  ], rubber);
  const tracks = kit.piece('band', [18, 0, 0]);
  for (const z of [-4, 4]) {
    loop([13.4, 13.5], [13.4, 58], 1.3, z, 1.5, tracks);
    loop([13.4, 64.9], [13.4, 77], 1.3, z, 1.5, tracks);
    loop([24.4, 88.86], [31.4, 88.86], 1.06, z, 1.2, tracks);
  }
  const press = kit.piece('band', [18, 0, 0]);
  for (const z of [-4, 4]) loop([21, 92.4], [31.4, 92.4], 1, z, 1.2, press);
  for (const x of [21, 31.4]) {
    kit.bar('z', 0.8, 11, rubber, press, [x, 92.4, 0], 24);
    kit.bar('z', 0.42, 16.6, steel, press, [x, 92.4, 0], 14);
  }
  // The big wheel that turns the notes from upright to lying.
  const wheel = kit.piece('umlenkrad', [18, 0, 0]);
  const spokes = Array.from({ length: 5 }, (_, i): Corner[] => arcAt(3.5 * Math.cos((i / 5) * 2 * Math.PI), 3.5 * Math.sin((i / 5) * 2 * Math.PI), 1.25, 0, 2 * Math.PI, 20).slice(0, -1));
  for (const z of [-4, 4]) slab(arcAt(0, 0, 5.9, 0, 2 * Math.PI, 64).slice(0, -1), z - 0.7, z + 0.7, orange, wheel, ...spokes);
  kit.bar('z', 0.8, 17, steel, wheel, [0, 0, 0], 20);

  // --- feeler and gate ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const feeler = kit.piece('fuehler', [4, 0, -14]);
  const roll = kit.piece(null, [0, 0, 0], feeler);
  kit.bar('z', FEEL.r, 14.8, chrome, roll, [FEEL.arm, 0, 0], 24);
  kit.rod([FEEL.arm, 0, -7.75], [0, 0, -7.75], 0.24, brass, feeler, 12);
  kit.rod([0, 0, -7.75], [-FEEL.long, 0, -7.75], 0.26, orange, feeler, 12, 0.08);
  kit.bar('z', 0.5, 0.7, steelDark, feeler, [0, 0, -7.75], 20);
  const scale = kit.piece('fuehler', [4, 0, -14]);
  slab(arcAt(0, 0, 9, Math.PI - 0.32, Math.PI + 0.12, 14).concat(arcAt(0, 0, 7.4, Math.PI + 0.12, Math.PI - 0.32, 14)).map(([x, y]): Corner => [x + FEEL.pivot[0], y + FEEL.pivot[1]]), -7.4, -7.1, black, scale);
  const swing = (n: number): number => -(n * PAPER) / FEEL.arm;
  const lamps = [1, 2].map((n) => {
    const m = palette.solid(n === 1 ? '#3E6B49' : '#7A4A22', 0.4, 0, { emissive: n === 1 ? '#37D25F' : '#FF8A1F', emissiveIntensity: 0 });
    const a = Math.PI - (n === 1 ? 0.075 : 0.15);
    kit.bar('z', 0.36, 0.5, m, scale, [FEEL.pivot[0] + 8.55 * Math.cos(a), FEEL.pivot[1] + 8.55 * Math.sin(a), -7.45], 20);
    return m;
  });
  const gate = kit.piece('weiche', [6, 0, -14]);
  // Its hollow side is the way into the box when it is turned.
  const blade = (q: number, to: number, back: boolean): Corner[] => {
    const c = arcAt(CHANNEL - BEND - HINGE[0], GATE - HINGE[1], q, 0.02, to, 14);
    return back ? c.reverse() : c;
  };
  slab([...blade(BEND + 0.62, 0.92, false), ...blade(BEND + 0.22, 1.02, true)], -6.8, 6.8, orange, gate);
  kit.bar('z', 0.42, 17, steel, gate, [0, 0, 0], 16);
  kit.bar('z', 1, 2.2, dark, kit.piece('weiche', [6, 0, -14]), [HINGE[0], HINGE[1], 8.6], 24);
  // Clear plates lead the notes round the corners.
  const lead = kit.piece('band', [18, 0, 0]);
  const sheet = (points: P2[]): void => {
    const [at, idx]: [number[], number[]] = [[], []];
    points.forEach(([x, y], i) => {
      at.push(x, y, 6.6, x, y, -6.6);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new Mesh(g, guide);
    m.userData.moves = true;
    lead.add(m);
  };
  for (const y of FLOORS) {
    sheet(Array.from({ length: 13 }, (_, i): P2 => {
      const t = 0.24 + (i / 12) * 0.62;
      return [FACE + (CHANNEL - FACE) * (t * t * (3 - 2 * t)) - 0.32, y + 10 + 7 * t];
    }));
  }
  sheet(arcAt(CHANNEL - BEND, GATE, BEND - 0.3, 0.4, Math.PI / 2, 12) as P2[]);
  sheet(arcAt(WHEEL[0], WHEEL[1], 6.35, Math.PI - 0.22, Math.PI / 2 + 1, 12) as P2[]);
  sheet([[2.5, 89.8], [10.6, 89.8]]);

  // --- the two boxes for what does not go out -----------------------------------------------------------------------------------------------------------------------------------------------------
  const bin = kit.piece('fehlkasten', [-34, 0, -6]);
  const binWall: Corner[] = [[-21, 49], [-0.6, 49], [-0.6, 59.6], [-1.3, 59.6], [-1.3, 49.7], [-20.3, 49.7], [-20.3, 61], [-21, 61]];
  slab(binWall, -7.6, 7.9, teal, bin);
  slab(rect(-21, -0.6, 49, 59.6), 7.86, 8.5, teal, bin);
  const forgotten = kit.piece('vergessen', [-34, 6, -6]);
  const lostWall: Corner[] = [[-16, 88.6], [1, 88.6], [1, 89.3], [-15.3, 89.3], [-15.3, 96], [-16, 96]];
  slab(lostWall, -7.6, 7.9, teal, forgotten);
  slab(rect(-16, 1, 88.6, 96), 7.86, 8.5, teal, forgotten);

  // --- computer, motor ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const brain = kit.piece('rechner', [-30, 12, 0]);
  kit.box([22, 24, 1], board, brain, [-22, 116, 9], 0.2);
  for (const [x, y, a, b] of [[-27, 121, 6, 6], [-17.5, 122, 5, 3], [-17.5, 116, 5, 5], [-27, 112, 7, 3], [-18, 108, 6, 3]]) kit.box([a, b, 1.2], black, brain, [x, y, 8], 0.15);
  for (let i = 0; i < 6; i++) kit.box([0.6, 2.4, 0.9], brass, brain, [-30 + i * 1.6, 106.6, 8.1], 0.05);
  kit.box([1.6, 27, 3], dark, brain, [-34, 116, 9], 0.3);
  const ready = palette.solid('#8BE0A0', 0.4, 0, { emissive: '#3FCB6B', emissiveIntensity: 0.8 });
  for (let i = 0; i < 3; i++) kit.bar('z', 0.5, 0.4, i ? ready : inks[1], brain, [-14 + i * 1.6, 126, 8.2], 16);
  const cable = (points: P3[]): void => void kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal'), 40, 0.3, 8), black, brain);
  cable([[-11, 112, 9], [-4, 106, 9.6], [2, 90, 9.8], [6, 78, 9.6], [12.7, 68, 9.6], [12.75, 60, 9.8]]);
  cable([[-11, 120, 9], [4, 124, 9], [18, 122, 6], [28.6, 119, 0]]);
  const motor = kit.piece('motor', [-14, 4, -6]);
  kit.bar('z', 3.4, 9, steelDark, motor, [0, 80, 2], 36);
  kit.bar('z', 3.5, 1.2, orange, motor, [0, 80, -2.2], 36);
  kit.bar('z', 0.5, 4, steel, motor, [0, 80, 8.4], 16);
  kit.box([7, 1, 8], steelDark, motor, [0, 76, 2], 0.2);
  const spin = kit.piece('motor', [-14, 4, -6]);
  kit.bar('z', 1.4, 1.2, brass, spin, [0, 0, 9.4], 28);
  {
    // Belt from the small pulley on the motor to a big one on the wheel.
    const [a, b, ra, rb]: [P2, P2, number, number] = [[0, 80], WHEEL, 1.55, 4.2];
    const [d, tilt] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.atan2(b[1] - a[1], b[0] - a[0])];
    const lean = Math.acos((ra - rb) / d);
    const round = (e: number): Corner[] => [...arcAt(b[0], b[1], rb + e, tilt - lean, tilt + lean, 30), ...arcAt(a[0], a[1], ra + e, tilt + lean, tilt + 2 * Math.PI - lean, 16)];
    slab(round(0), 8.9, 9.9, belt, motor, round(-0.2));
    kit.bar('z', 4, 1.2, brass, wheel, [0, 0, 9.4], 40);
  }

  // --- slot -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const shutter = kit.piece('klappe', [8, 0, -4]);
  kit.box([0.4, 5.4, 2 * Z], steel, shutter, [SLOT + 0.24, 90, 0], 0.1);

  // --- notes on their way --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const cash = kit.piece('geld', [18, 0, 0]);
  const pool = ([0, 1, 2] as Kind[]).map((k) => Array.from({ length: 9 }, () => new Ribbon(paperOf[k], cash)));
  const waste = kit.piece('geld', [-34, 0, -6]);
  const wasted = ([0, 1, 2] as Kind[]).map((k) => Array.from({ length: 8 }, () => new Ribbon(paperOf[k], waste)));
  const left = kit.piece('geld', [-34, 6, -6]);
  const leftOver = ([0, 1, 2] as Kind[]).map((k) => Array.from({ length: 6 }, () => new Ribbon(paperOf[k], left)));

  kit.lid(safeNear, [0, 0, -14]);
  kit.lid(headNear, [0, 0, -14]);
  kit.lid(door, [14, 0, 0]);
  kit.bake();

  let now: Machine = machine();
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let sticky = false;
  let knocks = 0;
  let riding: number | null = null;

  // --- the ride: the same calculation, recorded once ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const film: Machine[] = [];
  let marks: number[] = [];
  const develop = (): void => {
    if (film.length) return;
    let m = order(order(order(machine(), 0), 1), 2);
    const w = way(0, true);
    const reach = (s: number): number => film.findIndex((f) => (f.running[0]?.kind === 0 ? f.running[0].s : f.pile.length ? 1e9 : 0) >= s);
    for (let i = 0; i < 1500 && m.phase !== 'wait'; i++) {
      film.push(m);
      m = advance(m, 1 / 60, false);
    }
    film.push(m);
    marks = [Math.max(0, reach(0.01) - 12), reach(5.5), reach(26), reach(w.feeler), reach(w.gate + 2.4), reach(w.long), film.findIndex((f) => f.pile.length === 3), film.length - 1];
  };
  const STOPS = [0, 0.13, 0.3, 0.44, 0.57, 0.76, 0.86, 1];
  const filmAt = (s: number): Machine => {
    develop();
    let i = 0;
    while (i < STOPS.length - 2 && s > STOPS[i + 1]) i++;
    const f = mix(marks[i], marks[i + 1], clamp((s - STOPS[i]) / (STOPS[i + 1] - STOPS[i])));
    const a = Math.min(film.length - 1, Math.floor(f));
    return f > a && a < film.length - 1 ? advance(film[a], (f - a) / 60, false) : film[a];
  };

  /** Middle of the bundle, and how much of it is still there. */
  const bundleAt = (b: number): { x: number; y: number; size: number } => {
    if (b <= 0) return { x: mix(TRAY[0], LOST[0], -b), y: TRAY[1], size: 1 };
    if (b <= 1) return { x: mix(TRAY[0], OUTSIDE, b), y: TRAY[1], size: 1 };
    const t = smooth(1, 2, b);
    return { x: OUTSIDE + 16 * t, y: TRAY[1] - 1.5 * t, size: 1 - smooth(0.5, 1, t) };
  };
  const quaternion = new Quaternion();
  const axis = new Vector3(0, 0, 1);

  const arrange = (): void => {
    const m = riding === null ? now : filmAt(riding);
    // Rollers
    for (const set of sets) {
      set.at.forEach((r, i) => {
        const a = (r.turn * m.run) / r.r;
        quaternion.setFromAxisAngle(axis, a);
        matrix.compose(new Vector3(r.x, r.y, 0.6), quaternion, new Vector3(1, 1, 1));
        set.shaft.setMatrixAt(i, matrix);
        for (const s of [0, 1]) {
          const z = s ? 4 : -4;
          matrix.compose(new Vector3(r.x, r.y, z), quaternion, new Vector3(r.r, r.r, 1));
          set.tyre.setMatrixAt(i * 2 + s, matrix);
          matrix.makeTranslation(r.x + 0.68 * r.r * Math.cos(a), r.y + 0.68 * r.r * Math.sin(a), z);
          set.mark.setMatrixAt(i * 2 + s, matrix);
        }
      });
      for (const mesh of [set.shaft, set.tyre, set.mark]) mesh.instanceMatrix.needsUpdate = true;
    }
    kit.put(wheel, WHEEL[0], WHEEL[1], 0, -m.run / 5.9);
    kit.put(spin, 0, 80, 0, (-m.run / 5.9) * (4.2 / 1.55));

    // Feeler and gate
    kit.put(feeler, FEEL.pivot[0] - 0.04, FEEL.pivot[1], 0, swing(m.feeler));
    kit.put(gate, HINGE[0], HINGE[1], 0, -0.62 * (1 - m.gate));
    lamps[0].emissiveIntensity = m.lamp === 'good' ? 1.6 : 0;
    lamps[1].emissiveIntensity = m.lamp === 'bad' ? 1.9 : 0;
    kit.put(shutter, 0, -5.1 * smooth(0, 1, m.shutter), 0);
    const thick = m.pile.length * PAPER;
    kit.put(press, 0, m.phase === 'fetch' ? 0 : -Math.max(0, 1.32 - thick) * smooth(0, 1, m.shutter), 0);
    for (const k of [0, 1, 2] as Kind[]) pictures[k].emissiveIntensity = m.want.includes(k) || m.running.some((n) => n.kind === k) ? 0.95 : 0.25;

    // Notes
    const used = [0, 0, 0];
    for (const set of pool) for (const r of set) r.mesh.visible = false;
    for (const n of m.running) {
      const w = way(n.kind, n.good !== false);
      // Lying notes come down on what is already there.
      const land = n.good === false ? 0 : (m.pile.length * PAPER) * smooth(w.long - 9, w.long, n.s);
      for (let twin = 0; twin < (n.double ? 2 : 1); twin++) {
        const ribbon = pool[n.kind][used[n.kind]++];
        if (!ribbon) continue;
        const shift = twin * 0.7;
        ribbon.lay((u) => {
          const [x, y] = placeOn(w, Math.max(-4, n.s + u - shift));
          return [x - twin * PAPER * 1.6 * clamp((60 - y) / 10, 0.4, 1), y + land + twin * PAPER * clamp((y - 60) / 4)];
        }, twin * 0.5);
      }
    }
    const { x, y, size } = bundleAt(m.bundle);
    m.pile.forEach((k, i) => {
      const ribbon = pool[k][used[k]++];
      if (!ribbon) return;
      const skew = 0.25 * Math.sin(i * 2.3);
      ribbon.lay((u) => [x + (u + skew) * size, y + (i + 0.5) * PAPER], 0.3 * Math.sin(i * 4.1));
      ribbon.mesh.visible = size > 0.02;
    });
    // Thrown out, and forgotten: only the newest are shown.
    const lying = (sets: Ribbon[][], kinds: Kind[], at: P2, wild: number): void => {
      const seen = [0, 0, 0];
      for (const set of sets) for (const r of set) r.mesh.visible = false;
      kinds.forEach((k, i) => {
        const ribbon = sets[k][seen[k]++];
        const skew = wild * Math.sin(i * 5.3 + 0.4);
        ribbon?.lay((u) => [at[0] + u + skew, at[1] + i * PAPER * 1.4 + wild * 0.05 * Math.cos(u + i)], wild * 0.4 * Math.cos(i * 3.1));
      });
    };
    lying(wasted, m.bin.flatMap((b) => (b.double ? [b.kind, b.kind] : [b.kind])).slice(-8), [BIN[0], BIN[1] - 0.4], 1.3);
    lying(leftOver, m.lost.slice(-6), [LOST[0], 89.6], 0.3);
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    const before = now;
    now = advance(now, dt, sticky);
    if (now.landed !== before.landed || now.running.length > before.running.length) knocks++;
    if (still(before, now)) return false;
    arrange();
    return true;
  };

  arrange();

  const bodyAt = new Vector3();
  return {
    root,
    home: { direction: [6.4, 3.2, -8], target: [-1 * SCALE, 68 * SCALE, 0], size: [98 * SCALE, 142 * SCALE], apartZoom: 0.36, apartShift: [-12 * SCALE, 4 * SCALE, 0], cutZoom: -0.1, cutShift: [2 * SCALE, -4 * SCALE, 0] },
    footprint: [36 * SCALE, 17 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning() {},
    input(control, value) {
      const kind = ['fuenf', 'zehn', 'zwanzig'].indexOf(control);
      if (kind >= 0 && value) now = order(now, kind as Kind);
    },
    value: () => 0,
    step,
    setExperiment(next) {
      if (next === sticky) return;
      sticky = next;
      // The machine shows at once what it does with two that stick together.
      if (next && !now.want.length && !now.running.length) now = order(now, 1);
    },
    tap(part) {
      if (part !== 'geld' || now === take(now)) return false;
      now = take(now);
      return true;
    },
    sound: () => ({ tones: [], hiss: (0.05 * Math.abs(now.speed)) / SPEED, knock: { count: knocks, hz: 620, power: 0.4 } }),
    pathAt(s, out) {
      const m = filmAt(clamp(s));
      const hero = m.running[0]?.kind === 0 ? m.running[0] : null;
      if (hero) bodyAt.set(...placeOn(way(0, true), hero.s), 0);
      else if (m.pile.length) bodyAt.set(bundleAt(m.bundle).x, bundleAt(m.bundle).y + PAPER, 0);
      else bodyAt.set(FACE, FLOORS[0] + 6, 0);
      return out.copy(bodyAt).multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      riding = s;
      arrange();
    },
  };
}
