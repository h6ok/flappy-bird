/**
 * The dust the Velvet Queen claps out of her wings: a band across the whole
 * course (`state.beams` with `dust`), rolling from her over the ship. A few
 * sheets one behind the other, each with holes where the others are thick.
 */
import * as THREE from 'three';
import { noiseTexture } from './breath.js';

const SHEETS = 6;
const DEPTH = 34; // metres in front of the ship that it fills
const FADE = 0.55;

const vertexShader = /* glsl */ `
  attribute float sheet; // 0 at the ship .. 1 far ahead
  uniform vec4 uBand;    // x, y, half width, half height
  uniform float uShip;   // z of the ship
  uniform float uRoll;   // 0 as it leaves her .. 1 over the ship
  varying vec2 vAt;
  varying float vSheet;
  varying float vHere;
  void main() {
    vAt = position.xy;
    vSheet = sheet;
    vHere = smoothstep(1.0 - uRoll * 1.4, 1.35 - uRoll * 1.4, sheet);
    vec3 p = vec3(uBand.x + position.x * uBand.z, uBand.y + position.y * uBand.w * 1.25, uShip - 2.0 - sheet * ${DEPTH.toFixed(1)});
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime, uFade;
  varying vec2 vAt;
  varying float vSheet;
  varying float vHere;
  void main() {
    // It rushes from both sides to the middle, where the wings met.
    float side = abs(vAt.x);
    vec2 at = vec2(side * 1.7 + uTime * 1.3, vAt.y * 0.34 + vSheet * 3.7);
    float big = texture2D(uNoise, at * 0.42).r;
    float fine = texture2D(uNoise, at * vec2(1.3, 1.9) + big * 0.4).r;
    float body = clamp(big * 0.75 + fine * 0.5 - 0.35, 0.0, 1.0);
    float rim = 1.0 - smoothstep(0.35, 0.98, abs(vAt.y) + (0.5 - big) * 0.4);
    float alpha = clamp(body * 1.5, 0.0, 1.0) * rim * vHere * uFade * 0.62;
    vec3 color = mix(vec3(0.2, 0.09, 0.15), vec3(0.95, 0.7, 0.42), clamp(body * 1.2 + fine * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(color * alpha, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createDust(scene) {
  const position = [];
  const sheet = [];
  const index = [];
  for (let i = 0; i < SHEETS; i++) {
    const n = position.length / 3;
    const far = 1 - i / (SHEETS - 1); // the farthest first
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      position.push(x, y, 0);
      sheet.push(far);
    }
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('sheet', new THREE.Float32BufferAttribute(sheet, 1))
    .setIndex(index);
  const uniforms = {
    uNoise: { value: noiseTexture() }, uBand: { value: new THREE.Vector4() },
    uShip: { value: 0 }, uRoll: { value: 0 }, uTime: { value: 0 }, uFade: { value: 0 },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);

  return {
    update(state, dt, time) {
      const beam = state.beams.find((b) => b.dust);
      if (beam) {
        if (!mesh.visible) uniforms.uRoll.value = 0;
        uniforms.uBand.value.set(beam.x, beam.y, beam.hw, beam.hh);
        uniforms.uFade.value = 1;
        mesh.visible = true;
      } else if (mesh.visible) {
        uniforms.uFade.value -= dt / FADE;
        mesh.visible = uniforms.uFade.value > 0;
      }
      uniforms.uRoll.value = Math.min(1, uniforms.uRoll.value + dt / 0.2);
      uniforms.uShip.value = state.player.z;
      uniforms.uTime.value = time;
    },
  };
}
