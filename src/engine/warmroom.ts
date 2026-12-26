import { BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Matrix4, SphereGeometry, TubeGeometry, Vector3, type Mesh, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P3 } from './kit';
import { Specks } from './light';
import { clamp, mix } from './opening';
import type { Phases } from './types';
import { heatColour, type WarmFloor } from './warmfloor';

/** What a heated room looks like, for all heatings. All sizes in centimetres. */

export const box = (x0: number, x1: number, y0: number, y1: number, r = 0): Corner[] => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];
export const arc = (x: number, y: number, r: number, from: number, to: number, n = 20): Corner[] => Array.from({ length: n + 1 }, (_, i): Corner => [x + r * Math.cos(from + ((to - from) * i) / n), y + r * Math.sin(from + ((to - from) * i) / n)]);
/** Always the same number between 0 and 1 for the same `n`. */
export const noise = (n: number): number => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Plate between two depths, with holes. */
export const slab = (kit: Kit, corners: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh =>
  kit.plate(shape(corners, ...holes.map((h) => [...h].reverse())), z1 - z0, material, parent, (z0 + z1) / 2, 0.08);
/** Pipe or cable through these points. */
export const pipe = (kit: Kit, points: P3[], r: number, material: MeshPhysicalMaterial, parent: Object3D, fine: number, around = 12): Mesh =>
  kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), fine, r, around), material, parent);

/** How far the layers of the floor sink when the thing is pulled apart. */
export const SINK = { screed: -15, pipe: -29, foam: -42, slab: -56 };

/** Concrete, foam, screed and tiles, opened in steps, and the warmth of each tile as a colour. */
export class FloorLayers {
  private readonly heat: InstancedMesh;
  private readonly material: MeshPhysicalMaterial;
  private readonly matrix = new Matrix4();
  private readonly colour = new Color();

  constructor(kit: Kit, private readonly floor: WarmFloor, /** Tiles are gone in front of the first line, screed in front of the second. */ private readonly step: { tiles: number; screed: number }) {
    const { palette } = kit;
    const stone = ['#CDBDA3', '#C5B499', '#D3C5AD'].map((c) => palette.shell(c, 0.55, 0, { clearcoat: 0.25 }));
    const screed = palette.shell('#A9A69E', 0.95);
    const [x0, x1, z0, z1] = [floor.x0, floor.x0 + floor.nx * floor.tile, floor.z0, floor.z0 + floor.nz * floor.tile];
    const layer = (y0: number, y1: number, from: number, to: number, material: MeshPhysicalMaterial, parent: Object3D): void =>
      void kit.box([x1 - x0, y1 - y0, to - from], material, parent, [(x0 + x1) / 2, (y0 + y1) / 2, (from + to) / 2], 0);
    const edge = (y0: number, y1: number, z: number, fill: MeshPhysicalMaterial, parent: Object3D): void => {
      kit.face(shape(box(x0, x1, y0, y1)), palette.cut, parent, z - 0.03);
      kit.face(shape(inset(box(x0, x1, y0, y1), 0.7)), fill, parent, z - 0.06);
    };
    layer(0, 6, z0, z1, palette.solid('#7F8483', 0.95), kit.piece('decke', [0, SINK.slab, 0]));
    const foam = kit.piece('daemmung', [0, SINK.foam, 0]);
    layer(6, 10.6, z0, z1, palette.solid('#F0E3B4', 0.9), foam);
    layer(10.6, 10.85, z0, z1, palette.solid('#C9CFD0', 0.35, 0.5), foam);
    const [screedFar, screedNear] = [kit.piece('estrich', [0, SINK.screed, 0]), kit.piece('estrich', [0, SINK.screed, 0])];
    layer(10.9, 17, step.screed, z1, screed, screedFar);
    layer(10.9, 17, z0, step.screed, screed, screedNear);
    kit.lid(screedNear, [0, 0, -30]);
    edge(10.9, 17, step.screed, screed, screedFar);
    const [tilesFar, tilesNear] = [kit.piece('fliesen'), kit.piece('fliesen')];
    for (let i = 0; i * 24 < x1 - x0 - 1; i++)
      for (let k = 0; k * 24 < z1 - z0; k++) {
        const [a, b] = [x0 + i * 24, Math.min(x1, x0 + (i + 1) * 24)];
        const to = z1 - k * 24;
        const from = Math.max(z0, to - 24);
        kit.box([b - a - 0.4, 1.2, to - from - 0.4], stone[Math.floor(noise(i * 7 + k) * 3)], to <= step.tiles ? tilesNear : tilesFar, [(a + b) / 2, 17.9, (from + to) / 2], 0.25);
      }
    layer(17.32, 18.2, step.tiles, z1, stone[1], tilesFar);
    layer(17.32, 18.2, z0, step.tiles, stone[1], tilesNear);
    kit.lid(tilesNear, [0, 14, -46]);
    edge(17.3, 18.5, step.tiles, stone[1], tilesFar);

    this.material = palette.solid('#FFFFFF', 0.8, 0, { transparent: true });
    this.heat = new InstancedMesh(new BoxGeometry(floor.tile - 0.25, 0.28, floor.tile - 0.25), this.material, floor.nx * floor.nz);
    this.heat.receiveShadow = true;
    kit.piece('waerme', [0, SINK.screed * 0.5, 0]).add(this.heat);
  }

  draw({ warm }: WarmFloor, phases: Phases): void {
    const { heat, material, floor, step, matrix, colour } = this;
    heat.visible = phases.cut > 0.02;
    material.opacity = mix(1, 0.5, phases.glass);
    material.depthWrite = phases.glass < 0.3;
    // Where the screed is taken away there is nothing to be warm.
    const bare = phases.cut * (1 - clamp(phases.apart * 3)) > 0.4 && phases.glass < 0.5;
    for (let k = 0; k < floor.nz; k++)
      for (let i = 0; i < floor.nx; i++) {
        const z = floor.z0 + (k + 0.5) * floor.tile;
        if (z > step.screed || !bare) matrix.makeTranslation(floor.x0 + (i + 0.5) * floor.tile, 17.15, z);
        else matrix.makeScale(0, 0, 0);
        heat.setMatrixAt(k * floor.nx + i, matrix);
        heat.setColorAt(k * floor.nx + i, heatColour(warm[k * floor.nx + i], colour));
      }
    heat.instanceMatrix.needsUpdate = true;
    heat.instanceColor!.needsUpdate = true;
  }
}

/** A board with a glass tube on a wall whose front is at z. The column climbs by `degree` for each degree. */
export class Thermometer {
  private readonly fluid: Mesh;
  constructor(kit: Kit, part: string, private readonly at: P3, private readonly scale: { from: number; to: number; degree: number; every: number }, colour: MeshPhysicalMaterial, glass: MeshPhysicalMaterial) {
    const [x, y, z] = at;
    const { from, to, degree, every } = scale;
    const high = (to - from) * degree;
    const board = kit.piece(part);
    slab(kit, box(x - 8, x + 15, y - 11, y + high + 7, 3), z - 1.8, z + 0.05, kit.palette.solid('#B98A55', 0.6), board);
    slab(kit, box(x - 6.6, x + 13.6, y - 9.6, y + high + 5.6, 2.4), z - 2.2, z - 1.7, kit.palette.solid('#F2F1EC', 0.5), board);
    kit.ball(3, colour, board, [x, y - 4, z - 3.4]);
    kit.bar('y', 1.75, high + 5, glass, board, [x, y + high / 2, z - 3.4], 18);
    for (let t = Math.ceil((from + 2 * every) / every) * every; t <= to; t += every) {
      const long = t % (5 * every) === 0;
      kit.box([long ? 5.4 : 3, long ? 0.7 : 0.35, 0.3], kit.palette.black, board, [x + (long ? 5.8 : 4.6), this.height(t), z - 2.3], 0);
    }
    const column = new Group();
    board.add(column);
    column.position.set(x, y - 4, z - 3.4);
    this.fluid = kit.add(new CylinderGeometry(1.15, 1.15, 1, 16).translate(0, 0.5, 0), colour, column);
    this.fluid.userData.moves = true;
  }
  height(t: number): number {
    return this.at[1] + (t - this.scale.from) * this.scale.degree;
  }
  set(t: number): void {
    this.fluid.scale.y = Math.max(0.5, this.height(t) - this.at[1] + 4);
  }
}

/** Knob on the wall, and the arrow on the thermometer that shows what was asked for. */
export class Dial {
  private readonly knob: Group;
  private readonly arrow: Group;
  constructor(private readonly kit: Kit, private readonly at: P3, private readonly shown: Thermometer, orange: MeshPhysicalMaterial, arrowX: number) {
    const [x, y, z] = at;
    const white = kit.palette.solid('#F2F1EC', 0.5);
    const plate = kit.piece('regler');
    slab(kit, box(x - 8.5, x + 8.5, y - 11, y + 11, 2.4), z - 2.6, z + 0.05, white, plate);
    for (let i = 0; i <= 8; i++) {
      const a = mix(1.25 * Math.PI, -0.25 * Math.PI, i / 8);
      kit.box([0.9, 0.9, 0.4], i > 5 ? orange : kit.palette.steelDark, plate, [x - 7 * Math.cos(a), y + 7 * Math.sin(a), z - 2.8], 0.1);
    }
    this.knob = kit.piece('regler');
    kit.turned('z', [[0, 0], [0, 4.8], [-2.4, 4.6], [-3, 4], [-3, 0]], white, this.knob, [0, 0, 0], 32);
    kit.box([0.9, 3.4, 0.5], orange, this.knob, [0, 2.4, -3.1], 0.15);
    this.arrow = kit.piece('regler');
    slab(kit, [[arrowX, 0], [arrowX + 5, -2.6], [arrowX + 5, 2.6]], z - 3, z - 2.3, orange, this.arrow);
  }
  set(knob: number, wish: number, on: boolean): void {
    const [x, y, z] = this.at;
    this.kit.put(this.knob, x, y, z - 2.5, mix(-0.75 * Math.PI, 0.75 * Math.PI, knob));
    this.kit.put(this.arrow, 0, this.shown.height(wish), 0);
    this.arrow.visible = on;
  }
}

/** Pump that keeps the water going round. The pipe runs along x through its middle, its motor sits in front. */
export class Circulator {
  private readonly wheel: Group;
  constructor(private readonly kit: Kit, private readonly at: P3, cover: MeshPhysicalMaterial, orange: MeshPhysicalMaterial) {
    const [x, y, z] = at;
    const { steel, steelDark, cut } = kit.palette;
    const white = kit.palette.solid('#F2F1EC', 0.5);
    const apart: P3 = [0, -2, -20];
    const [far, near] = [kit.piece('pumpe', apart), kit.piece('pumpe', apart)];
    const outside = arc(x, y, 5, 0, 2 * Math.PI, 32).slice(0, -1);
    const inside = arc(x, y, 4.1, 0, 2 * Math.PI, 32).slice(0, -1);
    slab(kit, outside, z - 1, z + 3.4, cover, far, inside);
    slab(kit, outside, z + 3.3, z + 4, cover, far);
    kit.face(shape(outside, [...inside].reverse()), cut, far, z - 1.04);
    slab(kit, outside, z - 4, z - 1, cover, near);
    kit.bar('z', 3.9, 8, steelDark, near, [x, y, z - 8], 28);
    kit.bar('z', 3.4, 0.8, steel, near, [x, y, z - 12.2], 28);
    kit.lid(near, [0, 0, -24]);
    this.wheel = kit.piece('pumpe', apart);
    kit.bar('z', 3.8, 0.4, white, this.wheel, [0, 0, 2.6], 28);
    kit.bar('z', 0.9, 6.5, steel, this.wheel, [0, 0, 0], 14);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI;
      kit.box([2.8, 0.45, 3.4], i ? white : orange, this.wheel, [2.4 * Math.cos(a), 2.4 * Math.sin(a), 0.9], 0.1, [0, 0, a - 0.5]);
    }
  }
  /** `way` is how far the water has moved. */
  turn(way: number): void {
    this.kit.put(this.wheel, ...this.at, -way / 9);
  }
}

/** Slippers that nobody needs on a warm floor. */
export function slippers(kit: Kit, x: number, z: number): void {
  const pair = kit.piece('schuhe');
  const felt = kit.palette.solid('#7E6A8C', 0.95, 0, { side: DoubleSide });
  const fluff = kit.palette.solid('#E9E2D4', 1);
  const wood = kit.palette.solid('#B98A55', 0.6);
  for (const [off, turn] of [[-7, 0.22], [7, 0.1]]) {
    const one = new Group();
    one.position.set(x + off, 18.5, z);
    one.rotation.y = turn;
    pair.add(one);
    const sole = new ExtrudeGeometry(shape([[-4, -10, 4], [4, -10, 4], [4.6, 3, 4], [4.4, 11, 4.4], [-4.4, 11, 4.4], [-4.6, 3, 4]]), { depth: 1.5, bevelEnabled: false, curveSegments: 10 });
    kit.add(sole.rotateX(-Math.PI / 2), wood, one);
    kit.add(new SphereGeometry(1, 24, 12, 0, Math.PI, 0, Math.PI / 2).scale(4.4, 5.4, 10.4), felt, one, [0, 1.4, -0.4], [0, Math.PI, 0]);
    kit.add(new TubeGeometry(new CatmullRomCurve3(arc(0, 0, 1, 0, Math.PI, 14).map(([u, v]) => new Vector3(4.35 * u, 1.5 + 5.2 * v, -0.4))), 20, 0.7, 8), fluff, one);
  }
}

/** Warmth that goes up from the floor: small orange dots, as in the Kühlschrank. */
export class RisingWarmth {
  readonly specks: Specks;
  constructor(count: number, private readonly x: [number, number], private readonly z: [number, number]) {
    this.specks = new Specks(count, '#F2913A', '#F2913A', 0.85);
  }
  /** Goes on the root of the thing. */
  get points(): Specks['points'] {
    return this.specks.points;
  }
  draw(time: number, power: number): void {
    for (let i = 0; i < this.specks.count; i++) {
      const t = (time * (0.07 + 0.05 * noise(i)) + noise(i + 90)) % 1;
      this.specks.put(i, mix(...this.x, noise(i + 11)) + 4 * Math.sin(time * 0.8 + i), 19 + 80 * t, mix(...this.z, noise(i + 47)) + 3 * Math.cos(time * 0.7 + i * 2), 3.6, 0.75 * power * Math.sin(Math.PI * t));
    }
    this.specks.points.visible = power > 0.01;
    this.specks.done();
  }
}
