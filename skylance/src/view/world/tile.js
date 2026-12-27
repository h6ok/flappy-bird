/**
 * One tiling noise texture, painted by the GPU at start-up and shared by sea and
 * sky. RG: wave slope, B: foam lacework, A: soft cloud noise.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const SIZE = 512;

/**
 * @param {number} [sharpness] of what is seen at a flat angle; every step makes each look at it dearer
 * @returns {{ texture: THREE.Texture, paint: () => void, dispose: () => void }} usable at once, filled by `paint`
 */
export function createTile(renderer, sharpness = 8) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: Math.min(sharpness, renderer.capabilities.getMaxAnisotropy()),
    depthBuffer: false,
  });
  function paint() {
    const quad = new FullScreenQuad(new THREE.ShaderMaterial({
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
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
        }
        float fbm(vec2 uv, float period) {
          float sum = 0.0, gain = 0.5;
          for (int i = 0; i < 5; i++) { sum += noise(uv, period) * gain; period *= 2.0; gain *= 0.5; }
          return sum;
        }
        // Distance to the nearest cell border: closed foam loops.
        float lace(vec2 uv, float period) {
          vec2 p = uv * period, i = floor(p), f = fract(p);
          float first = 9.0, second = 9.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(x, y);
            float d = length(o + hash2(i + o, period) - f);
            if (d < first) { second = first; first = d; } else second = min(second, d);
          }
          return second - first;
        }
        float waves(vec2 uv) { return fbm(uv, 7.0) + 0.25 * (1.0 - abs(noise(uv, 11.0)) * 2.0); }
        void main() {
          float e = 1.0 / ${SIZE.toFixed(1)};
          float h = waves(vUv);
          vec2 slope = vec2(waves(vUv + vec2(e, 0.0)) - h, waves(vUv + vec2(0.0, e)) - h) * 14.0;
          vec2 bend = vec2(noise(vUv, 9.0), noise(vUv + 0.5, 9.0)) * 0.05 + vec2(noise(vUv, 23.0), noise(vUv + 0.5, 23.0)) * 0.03;
          float foam = 1.0 - smoothstep(0.0, 0.2 + 0.5 * max(noise(vUv, 13.0), 0.0), lace(vUv + bend, 8.0));
          foam = max(foam, 0.6 - 0.6 * smoothstep(0.0, 0.25, lace(vUv - bend, 19.0)));
          gl_FragColor = vec4(slope * 0.5 + 0.5, foam, fbm(vUv, 4.0) * 0.9 + 0.5);
        }`,
    }));
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    quad.render(renderer);
    renderer.setRenderTarget(before);
    quad.material.dispose();
    quad.dispose();
  }
  return { texture: target.texture, paint, dispose: () => target.dispose() };
}
