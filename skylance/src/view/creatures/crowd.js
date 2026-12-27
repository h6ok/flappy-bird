/**
 * The walls of the roost: thousands of closed wings on ropes of sleepers on both
 * sides of the course. Only a picture; the moths of the rules (sim/valley/moth.js)
 * sleep in front of them. They stir near a light, and when the roost wakes, the
 * alarm runs along the walls: wings lift, false eyes open, every third one flies.
 */
import * as THREE from 'three';
import { createRng, damp } from '../../core/math.js';
import { ROOST_AHEAD } from '../../sim/valley/groups.js';
import { VALLEY } from '../../sim/valley/stage.js';

const SLEEPERS = VALLEY.script.filter(({ path }) => path === 'roost');
const GROUP = SLEEPERS[0].group;
const FROM = SLEEPERS[0].at + ROOST_AHEAD - 30;
const TO = SLEEPERS[SLEEPERS.length - 1].at + ROOST_AHEAD + 30;
/** Metres between two ropes on one side, and between two moths on a rope. */
const ROPE = 5;
const STEP = 0.72;
/** Metres that are drawn together, and from how far. */
const SECTION = 65;
const SEEN = 190;

/** Outline of one pair of wings on the right side, seen from behind, as fans from the root. */
const FORE = [[0, 0.3], [0.12, 0.72], [0.6, 0.98], [1.15, 1.08], [1.6, 0.92], [1.52, 0.62], [1.3, 0.3], [1.02, 0.02], [0.5, -0.12], [0, -0.1]];
const HIND = [[0, 0.05], [0.6, 0.06], [1.08, 0], [1.24, -0.32], [1.08, -0.72], [0.74, -1.04], [0.5, -0.9], [0.26, -0.98], [0.04, -0.5]];

const vertexShader = /* glsl */ `
  attribute vec3 place;
  attribute vec4 own; // turn, size, seed, 1 for those that fly off
  uniform float uTime, uWoke, uFromZ, uStir;
  uniform vec3 uShip;
  varying vec2 vAt;
  varying vec3 vOut, vPlace;
  varying float vLift, vSeed, vHigh;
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
    float bent = (1.0 - clamp(open, -0.1, 1.1)) * 1.5; // the wings shut in front of their upper sides, like a leaf
    vec3 p = vec3(position.x * cos(bent), position.y, abs(position.x) * sin(bent));
    vec3 n = vec3(-sign(position.x) * sin(bent), 0.0, cos(bent));
    // The tips hang away from the rope.
    float hang = 0.35 * own.z;
    p = vec3(p.x, p.y * cos(hang) - p.z * sin(hang) * 0.6, p.z + p.y * sin(hang) * 0.5) * own.y;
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
    vHigh = 0.35 + 0.65 * smoothstep(4.0, 24.0, world.y);
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 uShip;
  uniform float uCharge;
  varying vec2 vAt;
  varying vec3 vOut, vPlace;
  varying float vLift, vSeed, vHigh;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec2 at = vec2(abs(vAt.x), vAt.y);
    float vein = abs(fract(atan(at.y - 0.1, at.x + 0.15) * 4.2) - 0.5);
    float band = smoothstep(0.55, 0.95, sin(length(at - vec2(0.0, 0.1)) * 9.0 + vSeed * 2.0));
    float upper = gl_FrontFacing ? 1.0 : 0.0; // the side with the eyes
    // From below a dead leaf, from above dark velvet with a pale rim.
    vec3 leaf = mix(vec3(0.05, 0.036, 0.028), vec3(0.15, 0.115, 0.075), 0.3 * band + 0.6 * vSeed) * (0.55 + 0.6 * smoothstep(0.03, 0.2, vein));
    vec3 velvet = mix(vec3(0.03, 0.016, 0.026), vec3(0.16, 0.12, 0.1), 0.25 * band + 0.5 * smoothstep(1.15, 1.6, at.x));
    vec3 hide = mix(leaf, velvet, upper) * (0.6 + 0.5 * smoothstep(0.0, 0.5, at.x));
    vec3 n = normalize(gl_FrontFacing ? vOut : -vOut);
    vec3 toEye = normalize(cameraPosition - vPlace);
    float rim = pow(1.0 - abs(dot(n, toEye)), 2.0);
    vec3 toShip = uShip - vPlace;
    float gap = length(toShip);
    float lamp = max(0.0, dot(n, toShip / gap) * 0.7 + 0.3) / (1.0 + gap * gap * 0.004);
    vec3 color = hide * (0.1 + 0.3 * vHigh) + vec3(0.03, 0.045, 0.035) * rim;
    color += hide * lamp * (vec3(0.35, 0.75, 0.95) + uCharge * vec3(1.3, 2.3, 0.7));
    // The false eye: shut wings hide it.
    float d = length((at - vec2(0.88, 0.45)) * vec2(1.0, 1.15)) / (0.17 + 0.12 * vSeed);
    float iris = smoothstep(1.0, 0.8, d) * smoothstep(0.42, 0.5, d);
    color = mix(color, vec3(0.006), smoothstep(1.4, 1.15, d) * 0.85 * upper);
    color += vec3(0.5, 0.43, 0.05) * iris * upper * vLift * (0.25 + 0.9 * vSeed);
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

/** Where they sleep, in sections along the course: `place` x, y, z, and `own` turn, size, seed, flies off. */
export function layOutCrowd() {
  const rng = createRng(41);
  const sections = Array.from({ length: Math.ceil((TO - FROM) / SECTION) }, (_, i) => ({ from: FROM + i * SECTION, sleepers: [] }));
  for (const side of [-1, 1]) for (let along = FROM; along < TO; along += ROPE * (0.7 + 0.6 * rng())) {
    const { sleepers } = sections[Math.floor((along - FROM) / SECTION)];
    const out = 17.5 + 5.5 * rng();
    const end = 3 + 12 * rng() ** 1.6;
    for (let y = 21 + 5 * rng(); y > end; y -= STEP) {
      const thin = 1.1 * Math.min(1, (y - end) / 4 + 0.3); // a rope tapers off
      const around = rng() * Math.PI * 2;
      sleepers.push({
        rank: rng(),
        place: [side * (out + Math.sin(around) * thin), y + (rng() - 0.5) * 0.7, -(along + Math.cos(around) * thin)],
        own: [side * -0.4 + (rng() - 0.5) * 2.6, 0.75 + 0.95 * rng() ** 2, rng(), rng() < 0.34 ? 1 : 0],
      });
    }
  }
  // In no order, so that a slow device can leave out the last of them.
  for (const { sleepers } of sections) sleepers.sort((a, b) => a.rank - b.rank);
  return sections;
}

export function createCrowd(scene) {
  const { position, index } = wings();
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: { value: 0 }, uWoke: { value: -1 }, uFromZ: { value: 0 }, uStir: { value: 0 }, uCharge: { value: 0 }, uShip: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, fog: true, side: THREE.DoubleSide });
  const sections = layOutCrowd().map(({ from, sleepers }) => {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setIndex(index);
    geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(sleepers.flatMap(({ place }) => place)), 3));
    geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(sleepers.flatMap(({ own }) => own)), 4));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return { from, mesh, count: sleepers.length };
  });

  return {
    update(state, dt, time, lite) {
      const { player } = state;
      const distance = -player.z;
      let seen = false;
      for (const { from, mesh, count } of sections) {
        mesh.visible = distance > from - SEEN && distance < from + SECTION + 15;
        mesh.geometry.instanceCount = lite ? Math.ceil(count * 0.55) : count;
        seen ||= mesh.visible;
      }
      if (!seen) return;
      const flock = state.groups[GROUP]?.flock;
      const awake = Boolean(flock) && !flock.asleep;
      if (awake && uniforms.uWoke.value < 0) uniforms.uFromZ.value = player.z - 30;
      uniforms.uWoke.value = awake ? state.time - flock.woke : -1;
      uniforms.uTime.value = time;
      uniforms.uCharge.value = player.charge;
      uniforms.uStir.value = damp(uniforms.uStir.value, player.charge, 5, dt);
      uniforms.uShip.value.set(player.x, player.y, player.z);
    },
    hide() { for (const { mesh } of sections) mesh.visible = false; },
    dispose() {
      for (const { mesh } of sections) {
        scene.remove(mesh);
        mesh.geometry.dispose();
      }
      material.dispose();
    },
  };
}
