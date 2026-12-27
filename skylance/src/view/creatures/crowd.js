/**
 * The walls of the roost: thousands of closed wings on ropes of sleepers on both
 * sides of the course. Only a picture; the moths of the rules (sim/valley/moth.js)
 * sleep in front of them. They stir near a light, and when the roost wakes, the
 * alarm runs along the walls: wings lift, false eyes open, every third one flies.
 */
import * as THREE from 'three';
import { SPAWN_AHEAD } from '../../config.js';
import { createRng } from '../../core/math.js';
import { ROOST_AHEAD } from '../../sim/valley/groups.js';
import { VALLEY } from '../../sim/valley/stage.js';

const SLEEPERS = VALLEY.script.filter(({ path }) => path === 'roost');
const GROUP = SLEEPERS[0].group;
const FROM = SLEEPERS[0].at + ROOST_AHEAD - 30;
const TO = SLEEPERS[SLEEPERS.length - 1].at + ROOST_AHEAD + 30;
/** Metres between two ropes on one side, and between two moths on a rope. */
const ROPE = 5;
const STEP = 0.8;

/** Outline of one pair of wings on the right side, seen from behind, as fans from the root. */
const FORE = [[0.1, 0.75], [0.75, 0.95], [1.5, 0.85], [1.62, 0.5], [1.2, 0.05], [0.1, -0.1]];
const HIND = [[0.1, 0.05], [1.15, 0], [1.2, -0.5], [0.8, -1.05], [0.4, -0.95], [0.06, -0.5]];

const vertexShader = /* glsl */ `
  attribute vec3 place;
  attribute vec4 own; // turn, size, seed, 1 for those that fly off
  uniform float uTime, uWoke, uFromZ, uStir;
  uniform vec3 uShip;
  varying vec2 vAt;
  varying vec3 vOut, vPlace;
  varying float vLift, vSeed;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    // The alarm needs a moment from one to the next.
    float since = uWoke < 0.0 ? 0.0 : max(0.0, uWoke - abs(place.z - uFromZ) / 75.0 - own.z * 0.5);
    float woken = smoothstep(0.0, 0.35, since);
    float near = 1.0 - smoothstep(12.0, 70.0, distance(uShip.z, place.z));
    float stir = max(uStir * near * (0.35 + 0.3 * own.z), woken);
    float settle = exp(-since * 0.45);
    float flying = own.w * smoothstep(0.5, 1.1, since);
    float beat = sin(uTime * (17.0 + own.z * 5.0) + own.z * 40.0);
    float breath = sin(uTime * (0.8 + own.z * 0.5) + own.z * 30.0) * 0.05;
    float open = 0.12 + breath + stir * 0.72 + beat * (0.05 * uStir * near + 0.22 * woken * settle * (1.0 - flying) + 0.55 * flying);
    float bent = (1.0 - clamp(open, -0.2, 1.1)) * 1.3; // angle of a wing behind the body
    vec3 p = vec3(position.x * cos(bent), position.y, -abs(position.x) * sin(bent));
    vec3 n = vec3(sign(position.x) * sin(bent), 0.0, cos(bent));
    p *= own.y;
    float away = max(0.0, since - 0.8) * flying;
    float turn = own.x + sin(uTime * 0.7 + place.y * 0.4 + place.x) * 0.08 + away * 0.6;
    mat3 yaw = mat3(cos(turn), 0.0, -sin(turn), 0.0, 1.0, 0.0, sin(turn), 0.0, cos(turn));
    vec3 at = place;
    at.x += sin(uTime * 0.6 + place.z) * 0.12 * (24.0 - place.y) * 0.1; // the rope sways
    at += vec3(sin(own.z * 50.0 + since * 2.1) * 2.0 * away - sign(place.x) * away * 1.2, away * (2.5 + away * 1.6), (own.z - 0.5) * away * 7.0);
    vec3 world = at + yaw * p;
    vAt = position.xy;
    vOut = yaw * n;
    vPlace = world;
    vLift = clamp(stir, 0.0, 1.0);
    vSeed = own.z;
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 uShip;
  uniform float uCharge;
  varying vec2 vAt;
  varying vec3 vOut, vPlace;
  varying float vLift, vSeed;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec2 at = vec2(abs(vAt.x), vAt.y);
    float vein = abs(fract(atan(at.y - 0.1, at.x + 0.15) * 4.2) - 0.5);
    float band = smoothstep(0.55, 0.95, sin(length(at - vec2(0.0, 0.1)) * 9.0 + vSeed * 2.0));
    vec3 hide = mix(vec3(0.055, 0.032, 0.045), vec3(0.17, 0.13, 0.10), 0.35 * band + 0.4 * smoothstep(1.0, 1.6, at.x) + 0.25 * vSeed);
    hide *= 0.7 + 0.6 * smoothstep(0.02, 0.12, vein);
    vec3 n = normalize(gl_FrontFacing ? vOut : -vOut);
    vec3 toEye = normalize(cameraPosition - vPlace);
    float rim = pow(1.0 - abs(dot(n, toEye)), 2.0);
    vec3 toShip = uShip - vPlace;
    float gap = length(toShip);
    float lamp = max(0.0, dot(n, toShip / gap) * 0.7 + 0.3) / (1.0 + gap * gap * 0.004);
    vec3 color = hide * (0.35 + 0.55 * max(0.0, n.y * 0.5 + 0.5)) + vec3(0.10, 0.13, 0.11) * rim * 0.5;
    color += hide * lamp * (vec3(0.35, 0.75, 0.95) + uCharge * vec3(2.4, 4.4, 1.3));
    // The false eye: shut wings hide it.
    float d = length((at - vec2(0.88, 0.45)) * vec2(1.0, 1.15)) / 0.3;
    float iris = smoothstep(1.0, 0.8, d) * smoothstep(0.42, 0.5, d);
    color = mix(color, vec3(0.012), smoothstep(1.35, 1.2, d) * 0.8);
    color += vec3(0.5, 0.46, 0.08) * iris * (0.1 + 1.25 * vLift);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

function wings() {
  const position = [];
  const index = [];
  for (const side of [1, -1]) for (const outline of [FORE, HIND]) {
    const n = position.length / 3;
    for (const [x, y] of outline) position.push(x * side, y, 0);
    for (let i = 1; i < outline.length - 1; i++) index.push(n, ...(side > 0 ? [n + i + 1, n + i] : [n + i, n + i + 1]));
  }
  return { position: new THREE.Float32BufferAttribute(position, 3), index };
}

/** Where they sleep: `[x, y, z]`, and turn, size, seed, flies off. */
export function layOutCrowd() {
  const rng = createRng(41);
  const place = [];
  const own = [];
  for (const side of [-1, 1]) for (let along = FROM; along < TO; along += ROPE * (0.7 + 0.6 * rng())) {
    const out = 17.5 + 5.5 * rng();
    const end = 3.5 + 6 * rng();
    for (let y = 21 + 5 * rng(); y > end; y -= STEP) {
      const thin = Math.min(1, (y - end) / 4 + 0.3); // a rope tapers off
      const around = rng() * Math.PI * 2;
      place.push(side * (out + Math.sin(around) * 0.8 * thin), y, -(along + Math.cos(around) * 0.8 * thin));
      own.push(side * -0.35 + (rng() - 0.5) * 1.5, 0.9 + 0.55 * rng(), rng(), rng() < 0.34 ? 1 : 0);
    }
  }
  return { place, own };
}

export function createCrowd(scene) {
  const { place, own } = layOutCrowd();
  const { position, index } = wings();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 3));
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4));
  geometry.instanceCount = place.length / 3;
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: { value: 0 }, uWoke: { value: -1 }, uFromZ: { value: 0 }, uStir: { value: 0 }, uCharge: { value: 0 }, uShip: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, fog: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  return {
    update(state, time) {
      const { player } = state;
      const distance = -player.z;
      mesh.visible = state.stage.id === VALLEY.id && distance > FROM - SPAWN_AHEAD && distance < TO + 20;
      if (!mesh.visible) return;
      const flock = state.groups[GROUP]?.flock;
      const awake = Boolean(flock) && !flock.asleep;
      if (awake && uniforms.uWoke.value < 0) uniforms.uFromZ.value = player.z - 30;
      uniforms.uWoke.value = awake ? state.time - flock.woke : -1;
      uniforms.uTime.value = time;
      uniforms.uCharge.value = player.charge;
      uniforms.uStir.value += (player.charge - uniforms.uStir.value) * 0.08;
      uniforms.uShip.value.set(player.x, player.y, player.z);
    },
    hide() { mesh.visible = false; },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
