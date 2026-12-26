import {
  Color,
  DoubleSide,
  FrontSide,
  MeshPhysicalMaterial,
  type IUniform,
  type MeshPhysicalMaterialParameters,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { Phases } from './types';

/** The signal colour of every cut face. Used for nothing else in the whole app. */
export const CUT_RED = '#D2261C';
export const HIGHLIGHT = '#1F6FE5';

type Patch = (shader: WebGLProgramParametersWithUniforms) => void;

function patched(material: MeshPhysicalMaterial, key: string, patch: Patch): MeshPhysicalMaterial {
  const before = material.onBeforeCompile;
  const beforeKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    patch(shader);
  };
  material.customProgramCacheKey = () => `${beforeKey}|${key}`;
  return material;
}

interface Shell {
  fade: IUniform<number>;
  glass: IUniform<number>;
  /** Already glass while the rest is only cut open. */
  early: boolean;
}

/** Angle in radians that is cut out of a round part, towards the viewer (-z). The part's axis is x. */
export interface Wedge {
  angle: IUniform<number>;
  /** How far the part itself is turned about x: the gap keeps facing the viewer. */
  turn?: IUniform<number>;
}
/** Is this place of the part, in its own frame, inside the gap? */
export function inWedge({ angle, turn }: Wedge, y: number, z: number): boolean {
  const [c, s] = [Math.cos(turn?.value ?? 0), Math.sin(turn?.value ?? 0)];
  return Math.abs(Math.atan2(y * c - z * s, -(y * s + z * c))) < angle.value / 2;
}

/**
 * All materials of one thing. `apply` brings them into the state of the "Aufmachen"
 * slider: solid paint, glass shell, or solid again.
 */
export class Palette {
  private readonly dark: IUniform<number> = { value: 0 };
  private readonly shells = new Map<MeshPhysicalMaterial, Shell>();
  private readonly all: MeshPhysicalMaterial[] = [];

  readonly cut = this.solid(CUT_RED, 0.55, 0, { side: DoubleSide });
  readonly steel = this.solid('#B4BABD', 0.34, 0.9);
  readonly steelDark = this.solid('#565E62', 0.46, 0.75);
  readonly chrome = this.solid('#F2F5F6', 0.1, 0.9);
  readonly black = this.solid('#23292B', 0.7);

  solid(color: string, roughness = 0.5, metalness = 0, extra: MeshPhysicalMaterialParameters = {}): MeshPhysicalMaterial {
    const material = new MeshPhysicalMaterial({ color, roughness, metalness, ...extra });
    this.all.push(material);
    return material;
  }

  /** Paint, housing, door, ceramic: everything that turns to glass in the middle of the slider. */
  shell(color: string, roughness = 0.5, metalness = 0, extra: MeshPhysicalMaterialParameters = {}): MeshPhysicalMaterial {
    const material = this.solid(color, roughness, metalness, extra);
    const fade: IUniform<number> = { value: 1 };
    const glass: IUniform<number> = { value: 0 };
    this.shells.set(material, { fade, glass, early: false });
    material.userData.shell = true;
    return patched(material, 'shell', (shader) => {
      shader.uniforms.uGlass = glass;
      shader.uniforms.uFade = fade;
      shader.uniforms.uNight = this.dark;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlass;\nuniform float uFade;\nuniform float uNight;')
        .replace(
          '#include <opaque_fragment>',
          `float rimLight = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.1);
          outgoingLight = mix(outgoingLight, mix(diffuseColor.rgb, vec3(0.78, 0.94, 0.97), 0.72 * uNight) * (0.35 + 0.65 * rimLight), uGlass * 0.9);
          diffuseColor.a *= mix(1.0, 0.06 + 0.7 * rimLight, uGlass) * uFade;
          #include <opaque_fragment>`,
        );
    });
  }

  /** The same shell, but it can fade away on its own (the near half that comes off). */
  lid(source: MeshPhysicalMaterial): { material: MeshPhysicalMaterial; fade: IUniform<number> } {
    const material = this.shell('#fff');
    const { onBeforeCompile, customProgramCacheKey, userData } = material;
    material.copy(source);
    Object.assign(material, { onBeforeCompile, customProgramCacheKey, userData });
    return { material, fade: this.shells.get(material)!.fade };
  }

  /** Let this shell turn to glass as soon as the thing is cut open, for parts that would hide the inside. */
  early(material: MeshPhysicalMaterial): MeshPhysicalMaterial {
    this.shells.get(material)!.early = true;
    material.userData.early = true;
    return material;
  }

  /** Cut a wedge out of a round part whose axis is x. The wedge opens with `wedge.angle`. */
  wedge(material: MeshPhysicalMaterial, wedge: Wedge): MeshPhysicalMaterial {
    material.userData.wedge = wedge;
    return withWedge(material, wedge);
  }

  /**
   * A coloured liquid. `press` 0 to 1 is how much pressure it is under (pale to deep),
   * `shift` moves the streaks along the geometry attribute `along`, in metres.
   */
  liquid(pale: string, deep: string, press: IUniform<number>, shift: IUniform<number> = { value: 0 }, streaks = 0): MeshPhysicalMaterial {
    const material = this.solid(deep, 0.18, 0, { clearcoat: 1, clearcoatRoughness: 0.08, side: DoubleSide });
    const colours = { pale: { value: new Color(pale) }, deep: { value: new Color(deep) } };
    const amount = { value: streaks };
    return patched(material, 'liquid', (shader) => {
      Object.assign(shader.uniforms, { uPale: colours.pale, uDeep: colours.deep, uPress: press, uShift: shift, uStreaks: amount, uDark: this.dark });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float along;\nvarying float vAlong;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = along;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uPale;\nuniform vec3 uDeep;\nuniform float uPress;\nuniform float uShift;\nuniform float uStreaks;\nuniform float uDark;\nvarying float vAlong;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb = mix(uPale, uDeep, uPress);
          float streak = smoothstep(0.45, 1.0, sin((vAlong - uShift) * 34.0)) * uStreaks;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.82), streak * 0.75);`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.04 + 0.62 * uDark);');
    });
  }

  apply(phases: Phases): void {
    this.dark.value = phases.glass;
    // While the thing is closed, no red line may show in a joint.
    this.cut.visible = phases.cut > 0.03;
    for (const [material, { fade, glass, early }] of this.shells) {
      glass.value = early ? Math.max(phases.glass, phases.cut * (1 - Math.min(1, phases.apart * 3))) : phases.glass;
      const clear = material.opacity < 1; // a window stays a window, also in a lid
      const transparent = clear || glass.value > 0.002 || fade.value < 0.998;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.needsUpdate = true;
      }
      // Glass must not hide the glass behind it, solid paint must.
      material.depthWrite = !transparent || (!clear && glass.value < 0.5 && fade.value > 0.5);
    }
  }

  dispose(): void {
    for (const material of this.all) material.dispose();
  }
}

export function withWedge(material: MeshPhysicalMaterial, wedge: Wedge): MeshPhysicalMaterial {
  return patched(material, 'wedge', (shader) => {
    shader.uniforms.uWedge = wedge.angle;
    shader.uniforms.uTurn = wedge.turn ?? { value: 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTurn;\nvarying vec2 vAround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAround = vec2(position.y * cos(uTurn) - position.z * sin(uTurn), position.y * sin(uTurn) + position.z * cos(uTurn));');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWedge;\nvarying vec2 vAround;')
      .replace('void main() {', 'void main() {\nif (abs(atan(vAround.x, -vAround.y)) < uWedge * 0.5) discard;');
  });
}

/** Blue veil over the selected part. */
export function highlightMaterial(wedge?: Wedge): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({
    color: HIGHLIGHT,
    emissive: HIGHLIGHT,
    emissiveIntensity: 0.55,
    roughness: 0.4,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return wedge ? withWedge(material, wedge) : material;
}
