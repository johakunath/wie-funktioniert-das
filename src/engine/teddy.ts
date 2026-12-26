import { TorusGeometry, type MeshPhysicalMaterial, type Object3D } from 'three';
import type { Kit, P3 } from './kit';

/**
 * A sitting teddy, about 19 high, looking at the viewer (-z). `at` says where a point of it goes; for another size, scale the group.
 * `fine`: segments of the round parts, fewer for a small teddy. The two kinds of fur come back, in case it gets wet.
 */
export function teddy(kit: Kit, group: Object3D, at: (x: number, y: number, z: number) => P3 = (x, y, z) => [x, y, z], fine = 32): { fur: MeshPhysicalMaterial; pale: MeshPhysicalMaterial } {
  const { palette } = kit;
  const { black } = palette;
  const fur = palette.solid('#B27A45', 0.95, 0, { sheen: 0.6 });
  const pale = palette.solid('#E3C79C', 0.9);
  const scarf = palette.solid('#4E8F62', 0.85);
  const ball = (r: number, material: MeshPhysicalMaterial, place: P3, squash?: P3): Object3D => kit.ball(r, material, group, place, squash, fine);
  ball(5.2, fur, at(0, 5.6, 0), [1, 1.08, 0.92]);
  ball(3.7, pale, at(0.1, 5.5, -1.7), [0.95, 1.05, 0.9]);
  ball(4.2, fur, at(0, 14, -0.3), [1.04, 0.96, 0.98]);
  ball(1.9, pale, at(0.1, 13.1, -3.6), [1.1, 0.85, 0.9]);
  ball(0.55, black, at(0.1, 13.7, -5.2), [1.3, 0.9, 0.8]);
  for (const s of [-1, 1]) {
    ball(1.6, fur, at(s * 3.3, 17.3, 0), [1, 1, 0.6]);
    ball(1.0, pale, at(s * 3.3, 17.3, -0.65), [1, 1, 0.5]);
    ball(0.48, black, at(s * 1.55, 15.1, -3.95));
    ball(2.0, fur, at(s * 4.7, 7.4, -2.0), [0.85, 1.6, 0.9]).rotation.set(0.5, 0, s * 0.45);
    ball(2.1, fur, at(s * 3.1, 2.2, -5.2), [0.95, 0.95, 1.7]);
    ball(1.5, pale, at(s * 3.2, 2.3, -8.3), [0.95, 1, 0.4]);
  }
  kit.add(new TorusGeometry(2.75, 0.75, 12, 36), scarf, group, at(0, 10.5, -0.2), [Math.PI / 2, 0, 0]);
  kit.box([1.7, 4.2, 0.7], scarf, group, at(1.5, 8.7, -4.3), 0.3, [0.12, 0, 0.12]);
  return { fur, pale };
}
