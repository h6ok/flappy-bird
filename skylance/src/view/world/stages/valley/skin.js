/** Two tiling pictures of what things are made of here, painted by the GPU while the stage loads. RG slope, B height, A cracks. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const SIZE = 512;

const COMMON = /* glsl */ `
  varying vec2 vUv;
  vec2 hash2(vec2 p, vec2 period) {
    p = mod(p, period) + 0.5;
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
  }
  float corner(vec2 i, vec2 f, vec2 o, vec2 period) { return dot(hash2(i + o, period) * 2.0 - 1.0, f - o); }
  float noise(vec2 uv, vec2 period) {
    vec2 p = uv * period, i = floor(p), f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(corner(i, f, vec2(0.0), period), corner(i, f, vec2(1.0, 0.0), period), u.x),
      mix(corner(i, f, vec2(0.0, 1.0), period), corner(i, f, vec2(1.0), period), u.x), u.y);
  }`;
/** Strings that run upwards, split and join again, with gaps between them. */
const FIBRE = /* glsl */ `
  float shape(vec2 uv, out float crack) {
    float wind = noise(uv, vec2(5.0, 4.0)) * 0.05 + noise(uv, vec2(11.0, 9.0)) * 0.018;
    vec2 p = vec2(uv.x + wind, uv.y);
    float strings = 1.0 - abs(noise(p, vec2(26.0, 5.0))) * 2.6;
    float fine = 1.0 - abs(noise(p, vec2(71.0, 11.0))) * 2.4;
    float frayed = noise(p, vec2(120.0, 40.0));
    crack = 1.0 - smoothstep(0.05, 0.4, strings + noise(uv, vec2(9.0)) * 0.6);
    return clamp(strings * 0.55 + fine * 0.35 + frayed * 0.25 - crack * 0.35, -0.4, 1.0);
  }`;
/** Old hide: plates with cracks between them, creased, pitted. */
const HIDE = /* glsl */ `
  float shape(vec2 uv, out float crack) {
    vec2 q = uv + vec2(noise(uv, vec2(6.0)), noise(uv + 0.37, vec2(6.0))) * 0.05;
    vec2 p = q * 12.0, i = floor(p), f = fract(p);
    float first = 9.0, second = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      float d = length(o + 0.1 + 0.8 * hash2(i + o, vec2(12.0)) - f);
      if (d < first) { second = first; first = d; } else second = min(second, d);
    }
    float wall = second - first;
    crack = (1.0 - smoothstep(0.02, 0.16, wall)) * smoothstep(-0.12, 0.2, noise(uv + 0.2, vec2(7.0)));
    float crease = 1.0 - abs(noise(q, vec2(31.0))) * 2.2;
    float pits = noise(uv, vec2(80.0));
    return clamp(0.35 + smoothstep(0.0, 0.5, wall) * 0.25 + crease * 0.3 + pits * 0.3 - crack * 0.6, -0.4, 1.0);
  }`;

/** @returns {{ fibre: THREE.Texture, hide: THREE.Texture, steps: (() => void)[], dispose: () => void }} */
export function createValleySkin(renderer) {
  const paint = (shape) => {
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true, depthBuffer: false,
    });
    const step = () => {
      const quad = new FullScreenQuad(new THREE.ShaderMaterial({
        toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: /* glsl */ `
          ${COMMON}
          ${shape}
          void main() {
            float e = 1.0 / ${SIZE.toFixed(1)};
            float crack, other;
            float h = shape(vUv, crack);
            vec2 slope = vec2(shape(vUv + vec2(e, 0.0), other) - h, shape(vUv + vec2(0.0, e), other) - h) * 2.4;
            gl_FragColor = vec4(clamp(slope * 0.5 + 0.5, 0.0, 1.0), clamp(h * 0.7 + 0.25, 0.0, 1.0), crack);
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
  const all = [paint(FIBRE), paint(HIDE)];
  return {
    fibre: all[0].target.texture,
    hide: all[1].target.texture,
    steps: all.map(({ step }) => step),
    dispose() {
      for (const { target } of all) target.dispose();
    },
  };
}
