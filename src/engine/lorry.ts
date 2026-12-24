import { ExtrudeGeometry, TorusGeometry, type Group, type MeshPhysicalMaterial, type Shape } from 'three';
import { shape, type Corner, type Kit, type P2 } from './kit';

/** Cab of a lorry, metres. It looks to the left (+x), its middle is at z = 0. */
export interface Cab {
  back: number;
  front: number;
  /** Lower edge at the front, floor, lower edge of the windows, roof. */
  low: number;
  floor: number;
  sill: number;
  roof: number;
  /** Half its width. */
  half: number;
  paint: MeshPhysicalMaterial;
  bumper: MeshPhysicalMaterial;
  /** Colour of the lights on the roof and of the indicators. */
  beacon: MeshPhysicalMaterial;
  /** The lights on the roof, if they have a colour of their own. */
  signal?: MeshPhysicalMaterial;
}

export const box = (x0: number, x1: number, y0: number, y1: number): Corner[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Building blocks for lorries: bodies cut in half, cab with seats and steering wheel, wheels with tyres. Call it once for each thing. */
export class Lorry {
  private readonly pane: MeshPhysicalMaterial;
  private readonly seat: MeshPhysicalMaterial;
  private readonly lamp: MeshPhysicalMaterial;
  private readonly rubber: MeshPhysicalMaterial;
  private readonly rim: MeshPhysicalMaterial;

  constructor(private readonly kit: Kit) {
    const { palette } = kit;
    this.pane = palette.solid('#CFE3E8', 0.05, 0, { transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1, side: 2 });
    this.seat = palette.solid('#4B5558', 0.8);
    this.lamp = palette.solid('#F6F1DC', 0.2, 0, { clearcoat: 1 });
    this.rubber = palette.solid('#2B3032', 0.85);
    this.rim = palette.solid('#D7DBDC', 0.35, 0.5);
  }

  /** A sheet or bar with the outline seen from the side, from z0 to z1. */
  slab(side: Corner[] | Shape, z0: number, z1: number, material: MeshPhysicalMaterial, parent: Group): void {
    const outline = Array.isArray(side) ? shape(side) : side;
    this.kit.add(new ExtrudeGeometry(outline, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, z0), material, parent);
  }
  /** Something that goes from side to side: far half, near half, and the cut face between them. */
  split(side: Corner[] | Shape, half: number, material: MeshPhysicalMaterial, far: Group, near: Group): void {
    this.slab(side, 0, half, material, far);
    this.slab(side, -half, 0, material, near);
    this.kit.face(Array.isArray(side) ? shape(side) : side, this.kit.palette.cut, far, -0.001);
  }

  cab(parent: Group, { back: B, front: F, low, floor, sill, roof, half, paint, bumper, beacon, signal = beacon }: Cab): void {
    const { kit, pane, seat, lamp } = this;
    const { black } = kit.palette;
    const profile: Corner[] = [[B, floor - 0.17], [B + 0.33, floor - 0.17], [B + 0.33, floor, 0.1], [F - 0.35, floor, 0.1], [F - 0.35, low, 0.05], [F, low, 0.1], [F, sill - 0.1, 0.1], [F - 0.2, roof, 0.18], [B, roof, 0.12]];
    const window: Corner[] = [[B + 0.5, sill, 0.06], [F - 0.22, sill, 0.08], [F - 0.35, roof - 0.33, 0.1], [B + 0.5, roof - 0.33, 0.06]];
    const inner = half - 0.02;
    for (const s of [-1, 1]) {
      const z = s * half;
      kit.plate(shape(profile, window), 0.05, paint, parent, z, 0.012);
      kit.face(shape(window), pane, parent, z).userData.moves = true;
      // Door: a fine joint and a handle, and the mirror.
      kit.box([0.012, roof - floor - 0.3, 0.004], black, parent, [B + 0.42, (roof + floor) / 2, z + s * 0.03], 0);
      kit.box([0.16, 0.03, 0.03], black, parent, [B + 0.58, sill - 0.12, z + s * 0.04], 0.01);
      kit.box([0.06, 0.42, 0.2], black, parent, [F - 0.05, sill + 0.44, z + s * 0.2], 0.03);
      kit.rod([F - 0.13, sill + 0.69, z], [F - 0.05, sill + 0.64, z + s * 0.2], 0.014, black, parent, 8);
    }
    const across = (x0: number, y0: number, x1: number, y1: number): void => {
      const [dx, dy] = [x1 - x0, y1 - y0];
      kit.box([0.05, Math.hypot(dx, dy), 2 * inner], paint, parent, [(x0 + x1) / 2, (y0 + y1) / 2, 0], 0, [0, 0, Math.atan2(-dx, dy)]);
    };
    across(F - 0.02, low + 0.05, F - 0.02, sill - 0.1);
    across(F - 0.19, roof - 0.23, F - 0.21, roof - 0.05);
    across(B + 0.02, floor - 0.15, B + 0.02, roof - 0.05);
    kit.box([F - B - 0.42, 0.05, 2 * inner], paint, parent, [(F + B) / 2 - 0.1, roof, 0], 0.01);
    kit.box([F - B - 0.1, 0.05, 2 * inner - 0.02], seat, parent, [(F + B) / 2 - 0.05, floor + 0.02, 0], 0);
    const [w0, w1]: P2[] = [[F - 0.015, sill - 0.08], [F - 0.19, roof - 0.21]];
    const screen = kit.box([0.012, Math.hypot(w1[0] - w0[0], w1[1] - w0[1]), 2 * inner - 0.1], pane, parent, [(w0[0] + w1[0]) / 2, (w0[1] + w1[1]) / 2, 0], 0, [0, 0, Math.atan2(w0[0] - w1[0], w1[1] - w0[1])]);
    screen.userData.moves = true;
    screen.castShadow = false;
    // Grille, lamps, bumper, lights on the roof.
    const grille = sill - 0.1 - (low + 0.26);
    for (let i = 0; i < 4; i++) kit.box([0.02, 0.05, 1.28 * half], black, parent, [F + 0.012, low + 0.26 + grille * (0.45 + i * 0.12), 0], 0);
    kit.box([0.1, 0.26, 2 * half + 0.02], bumper, parent, [F + 0.02, low + 0.06, 0], 0.03);
    for (const s of [-1, 1]) {
      kit.box([0.03, 0.16, 0.34], lamp, parent, [F + 0.02, low + 0.32, s * (half - 0.29)], 0.01);
      kit.box([0.03, 0.08, 0.14], beacon, parent, [F + 0.02, low + 0.48, s * (half - 0.29)], 0.01);
      kit.turned('y', [[0, 0.09], [0.14, 0.08], [0.17, 0.04], [0.17, 0]], signal, parent, [F - 0.65, roof + 0.025, s * 0.51 * half], 24);
      kit.box([0.5, 0.16, 0.5], seat, parent, [B + 0.55, floor + 0.38, s * 0.51 * half], 0.06);
      kit.box([0.16, 0.75, 0.48], seat, parent, [B + 0.3, floor + 0.8, s * 0.51 * half], 0.06, [0, 0, 0.14]);
    }
    const wheel: [number, number, number] = [F - 0.53, sill - 0.04, 0.51 * half];
    kit.add(new TorusGeometry(0.2, 0.016, 10, 40).rotateY(Math.PI / 2).rotateZ(-0.6), black, parent, wheel);
    kit.rod(wheel, [F - 0.2, floor + 0.28, wheel[2]], 0.025, black, parent, 12);
  }

  /** Wheel with the tyre `wide`, standing on the ground. `side` is -1 near and 1 far: there one looks at the rim. */
  wheel(parent: Group, x: number, z: number, side: number, r = 0.5, wide = 0.3): void {
    const { kit, rubber, rim } = this;
    const { steelDark } = kit.palette;
    const w = wide / 2;
    kit.turned('z', [[-w, 0.6 * r], [-w, 0.88 * r], [-w + 0.04, r], [w - 0.04, r], [w, 0.88 * r], [w, 0.6 * r]], rubber, parent, [x, r, z], 40);
    const dish: P2[] = [[w, 0.62 * r], [w * 0.84, 0.54 * r], [w * 0.2, 0.44 * r], [w * 0.2, 0]];
    kit.turned('z', side > 0 ? dish.map(([a, b]): P2 => [a, b]).reverse() : dish.map(([a, b]): P2 => [-a, b]), rim, parent, [x, r, z], 32);
    kit.bar('z', 0.22 * r, 0.08, steelDark, parent, [x, r, z + side * wide * 0.16], 24);
    for (let i = 0; i < 8; i++) kit.bar('z', 0.036 * r, 0.05, steelDark, parent, [x + 0.33 * r * Math.cos(i * 0.785), r + 0.33 * r * Math.sin(i * 0.785), z + side * wide * 0.13], 6);
  }
}
