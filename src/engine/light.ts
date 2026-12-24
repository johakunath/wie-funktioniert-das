import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, LatheGeometry, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector2, type IUniform, type WebGLRenderer } from 'three';

/** Something that shines. `power` 0 to 1 is how bright; at 0 it is not drawn. */
export interface Shine {
  mesh: Mesh;
  set(power: number): void;
}

function shine(geometry: PlaneGeometry | CylinderGeometry, color: string, vertex: string, fragment: string, additive: boolean): Shine {
  const power: IUniform<number> = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { uPower: power, uColor: { value: new Color(color) } },
    transparent: true,
    depthWrite: false,
    vertexShader: vertex,
    fragmentShader: fragment,
    ...(additive ? { blending: AdditiveBlending } : {}),
  });
  const mesh = new Mesh(geometry, material);
  mesh.raycast = () => {};
  mesh.userData.moves = true;
  mesh.renderOrder = 6;
  mesh.visible = false;
  return {
    mesh,
    set(value) {
      power.value = value;
      mesh.visible = value > 0.004;
    },
  };
}

/** Round glow that always faces the viewer. `size` is its width in the units of the thing. */
export function glow(size: number, color: string): Shine {
  return shine(
    new PlaneGeometry(1, 1),
    color,
    `varying vec2 vAt;
    void main() {
      vAt = position.xy * 2.0;
      vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float size = ${size.toFixed(4)} * length(modelMatrix[0].xyz);
      gl_Position = projectionMatrix * (middle + vec4(position.xy * size, 0.0, 0.0));
    }`,
    `uniform float uPower; uniform vec3 uColor; varying vec2 vAt;
    void main() {
      float r = length(vAt);
      float a = pow(max(0.0, 1.0 - r), 2.6);
      gl_FragColor = vec4(uColor, a * uPower);
      #include <colorspace_fragment>
    }`,
    true,
  );
}

/** Cone of light along +x, from radius `r0` at the start to `r1` after `length`. It fades out with the distance. */
export function beam(r0: number, r1: number, length: number, color: string): Shine {
  // CylinderGeometry stands along y with its first radius at the top; turned, the top becomes +x.
  const geometry = new CylinderGeometry(r1, r0, length, 64, 1, true).rotateZ(-Math.PI / 2).translate(length / 2, 0, 0);
  return shine(
    geometry,
    color,
    `varying float vFar; varying vec3 vNormalSeen; varying vec3 vEye;
    void main() {
      vFar = position.x / ${length.toFixed(3)};
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vNormalSeen = normalMatrix * normal;
      vEye = -seen.xyz;
      gl_Position = projectionMatrix * seen;
    }`,
    `uniform float uPower; uniform vec3 uColor; varying float vFar; varying vec3 vNormalSeen; varying vec3 vEye;
    void main() {
      float soft = pow(abs(dot(normalize(vNormalSeen), normalize(vEye))), 1.4);
      float fade = pow(1.0 - vFar, 1.5);
      gl_FragColor = vec4(uColor, 0.8 * soft * fade * uPower);
      #include <colorspace_fragment>
    }`,
    false,
  );
}

/** Burning gas along -y: it follows the inside of an engine down to `exit` and then flies freely. */
export interface Plume {
  mesh: Mesh;
  /** `power` 0 to 1, `length` of the free part, `wide` how much it spreads, `time` moves the flicker. */
  set(power: number, length: number, wide: number, time: number): void;
}

/** `inside` is the outline of the engine as [height, radius] from top to bottom; the last point is the opening. */
export function plume(inside: [number, number][]): Plume {
  const [exit, open] = inside[inside.length - 1];
  const steps = 26;
  const profile = [...inside, ...Array.from({ length: steps }, (_, i): [number, number] => [exit - (i + 1) / steps, open])];
  const geometry = new LatheGeometry(profile.map(([y, r]) => new Vector2(r * 0.97, y)), 40);
  const uniforms = { uPower: { value: 0 }, uLong: { value: 1 }, uWide: { value: 0 }, uTime: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: 2,
    vertexShader: `uniform float uLong; uniform float uWide; uniform float uTime; varying float vFar; varying vec3 vNormalSeen; varying vec3 vEye; varying float vAround;
    void main() {
      vec3 p = position;
      vFar = max(0.0, ${exit.toFixed(4)} - p.y);
      vAround = atan(p.z, p.x);
      if (vFar > 0.0) {
        // First it bulges, at the end it thins out.
        float thin = mix(1.0, 0.25, vFar * vFar) + uWide * sqrt(vFar);
        float flicker = 1.0 + 0.05 * sin(vFar * 26.0 - uTime * 31.0) * vFar;
        p.xz *= thin * flicker;
        p.y = ${exit.toFixed(4)} - vFar * uLong * (1.0 + 0.03 * sin(uTime * 37.0));
      }
      vec4 seen = modelViewMatrix * vec4(p, 1.0);
      vNormalSeen = normalMatrix * normal;
      vEye = -seen.xyz;
      gl_Position = projectionMatrix * seen;
    }`,
    fragmentShader: `uniform float uPower; uniform float uTime; uniform float uWide; varying float vFar; varying vec3 vNormalSeen; varying vec3 vEye; varying float vAround;
    void main() {
      float core = abs(dot(normalize(vNormalSeen), normalize(vEye)));
      float streaks = 0.5 + 0.5 * sin(vAround * 9.0 + sin(vFar * 17.0 - uTime * 23.0) * 1.6);
      vec3 hot = mix(vec3(1.0, 0.45, 0.05), vec3(1.0, 0.90, 0.50), smoothstep(0.35, 1.0, core));
      vec3 cool = mix(vec3(0.90, 0.27, 0.04), vec3(1.0, 0.62, 0.12), core);
      vec3 colour = mix(hot, cool, smoothstep(0.1, 0.75, vFar));
      float soft = vFar > 0.0 ? smoothstep(0.0, mix(0.25, 0.8, vFar), core) : 0.55 + 0.45 * core;
      float fade = (1.0 - smoothstep(0.45, 1.0, vFar)) * (1.0 - 0.3 * streaks * vFar);
      gl_FragColor = vec4(colour, 0.97 * uPower * soft * fade / (1.0 + uWide * 1.6 * min(1.0, vFar * 5.0)));
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.raycast = () => {};
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  return {
    mesh,
    set(power, length, wide, time) {
      uniforms.uPower.value = power;
      uniforms.uLong.value = length;
      uniforms.uWide.value = wide;
      uniforms.uTime.value = time;
      mesh.visible = power > 0.01;
    },
  };
}

/** Many soft round specks in one draw call: smoke, steam, clouds, stars. Size in units of the thing. */
export class Specks {
  readonly points: Points;
  private readonly at: BufferAttribute;
  private readonly look: BufferAttribute;

  constructor(
    readonly count: number,
    color: string,
    shade: string,
    /** 0 is a hard dot, 1 a soft cloud. */
    soft: number,
  ) {
    const geometry = new BufferGeometry();
    this.at = new BufferAttribute(new Float32Array(count * 3), 3);
    this.look = new BufferAttribute(new Float32Array(count * 2), 2);
    geometry.setAttribute('position', this.at);
    geometry.setAttribute('look', this.look);
    const high = { value: 800 };
    const material = new ShaderMaterial({
      uniforms: { uHigh: high, uColor: { value: new Color(color) }, uShade: { value: new Color(shade) } },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec2 look; uniform float uHigh; varying float vAlpha;
      void main() {
        vAlpha = look.y;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = look.y < 0.004 ? 0.0 : look.x * length(modelMatrix[0].xyz) * projectionMatrix[1][1] * uHigh * 0.5 / gl_Position.w;
      }`,
      fragmentShader: `uniform vec3 uColor; uniform vec3 uShade; varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        float a = 1.0 - smoothstep(${(0.9 - 0.9 * soft).toFixed(3)}, 1.0, r);
        gl_FragColor = vec4(mix(uColor, uShade, smoothstep(-0.4, 0.9, p.y)), a * vAlpha);
        #include <colorspace_fragment>
      }`,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.raycast = () => {};
    this.points.renderOrder = 7;
    this.points.onBeforeRender = (renderer: WebGLRenderer) => void (high.value = renderer.domElement.height);
  }

  put(i: number, x: number, y: number, z: number, size: number, alpha: number): void {
    this.at.setXYZ(i, x, y, z);
    this.look.setXY(i, size, alpha);
  }

  done(): void {
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}
