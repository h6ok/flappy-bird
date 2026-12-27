/**
 * What corals look like from close by: two tiling textures, painted by the GPU
 * while the stage loads. RG slope, B height, A where living light sits.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const SIZE = 512;

const COMMON = /* glsl */ `
  varying vec2 vUv;
  vec2 hash2(vec2 p, float period) {
    p = mod(p, period) + 0.5;
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
  }
  float noise(vec2 uv, float period) {
    vec2 p = uv * period, i = floor(p), f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define G(o) dot(hash2(i + o, period) * 2.0 - 1.0, f - o)
    return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
  }`;
/** Cups of star corals: a raised rim, thin walls inside, a hollow in the middle. */
const CUPS = /* glsl */ `
  float shape(vec2 uv, out float light) {
    float period = 13.0;
    vec2 p = uv * period, i = floor(p), f = fract(p);
    float first = 9.0, second = 9.0;
    vec2 to = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y);
      vec2 off = o + 0.15 + 0.7 * hash2(i + o, period) - f;
      float d = length(off);
      if (d < first) { second = first; first = d; to = off; } else second = min(second, d);
    }
    float wall = second - first;
    float r = first / max(first + second, 0.01) * 2.0; // 0 in the middle, 1 at the border
    float rim = smoothstep(0.42, 0.66, r) * (1.0 - smoothstep(0.74, 0.96, r));
    float septa = (0.5 + 0.5 * sin(atan(to.y, to.x) * 12.0)) * smoothstep(0.16, 0.4, r) * (1.0 - smoothstep(0.55, 0.9, r));
    light = 1.0 - smoothstep(0.12, 0.42, r);
    return rim * 0.75 + septa * 0.22 - light * 0.32 + smoothstep(0.0, 0.1, wall) * 0.12 + noise(uv, 64.0) * 0.12;
  }`;
/** Ridges of brain corals, winding around each other; the labyrinth itself was grown by tools/reef/maze.js. */
const RIDGES = /* glsl */ `
  uniform sampler2D maze;
  float shape(vec2 uv, out float light) {
    float wave = texture2D(maze, uv).r;
    float ridge = smoothstep(0.2, 0.75, wave);
    // A fine line along the top, comb-like walls down the sides.
    float crest = smoothstep(0.86, 1.0, wave);
    float comb = 0.5 + 0.5 * sin((uv.x * 0.8 + uv.y * 0.6 + noise(uv, 24.0) * 0.012) * 6.2831853 * 100.0);
    light = 1.0 - smoothstep(0.04, 0.3, wave);
    return ridge * 0.85 - crest * 0.12 + comb * 0.1 * ridge * (1.0 - crest) + noise(uv, 48.0) * 0.12;
  }`;

/** @param {Uint8Array} heights of the labyrinth, square
 * @returns {{ cups: THREE.Texture, ridges: THREE.Texture, steps: (() => void)[], dispose: () => void }} */
export function createCoralSkin(renderer, heights) {
  const side = Math.sqrt(heights.length);
  const maze = new THREE.DataTexture(heights, side, side, THREE.RedFormat);
  Object.assign(maze, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  const paint = (shape) => {
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true, depthBuffer: false,
    });
    const step = () => {
      const quad = new FullScreenQuad(new THREE.ShaderMaterial({
        toneMapped: false,
        uniforms: { maze: { value: maze } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: /* glsl */ `
          ${COMMON}
          ${shape}
          void main() {
            float e = 1.0 / ${SIZE.toFixed(1)};
            float light, other;
            float h = shape(vUv, light);
            vec2 slope = vec2(shape(vUv + vec2(e, 0.0), other) - h, shape(vUv + vec2(0.0, e), other) - h) * 2.6;
            gl_FragColor = vec4(clamp(slope * 0.5 + 0.5, 0.0, 1.0), clamp(h * 0.7 + 0.3, 0.0, 1.0), light);
          }`,
      }));
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(before);
      quad.material.dispose();
      quad.dispose();
    };
    return { target, step };
  };
  const all = [paint(CUPS), paint(RIDGES)];
  return {
    cups: all[0].target.texture,
    ridges: all[1].target.texture,
    steps: all.map(({ step }) => step),
    dispose() {
      maze.dispose();
      for (const { target } of all) target.dispose();
    },
  };
}
