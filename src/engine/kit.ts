import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  Path,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
  type IUniform,
  type Material,
  type MeshPhysicalMaterial,
  InstancedMesh,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Palette } from './materials';
import { mix } from './opening';
import type { Phases } from './types';

export type P2 = [number, number];
/** Corner of a polygon with an optional rounding radius. */
export type Corner = [number, number, number?];
export type P3 = [number, number, number];

interface Piece {
  base: Vector3;
  apart: Vector3;
}
interface Lid {
  group: Group;
  off: Vector3;
  fades: IUniform<number>[];
}

/** Closed outline with rounded corners. */
export function outline<T extends Path>(corners: Corner[], target: T): T {
  const n = corners.length;
  corners.forEach(([x, y, r = 0], i) => {
    const p = new Vector2(x, y);
    const [ax, ay] = corners[(i + n - 1) % n];
    const [bx, by] = corners[(i + 1) % n];
    const toA = new Vector2(ax, ay).sub(p);
    const toB = new Vector2(bx, by).sub(p);
    const start = p.clone().add(toA.clone().setLength(Math.min(r, toA.length() * 0.48)));
    const end = p.clone().add(toB.clone().setLength(Math.min(r, toB.length() * 0.48)));
    if (i === 0) target.moveTo(start.x, start.y);
    else target.lineTo(start.x, start.y);
    if (r) target.quadraticCurveTo(p.x, p.y, end.x, end.y);
  });
  target.closePath();
  return target;
}
export const shape = (corners: Corner[], ...holes: Corner[][]): Shape => {
  const s = outline(corners, new Shape());
  for (const hole of holes) s.holes.push(outline(hole, new Path()));
  return s;
};

/** The same outline, a bit smaller on all sides: for the filling inside a red cut edge. */
export function inset(corners: Corner[], by: number): Corner[] {
  const n = corners.length;
  const area = corners.reduce((sum, [x, y], i) => sum + x * corners[(i + 1) % n][1] - y * corners[(i + 1) % n][0], 0);
  const side = Math.sign(area) * by;
  return corners.map(([x, y], i) => {
    const [a, b] = [corners[(i + n - 1) % n], corners[(i + 1) % n]];
    const [u, w] = [new Vector3(x - a[0], y - a[1], 0).normalize(), new Vector3(b[0] - x, b[1] - y, 0).normalize()];
    const k = side / (1 + u.dot(w));
    return [x - (u.y + w.y) * k, y + (u.x + w.x) * k];
  });
}

/** Gives every vertex the same `along` value, for liquids that do not stream. */
export function still(geometry: BufferGeometry): BufferGeometry {
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(geometry.getAttribute('position').count), 1));
  return geometry;
}

/**
 * three.js remembers the outer bounds of a shape from the first tap on. Water, ropes and rows of balls are laid again
 * all the time, and a tap would miss them at their new place. A changed attribute has a version above 0.
 */
export function freshBounds(root: Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    if ((o.geometry.getAttribute('position') as BufferAttribute | undefined)?.version) o.geometry.boundingSphere = o.geometry.boundingBox = null;
    if (o instanceof InstancedMesh) o.boundingSphere = o.boundingBox = null;
  });
}

/** Which way round an outline runs: twice its area, with a sign. */
const turn = (profile: P2[]): number =>
  profile.reduce((sum, [a, r], i) => {
    const [b, q] = profile[(i + 1) % profile.length];
    return sum + a * q - b * r;
  }, 0);

/** Workshop for building machines in code: solid shapes, pieces that come apart, lids that come off. */
export class Kit {
  readonly palette = new Palette();
  readonly root = new Group();
  private readonly pieces = new Map<Group, Piece>();
  private readonly lids: Lid[] = [];
  private apart = 0;

  // --- structure ------------------------------------------------------------

  /** A rigid group. `part` is what a tap on it names, `apart` is where it floats to when pulled apart. */
  piece(part: string | null, apart: P3 = [0, 0, 0], parent: Object3D = this.root): Group {
    const group = new Group();
    if (part) group.userData.part = part;
    parent.add(group);
    this.pieces.set(group, { base: new Vector3(), apart: new Vector3(...apart) });
    return group;
  }

  /** Where a piece belongs when the machine is together. */
  put(group: Group, x: number, y: number, z = 0, turn = 0): void {
    const piece = this.pieces.get(group)!;
    piece.base.set(x, y, z);
    group.position.copy(piece.base).addScaledVector(piece.apart, this.apart);
    group.rotation.z = turn;
  }

  /** The near half of something: it moves off and fades while the slider cuts the machine open. */
  lid(group: Group, off: P3 = [0, 0, -0.5]): void {
    const fades: IUniform<number>[] = [];
    const swap = new Map<Material, MeshPhysicalMaterial>();
    group.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const source = object.material as MeshPhysicalMaterial;
      if (!swap.has(source)) {
        const lid = this.palette.lid(source);
        swap.set(source, lid.material);
        fades.push(lid.fade);
      }
      object.material = swap.get(source)!;
    });
    this.lids.push({ group, off: new Vector3(...off), fades });
  }

  setPhases(phases: Phases): void {
    this.apart = phases.apart;
    for (const [group, { base, apart }] of this.pieces) group.position.copy(base).addScaledVector(apart, phases.apart);
    for (const { group, off, fades } of this.lids) {
      const fade = Math.max(1 - phases.cut, Math.min(1, phases.apart * 3));
      group.position.addScaledVector(off, phases.cut * (1 - phases.apart));
      group.visible = fade > 0.01;
      for (const f of fades) f.value = fade;
    }
    this.palette.apply(phases);
  }

  /** Merge the meshes of every rigid group by material: few draw calls, same machine. */
  bake(): void {
    const groups: Object3D[] = [];
    this.root.traverse((o) => groups.push(o));
    for (const group of groups) {
      const byMaterial = new Map<Material, Mesh[]>();
      for (const child of group.children) {
        if (!(child instanceof Mesh) || child.type !== 'Mesh' || child.userData.moves || 'isInstancedMesh' in child) continue;
        const material = child.material as Material;
        byMaterial.set(material, [...(byMaterial.get(material) ?? []), child]);
      }
      for (const [material, meshes] of byMaterial) {
        const parts = meshes.map((mesh) => {
          mesh.updateMatrix();
          const g = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);
          for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'along'].includes(name)) g.deleteAttribute(name);
          g.clearGroups();
          return g;
        });
        const merged = mergeGeometries(parts);
        if (!merged) continue;
        for (const mesh of meshes) {
          group.remove(mesh);
          mesh.geometry.dispose();
        }
        this.add(merged, material as MeshPhysicalMaterial, group);
      }
    }
  }

  // --- shapes ---------------------------------------------------------------

  add(geometry: BufferGeometry, material: MeshPhysicalMaterial, parent: Object3D, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0]): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  box(size: P3, material: MeshPhysicalMaterial, parent: Object3D, at: P3 = [0, 0, 0], r = 0.02, turn: P3 = [0, 0, 0]): Mesh {
    const [w, h, d] = size;
    const radius = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    const geometry = radius < 0.004 * Math.max(w, h, d) ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, radius);
    return this.add(geometry, material, parent, at, turn);
  }

  /** Round bar along x, y or z. */
  bar(axis: 'x' | 'y' | 'z', r: number, length: number, material: MeshPhysicalMaterial, parent: Object3D, at: P3 = [0, 0, 0], segments = 32, r2 = r): Mesh {
    const g = new CylinderGeometry(r2, r, length, segments);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, material, parent, at);
  }

  ball(r: number, material: MeshPhysicalMaterial, parent: Object3D, at: P3 = [0, 0, 0], squash: P3 = [1, 1, 1], segments = 32): Mesh {
    return this.add(new SphereGeometry(r, segments, Math.round(segments * 0.625)).scale(...squash), material, parent, at);
  }

  /** Plate cut from an outline in the x-y plane, centred on z. */
  plate(outlineShape: Shape, depth: number, material: MeshPhysicalMaterial, parent: Object3D, z = 0, bevel = 0.012): Mesh {
    const g = new ExtrudeGeometry(outlineShape, {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
      curveSegments: 14,
    });
    g.translate(0, 0, -depth / 2 + bevel + z);
    return this.add(g, material, parent);
  }

  /** Flat cut face in the x-y plane, looking at the viewer (-z). */
  face(outlineShape: Shape, material: MeshPhysicalMaterial, parent: Object3D, z = 0): Mesh {
    return this.add(new ShapeGeometry(outlineShape, 24), material, parent, [0, 0, z]);
  }

  /**
   * Turned part: profile points are [position on the axis, radius]. A closed outline, or one from axis to axis, always shows its outside, whichever way it runs.
   * An open one shows the side that its direction asks for: upwards the outside, downwards the inside.
   */
  turned(axis: 'x' | 'y' | 'z', profile: P2[], material: MeshPhysicalMaterial, parent: Object3D, at: P3 = [0, 0, 0], segments = 40, start = 0, length = Math.PI * 2): Mesh {
    const [first, last] = [profile[0], profile[profile.length - 1]];
    const solid = Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-9 || (first[1] < 1e-6 && last[1] < 1e-6);
    const round = solid && turn(profile) > 0 ? [...profile].reverse() : profile;
    const g = new LatheGeometry(round.map(([a, r]) => new Vector2(r, a)), segments, start, length);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, material, parent, at);
  }

  /** Round rod from one point to another. */
  rod(a: P3, b: P3, r: number, material: MeshPhysicalMaterial, parent: Object3D, segments = 16, r2 = r): Mesh {
    const along = new Vector3(...b).sub(new Vector3(...a));
    const g = new CylinderGeometry(r2, r, along.length(), segments);
    const mesh = this.add(g, material, parent, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), along.normalize());
    return mesh;
  }

  /**
   * Hollow round part along x (or y), split at z = 0 like a museum model: `far` keeps its cut faces, `near` can become a lid.
   * `profile` is the closed outline of the wall as [position on the axis, radius]. Pass `face` null to draw the cut
   * faces yourself, for example around a slot.
   */
  halves(profile: P2[], material: MeshPhysicalMaterial, far: Object3D, near: Object3D | null, face: MeshPhysicalMaterial | null = this.palette.cut, segments = 30, axis: 'x' | 'y' = 'x'): void {
    const round = turn(profile) < 0 ? profile : [...profile].reverse();
    // A corner needs two points, or its light runs softly around the edge.
    const points: P2[] = [];
    round.forEach((p, i) => {
      const [a, b] = [round[(i + round.length - 1) % round.length], round[(i + 1) % round.length]];
      const bend = Math.abs(Math.atan2(p[1] - a[1], p[0] - a[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]));
      if (i && Math.min(bend, 2 * Math.PI - bend) > 0.5) points.push(p);
      points.push(p);
    });
    points.push(round[0]);
    this.turned(axis, points, material, far, [0, 0, 0], segments, -Math.PI / 2, Math.PI);
    if (near) this.turned(axis, points, material, near, [0, 0, 0], segments, Math.PI / 2, Math.PI);
    if (face) for (const side of [-1, 1]) this.face(new Shape(profile.map(([a, r]) => (axis === 'x' ? new Vector2(a, side * r) : new Vector2(side * r, a)))), face, far);
  }

  /** Smooth skin over rows of points (all rows equally long). Seen from the side where the rows run left to right, bottom to top. */
  loft(rows: P3[][], material: MeshPhysicalMaterial, parent: Object3D, flip = false): Mesh {
    const wide = rows[0].length;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(rows.flat(2)), 3));
    const index: number[] = [];
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < wide - 1; j++) {
        const [a, b, c, d] = [i * wide + j, i * wide + j + 1, (i + 1) * wide + j, (i + 1) * wide + j + 1];
        if (flip) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    g.setIndex(index);
    g.computeVertexNormals();
    return this.add(g, material, parent);
  }

  /** Steel pin across a joint with a washer and a bolt head on both ends. */
  pin(x: number, y: number, length: number, r: number, parent: Object3D): void {
    const { steel, steelDark } = this.palette;
    this.bar('z', r, length, steel, parent, [x, y, 0], 20);
    for (const side of [-1, 1]) {
      this.bar('z', r * 1.55, 0.02, steelDark, parent, [x, y, (side * length) / 2], 28);
      this.bar('z', r * 0.6, 0.02, steel, parent, [x, y, side * (length / 2 + 0.014)], 6);
    }
  }
}

const RADIAL = 10;

/**
 * A round hose whose course can change every frame. It has a rubber skin that turns
 * to glass and a liquid core with streaks that move by the volume that has flowed.
 */
export class Hose {
  readonly press: IUniform<number> = { value: 0 };
  readonly shift: IUniform<number> = { value: 0 };
  readonly group = new Group();
  length = 0;
  private readonly centres: Vector3[];
  private readonly skin: BufferGeometry;
  private readonly core: BufferGeometry;

  constructor(
    kit: Kit,
    part: string,
    private readonly radius: number,
    skin: MeshPhysicalMaterial,
    colours: [string, string],
    parent: Object3D,
    private readonly segments = 72,
    /** Streaks per length, 1 for machines measured in metres. */
    private readonly grain = 1,
  ) {
    this.group.userData.part = part;
    parent.add(this.group);
    this.centres = Array.from({ length: segments + 1 }, () => new Vector3());
    this.skin = tube(segments);
    this.core = tube(segments);
    kit.add(this.skin, skin, this.group).userData.moves = true;
    const core = kit.add(this.core, kit.palette.liquid(colours[0], colours[1], this.press, this.shift, 1), this.group);
    core.userData.moves = true;
    core.castShadow = false;
  }

  /** Lay the hose along these points. */
  lay(points: P3[]): void {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
    const n = this.segments;
    for (let i = 0; i <= n; i++) curve.getPoint(i / n, this.centres[i]);
    const normal = new Vector3(0, 0, 1);
    const tangent = new Vector3();
    const binormal = new Vector3();
    const out = new Vector3();
    this.length = 0;
    const skin = this.skin.attributes;
    const core = this.core.attributes;
    for (let i = 0; i <= n; i++) {
      const c = this.centres[i];
      if (i) this.length += c.distanceTo(this.centres[i - 1]);
      tangent.subVectors(this.centres[Math.min(n, i + 1)], this.centres[Math.max(0, i - 1)]).normalize();
      normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
      binormal.crossVectors(tangent, normal);
      for (let j = 0; j <= RADIAL; j++) {
        const a = (j / RADIAL) * Math.PI * 2;
        out.set(0, 0, 0).addScaledVector(normal, Math.cos(a)).addScaledVector(binormal, -Math.sin(a));
        const k = i * (RADIAL + 1) + j;
        for (const [target, r] of [[skin, this.radius], [core, this.radius * 0.66]] as const) {
          (target.position as BufferAttribute).setXYZ(k, c.x + out.x * r, c.y + out.y * r, c.z + out.z * r);
          (target.normal as BufferAttribute).setXYZ(k, out.x, out.y, out.z);
        }
        (core.along as BufferAttribute).setX(k, this.length * this.grain);
      }
    }
    for (const g of [this.skin, this.core]) {
      for (const name of ['position', 'normal', 'along']) (g.getAttribute(name) as BufferAttribute).needsUpdate = true;
      g.computeBoundingSphere();
      g.boundingBox = null;
    }
  }

  /** Let this volume (m³) flow through. */
  flow(volume: number): void {
    this.shift.value += (volume / (Math.PI * (this.radius * 0.66) ** 2)) * this.grain;
  }

  /** Point on the centre line, 0 to 1. */
  point(t: number, out: Vector3): Vector3 {
    const f = Math.min(this.segments - 1e-4, Math.max(0, t * this.segments));
    const i = Math.floor(f);
    return out.lerpVectors(this.centres[i], this.centres[i + 1], f - i);
  }
}

function tube(segments: number): BufferGeometry {
  const count = (segments + 1) * (RADIAL + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('along', new BufferAttribute(new Float32Array(count), 1));
  const index: number[] = [];
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < RADIAL; j++) {
      const a = i * (RADIAL + 1) + j;
      const b = a + RADIAL + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  g.setIndex(index);
  return g;
}

/** A path made of pieces that can move: hoses, straight runs, anything with a point(t). */
export class Track {
  private readonly runs: { from: number; to: number; point: (t: number, out: Vector3) => Vector3 }[] = [];
  run(to: number, point: (t: number, out: Vector3) => Vector3): this {
    this.runs.push({ from: this.runs.at(-1)?.to ?? 0, to, point });
    return this;
  }
  at(s: number, out: Vector3): Vector3 {
    const run = this.runs.find((r) => s <= r.to) ?? this.runs.at(-1)!;
    return run.point(Math.min(1, Math.max(0, (s - run.from) / (run.to - run.from))), out);
  }
}
export const line = (a: P3, b: P3) => (t: number, out: Vector3): Vector3 => out.set(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t));
