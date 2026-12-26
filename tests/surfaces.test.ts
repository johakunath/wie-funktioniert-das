import { InstancedMesh, Mesh, Ray, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { THINGS } from '../src/things';

/** Single open sheets, right as they are: they have nothing behind them that a ray could meet. */
const SHEETS = ['kaffeemaschine schlauch'];
const RAYS = 24;

interface Face {
  corners: [Vector3, Vector3, Vector3];
  normal: Vector3;
}
interface Body {
  volume: number;
  faces: number[];
}

/**
 * Finds bodies whose surface is wound inside out. They do not vanish, they look grey and hollow, and no other test sees it.
 * A body with negative volume is suspicious. It is right only if it is the inner wall of something hollow. So a ray goes from
 * its faces to the back: in a hollow thing it runs through the wall and leaves by an outside. If it meets nothing, the body is inside out.
 */
function insideOut(root: Object3D): string[] {
  const found = new Set<string>();
  const groups = new Map<Object3D, Mesh[]>();
  root.traverse((o) => {
    if (o instanceof Mesh && !(o instanceof InstancedMesh)) groups.set(o.parent!, [...(groups.get(o.parent!) ?? []), o]);
  });
  for (const [group, meshes] of groups) {
    const faces: Face[] = [];
    const bodies: Body[] = [];
    for (const mesh of meshes) {
      mesh.updateMatrix();
      const { position } = mesh.geometry.attributes;
      const { index } = mesh.geometry;
      const count = index ? index.count : position.count;
      const corner = (i: number): number => (index ? index.getX(i) : i);
      // Corners in the same place belong together, and so do faces that share one.
      const known = new Map<string, number>();
      const points: Vector3[] = [];
      const id: number[] = [];
      for (let i = 0; i < position.count; i++) {
        const v = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
        const key = v.toArray().map((x) => x.toFixed(4)).join();
        if (!known.has(key)) known.set(key, known.size);
        points.push(v);
        id.push(known.get(key)!);
      }
      const up = Array.from({ length: known.size }, (_, i) => i);
      const top = (i: number): number => {
        while (up[i] !== i) i = up[i] = up[up[i]];
        return i;
      };
      for (let i = 0; i < count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => id[corner(i + k)]);
        up[top(b)] = top(a);
        up[top(c)] = top(a);
      }
      const own = new Map<number, Body & { at: Vector3 }>();
      for (let i = 0; i < count; i += 3) {
        const corners = [0, 1, 2].map((k) => points[corner(i + k)]) as Face['corners'];
        const [a, b, c] = corners;
        const normal = b.clone().sub(a).cross(c.clone().sub(a));
        if (normal.length() < 1e-12) continue;
        const key = top(id[corner(i)]);
        const body = own.get(key) ?? { volume: 0, faces: [], at: a };
        own.set(key, body);
        body.volume += a.clone().sub(body.at).dot(b.clone().sub(body.at).cross(c.clone().sub(body.at))) / 6;
        body.faces.push(faces.length);
        faces.push({ corners, normal: normal.normalize() });
      }
      // Side 2 is drawn from both sides.
      if ((mesh.material as MeshPhysicalMaterial).side !== 2) bodies.push(...own.values());
    }
    for (const { volume, faces: list } of bodies) {
      if (volume > -1e-7 || list.length < 12) continue;
      let wrong = 0;
      const [ray, hit] = [new Ray(), new Vector3()];
      for (let q = 0; q < RAYS; q++) {
        const { corners, normal } = faces[list[Math.floor(((q + 0.5) / RAYS) * list.length)]];
        const middle = corners[0].clone().add(corners[1]).add(corners[2]).divideScalar(3);
        ray.direction.copy(normal).negate();
        ray.origin.copy(middle).addScaledVector(ray.direction, 1e-4 * middle.length() + 1e-5);
        let [nearest, leaves] = [Infinity, false];
        for (const face of faces) {
          if (!ray.intersectTriangle(...face.corners, false, hit)) continue;
          const far = hit.distanceTo(ray.origin);
          if (far < nearest) [nearest, leaves] = [far, face.normal.dot(ray.direction) > 0];
        }
        if (!leaves) wrong++;
      }
      if (wrong > RAYS / 2) found.add(String(group.userData.part));
    }
  }
  return [...found];
}

describe('Surfaces', () => {
  it.each(THINGS.map((t) => [t.id, t] as const))('%s shows its outside', async (id, thing) => {
    const { root } = (await thing.load()).create(new Kit());
    expect(insideOut(root).map((part) => `${id} ${part}`).filter((x) => !SHEETS.includes(x))).toEqual([]);
  }, 30_000);
});
