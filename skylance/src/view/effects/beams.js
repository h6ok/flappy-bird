/**
 * Glowing capsules (bolts, flames, lights) in one instanced draw call. They are
 * drawn as camera-facing tapered capsules, so a bolt seen end-on, which is the
 * usual view from the cockpit, still shows as a round glow. Anyone may `add`
 * during a frame; `flush` uploads them and starts the next frame empty.
 */
import * as THREE from 'three';

export const BEAM_BUDGET = 256;

export const BEAM = { GLOW: 0, BOLT: 1, HOSTILE: 2, FLAME: 3, CHARGE: 4, GLOB: 5 };

const STRIDE = 14;

/** The shader only uses whole angular frequencies, so every wave repeats after 2 pi seconds. */
const PERIOD = Math.PI * 2;

const vertexShader = /* glsl */ `
  #define NEAR 0.4
  attribute vec4 aFrom;  // xyz, radius
  attribute vec4 aTo;    // xyz, radius
  attribute vec4 aColor; // rgb, strength
  attribute vec2 aStyle; // style, seed
  varying vec2 vPoint;
  varying vec4 vSegment;
  varying vec2 vRadii;
  varying vec4 vColor;
  varying vec2 vStyle;
  varying float vNear; // 0 close to the lens

  void main() {
    vec4 from = aFrom;
    vec4 to = aTo;
    vec4 a = projectionMatrix * viewMatrix * vec4(from.xyz, 1.0);
    vec4 b = projectionMatrix * viewMatrix * vec4(to.xyz, 1.0);
    vColor = aColor;
    vStyle = aStyle;
    vPoint = vec2(0.0);
    vSegment = vec4(0.0);
    vRadii = vec2(1.0);
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    // Hostile fire that has passed the craft fades before it fills the screen.
    bool hostile = aStyle.x == 2.0 || aStyle.x == 5.0;
    vNear = smoothstep(9.0, 20.0, a.w);
    if (hostile) vColor.a *= smoothstep(2.0, 8.0, a.w);
    if (aStyle.x == 5.0) {
      // A glob is large: past the craft it shrinks and is gone. That is about 10 m
      // away, and 13 m on an upright phone, where the camera stands further back.
      float tall = clamp((1.25 - projectionMatrix[1][1] / projectionMatrix[0][0]) / 0.75, 0.0, 1.0); // see framing.js
      float left = smoothstep(mix(5.0, 8.5, tall), mix(10.5, 16.5, tall), a.w);
      vColor.a *= left;
      from.w *= mix(0.5, 1.0, left);
    }
    if (a.w < NEAR && b.w < NEAR) return;
    // Clip the end that is behind the lens, so passing shots slide out of view.
    if (a.w < NEAR) {
      float t = (NEAR - a.w) / (b.w - a.w);
      a = mix(a, b, t);
      from = mix(from, to, t);
    } else if (b.w < NEAR) {
      float t = (NEAR - b.w) / (a.w - b.w);
      b = mix(b, a, t);
      to = mix(to, from, t);
    }
    vec2 stretch = vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
    vec2 pa = a.xy / a.w * stretch;
    vec2 pb = b.xy / b.w * stretch;
    float ra = from.w * projectionMatrix[1][1] / a.w;
    float rb = to.w * projectionMatrix[1][1] / b.w;
    if (hostile) { ra = max(ra, 0.03); rb = max(rb, 0.01); } // hostile fire never gets too small to see
    if (aStyle.x == 1.0) { ra = max(ra, 0.012); rb = max(rb, 0.012); }
    vec2 along = pb - pa;
    float len = length(along);
    along = len > 0.00001 ? along / len : vec2(0.0, 1.0);
    vec2 side = vec2(-along.y, along.x);
    float r = max(ra, rb);
    bool head = position.y > 0.0;
    vec2 p = (head ? pb : pa) + along * position.y * 2.0 * r + side * position.x * 2.0 * r;
    vPoint = p;
    vSegment = vec4(pa, pb);
    vRadii = vec2(ra, rb);
    float depth = head ? b.z / b.w : a.z / a.w;
    gl_Position = vec4(p / stretch, depth, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vPoint;
  varying vec4 vSegment;
  varying vec2 vRadii;
  varying vec4 vColor;
  varying vec2 vStyle;
  varying float vNear; // 0 close to the lens
  #include <common>

  void main() {
    vec2 ab = vSegment.zw - vSegment.xy;
    float along = clamp(dot(vPoint - vSegment.xy, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
    float d = length(vPoint - vSegment.xy - ab * along) / max(mix(vRadii.x, vRadii.y, along), 1e-5);
    // Seen end-on the narrow tail lies in front of the round head and would cut it off along a line.
    if ((vStyle.x > 1.5 && vStyle.x < 2.5) || vStyle.x > 4.5) d = min(d, length(vPoint - vSegment.xy) / max(vRadii.x, 1e-5));
    if (d >= 1.0) discard;
    float strength = vColor.a;
    float soft = (1.0 - d) * (1.0 - d);
    vec3 light = vec3(0.0);
    float cover = 0.0;

    if (vStyle.x < 0.5) {
      light = vColor.rgb * soft + vec3(0.55) * (1.0 - smoothstep(0.0, 0.3, d)) * min(strength, 1.0);
      light *= strength;
      cover = min(0.55, soft * strength * 0.7); // dims the backdrop, so the hue survives
    } else if (vStyle.x < 1.5) {
      float core = (1.0 - smoothstep(0.2, 0.36, d));
      float tail = mix(0.45, 1.0, along);
      light = (vColor.rgb * (soft * 1.1 + core * 0.5) + (vec3(2.2) + vColor.rgb * 0.5) * core) * strength * tail;
      cover = min(0.95, core + soft * 0.9) * tail;
    } else if (vStyle.x < 2.5) {
      // Hot core, dark rim, coloured halo: stands out on bright sky and dark sea.
      float h = length(vPoint - vSegment.xy) / max(vRadii.x, 1e-5);
      float pulse = 0.86 + 0.14 * sin(uTime * 26.0 + vStyle.y * 6.28);
      float core = 1.0 - smoothstep(0.32 * pulse, 0.42 * pulse, h);
      float rim = (1.0 - smoothstep(0.6, 0.74, h)) * (1.0 - core);
      float halo = smoothstep(0.6, 0.74, h) * max(0.0, 1.0 - h) * 2.4;
      float tail = soft * (1.0 - along) * smoothstep(0.7, 1.0, h);
      cover = max(max(core, rim * 0.97), min(0.6, halo + tail));
      light = mix(vColor.rgb, vec3(4.2, 2.6, 3.0), 1.0 - smoothstep(0.06, 0.26, h)) * core;
      light += vec3(0.05, 0.0, 0.03) * rim + vColor.rgb * (halo + tail * 0.8);
      // Heavy fire, with a seed of 1 or more, wears a second, burning ring.
      float ring = step(1.0, vStyle.y) * smoothstep(0.72, 0.8, h) * (1.0 - smoothstep(0.88, 0.97, h));
      light += vec3(4.5, 1.1, 0.05) * ring * pulse;
      cover = max(cover, ring * 0.9) * strength;
      light *= strength;
    } else if (vStyle.x < 3.5) {
      // Exhaust: a hot throat, shock diamonds, then a thin tongue.
      float lick = sin(along * 21.0 - uTime * 70.0 + vStyle.y * 40.0) * 0.5 + sin(along * 47.0 - uTime * 113.0) * 0.5;
      float fade = pow(1.0 - along, 1.7) * (0.88 + 0.12 * lick);
      float diamonds = 0.62 + 0.38 * cos(along * 32.0);
      float core = (1.0 - smoothstep(0.08, 0.5, d + along * 0.3)) * diamonds;
      light = (vColor.rgb * soft * 1.15 + vec3(0.9, 1.6, 2.2) * core) * fade * strength;
      cover = min(0.7, soft * 1.2) * fade;
    } else if (vStyle.x < 4.5) {
      // Charge shot: a ball of plasma with rotating arcs.
      vec2 q = vPoint - vSegment.xy - ab * along;
      float a = atan(q.y, q.x);
      float arcs = pow(0.5 + 0.5 * sin(a * 3.0 + d * 9.0 - uTime * 24.0), 4.0) * (1.0 - smoothstep(0.5, 0.95, d)) * smoothstep(0.2, 0.4, d);
      float core = (1.0 - smoothstep(0.18, 0.42, d));
      float fade = 1.0 - along * 0.85;
      light = (vColor.rgb * (soft * 1.2 + arcs * 0.9) + vec3(2.6, 3.4, 1.6) * core) * strength * fade;
      cover = min(0.9, core + soft + arcs * 0.4) * fade * min(strength, 1.0);
    } else {
      // Spat glob: a wobbling skin of venom around a dark core, in the dark rim
      // and thin outline of hostile fire. Nothing in it glows like a weak point.
      vec2 q = (vPoint - vSegment.xy) / max(vRadii.x, 1e-5);
      float a = atan(q.y, q.x);
      float turn = vStyle.y * 6.28;
      float skin = 0.68 + 0.07 * sin(a * 2.0 + uTime * 9.0 + turn) + 0.05 * sin(a * 3.0 - uTime * 13.0 + turn);
      float h = length(q);
      float inside = 1.0 - smoothstep(skin - 0.05, skin, h);
      float core = 1.0 - smoothstep(0.2, 0.42, h + 0.05 * sin(a * 3.0 + uTime * 7.0 + turn));
      float outline = smoothstep(skin - 0.01, skin + 0.03, h) * (1.0 - smoothstep(skin + 0.07, skin + 0.11, h));
      float rim = smoothstep(skin + 0.07, skin + 0.1, h) * (1.0 - smoothstep(skin + 0.14, skin + 0.22, h));
      float gleam = 1.0 - smoothstep(0.05, 0.15, length(q - vec2(-0.26, 0.32)));
      float tail = (1.0 - inside) * soft * (1.0 - along) * 0.8 * vNear;
      float body = inside * (1.0 - core);
      float murk = 0.78 + 0.22 * sin(q.x * 9.0 + 2.0 * sin(q.y * 7.0 + uTime * 3.0 + turn));
      light = vColor.rgb * (body * murk * (0.35 + 0.55 * smoothstep(0.35, 0.66, h)) + tail) + vec3(0.02, 0.05, 0.01) * core;
      light += vec3(1.7, 0.02, 0.1) * outline + vec3(1.3, 1.4, 0.8) * gleam * inside;
      // Close to the lens it turns to glass: what is behind it stays in sight.
      cover = max(max(inside * 0.95, outline * 0.9), max(rim * 0.75, min(0.6, tail))) * strength * mix(0.45, 1.0, vNear);
      light *= strength * mix(0.45, 1.0, vNear);
    }
    gl_FragColor = vec4(light, cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createBeams(scene) {
  const data = new Float32Array(BEAM_BUDGET * STRIDE);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  let offset = 0;
  for (const [name, size] of [['aFrom', 4], ['aTo', 4], ['aColor', 4], ['aStyle', 2]]) {
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, offset));
    offset += size;
  }
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  scene.add(mesh);
  let count = 0;

  return {
    /** From (x, y, z, radius) to (x, y, z, radius); `color` is linear RGB. */
    add(style, ax, ay, az, ar, bx, by, bz, br, color, strength = 1, seed = 0) {
      if (count === BEAM_BUDGET || strength <= 0.004) return;
      const k = count++ * STRIDE;
      data[k] = ax; data[k + 1] = ay; data[k + 2] = az; data[k + 3] = ar;
      data[k + 4] = bx; data[k + 5] = by; data[k + 6] = bz; data[k + 7] = br;
      data[k + 8] = color[0]; data[k + 9] = color[1]; data[k + 10] = color[2]; data[k + 11] = strength;
      data[k + 12] = style; data[k + 13] = seed;
    },
    glow(x, y, z, radius, color, strength) {
      this.add(BEAM.GLOW, x, y, z, radius, x, y, z, radius, color, strength);
    },
    flush(time) {
      material.uniforms.uTime.value = time % PERIOD;
      geometry.instanceCount = count;
      if (count > 0) {
        buffer.addUpdateRange(0, count * STRIDE);
        buffer.needsUpdate = true;
      }
      count = 0;
    },
  };
}
