/**
 * The breath of the serpent: dark water that pours out of the throat and fans
 * out to the size of `state.beams` where it crosses the ship. One draw call.
 */
import * as THREE from 'three';

const ROWS = 36;
const ROUND = 40;
const FADE = 0.3;
/** Its front stands this far behind the nose of the ship. */
const PAST = 1.5;

const vertexShader = /* glsl */ `
  uniform vec3 uMouth;
  uniform vec3 uCentre;
  uniform vec2 uHalf;
  uniform float uTime;
  uniform float uReach;
  varying vec2 vAcross; // -1 to 1 on both axes of the cut
  varying vec3 vFlow; // metres across, up, and along the way from the mouth
  varying float vPast;
  varying float vFront;
  void main() {
    float far = uCentre.z + ${PAST.toFixed(1)} - uMouth.z;
    float along = min(position.z, 1.0) * uReach * far;
    float open = smoothstep(0.0, 1.0, clamp(along / (uCentre.z - uMouth.z), 0.0, 1.0));
    vec2 across = vec2(position.x, position.y);
    vec2 size = mix(vec2(1.1), uHalf, open);
    // It wallows on its way; where it can hurt it is exactly as wide as the rules say.
    float loose = sin(open * 3.14159);
    vec2 wave = vec2(sin(along * 0.16 - uTime * 6.0), cos(along * 0.13 - uTime * 5.0)) * 0.7 * loose;
    vec2 centre = mix(uMouth.xy, uCentre.xy, open) + wave;
    vAcross = across;
    vFront = step(1.0001, position.z);
    vFlow = vec3(across * size, along);
    vPast = along - (uCentre.z - uMouth.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(centre + across * size, uMouth.z + along, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec2 vAcross;
  varying vec3 vFlow;
  varying float vPast;
  varying float vFront;
  uniform vec2 uHalf;
  float hash(vec2 p) {
    p = fract(p * vec2(0.3183, 0.3679) + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * (p.x + p.y));
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    // Long strands: they race, but any one spot changes less than three times a second.
    float side = vFlow.x + vFlow.y;
    float flow = vFlow.z * 0.055 - uTime * 2.2;
    float swirl = noise(vec2(side * 0.22, flow * 0.6)) - 0.5;
    float water = noise(vec2(side * 0.55 + swirl * 3.0, flow));
    float strand = 1.0 - abs(noise(vec2(side * 0.9 + swirl * 5.0 + 9.0, flow * 0.9 + 4.0)) * 2.0 - 1.0);
    strand = smoothstep(0.72, 1.0, strand);
    float mouth = exp(-vFlow.z * 0.07);
    vec3 color = mix(vec3(0.0, 0.004, 0.01), vec3(0.015, 0.11, 0.085), water * water);
    color += vec3(0.42, 0.85, 0.08) * (strand * 0.6 * smoothstep(0.2, 0.7, water) + smoothstep(0.6, 0.95, water) * 0.25 + mouth * 0.5);
    float alpha = 0.66 - 0.26 * water + 0.25 * strand;
    // The front that would hit the ship: boiling foam within a torn rim in the colours of the globs.
    vec2 spot = vFlow.xy;
    vec2 stir = vec2(noise(spot * 0.5 + vec2(0.0, uTime * 0.9)), noise(spot * 0.5 + vec2(uTime * 0.8, 7.0))) - 0.5;
    float foam = noise(spot * 1.1 + stir * 4.0 + 20.0) * 0.6 + noise(spot * 2.9 - stir * 5.0 + 40.0) * 0.4;
    vec2 inside = (1.0 - abs(vAcross)) * uHalf;
    float deep = mix(${PAST.toFixed(1)} - vPast, min(inside.x, inside.y), vFront); // metres to the rim
    float torn = deep - foam * 0.3;
    float threads = 1.0 - abs(noise(spot * 1.6 + stir * 6.0 + 60.0) * 2.0 - 1.0);
    float spray = smoothstep(0.55, 0.05, torn) * (0.35 + foam) + smoothstep(0.8, 1.0, threads) * 0.6;
    vec3 front = mix(vec3(0.0, 0.025, 0.03), vec3(0.03, 0.17, 0.1), foam) + vec3(0.5, 0.85, 0.12) * spray * 0.75;
    front = mix(front, vec3(1.25, 0.3, 0.05), smoothstep(0.15, 0.03, abs(torn - 0.06)) * vFront);
    float churn = max(vFront, smoothstep(5.0 * foam + 1.0, 0.0, deep));
    color = mix(color, front, churn);
    alpha = mix(alpha, 0.72 + 0.25 * min(spray, 1.0), churn) * mix(1.0, smoothstep(-0.04, 0.04, torn), vFront);
    gl_FragColor = vec4(color, 1.0) * alpha * uFade;
  }`;

export function createBreath(scene) {
  // A closed tube with a cut that is round at the edges and flat along the middle.
  const position = [];
  const index = [];
  const corner = (v) => Math.sign(v) * Math.abs(v) ** 0.35;
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= ROUND; j++) {
    const a = (j / ROUND) * Math.PI * 2;
    position.push(corner(Math.cos(a)), corner(Math.sin(a)), i / ROWS);
    if (i < ROWS && j < ROUND) {
      const n = i * (ROUND + 1) + j;
      index.push(n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1);
    }
  }
  // The front: the same outline once more, drawn together to its middle.
  const middle = position.length / 3;
  position.push(0, 0, 2);
  for (let j = 0; j <= ROUND; j++) {
    const a = (j / ROUND) * Math.PI * 2;
    position.push(corner(Math.cos(a)), corner(Math.sin(a)), 2);
    if (j < ROUND) index.push(middle, middle + 1 + j, middle + 2 + j);
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setIndex(index);
  // Water only shows from outside: the tube faces out, the front towards the lens.
  const uniforms = {
    uMouth: { value: new THREE.Vector3() }, uCentre: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector2() },
    uTime: { value: 0 }, uReach: { value: 0 }, uFade: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);
  let lastZ = 0;

  return {
    update(state, dt, time) {
      const beam = state.beams.find((b) => b.living);
      const { uMouth, uCentre, uHalf, uReach, uFade } = uniforms;
      if (beam) {
        if (!mesh.visible) uReach.value = 0;
        uMouth.value.copy(beam.from);
        uCentre.value.copy(beam);
        uHalf.value.set(beam.hw, beam.hh);
        uReach.value = Math.min(1, uReach.value + dt / 0.16);
        uFade.value = 1;
        mesh.visible = true;
      } else if (mesh.visible) {
        // What is left of it travels along with the ship and thins out.
        const by = state.player.z - lastZ;
        uMouth.value.z += by;
        uCentre.value.z += by;
        uFade.value -= dt / FADE;
        mesh.visible = uFade.value > 0;
      }
      lastZ = state.player.z;
      uniforms.uTime.value = time;
    },
  };
}
