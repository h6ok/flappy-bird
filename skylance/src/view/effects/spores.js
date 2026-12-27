/**
 * Spores and pollen that hang in the air of the valley. One instanced draw
 * call; the shader keeps them in a box around the craft and moves them, so they
 * cost no work per spore. The craft pushes them aside and leaves them turning
 * in its wake, and every shot opens a lane that closes again.
 */
import * as THREE from 'three';
import { prefersReducedMotion } from './timing.js';

const COUNT = 1400;
const LANES = 6;
const LANE_LIFE = 1.4; // seconds until a lane has closed

const vertexShader = /* glsl */ `
  #define LANES ${LANES}
  attribute vec4 aSeed;
  uniform float uTime;
  uniform vec4 uCraft;    // xyz, speed
  uniform vec4 uWake;     // sideways and upward drift per metre behind, strength, calm
  uniform vec4 uLane[LANES];   // x, y, z of the shot, strength
  uniform vec4 uCourse[LANES]; // x and y per metre of -z, speed, seconds since the shot was fired
  varying vec2 vUv;
  varying vec4 vLight;
  #include <fog_pars_vertex>
  const vec3 BOX = vec3(64.0, 25.0, 120.0);

  void main() {
    vUv = position.xy * 2.0;
    float way = aSeed.w * 6.283;
    vec3 p = aSeed.xyz * BOX;
    p.x += uTime * 1.1 + sin(uTime * 0.7 + way) * 1.2;
    p.y += sin(uTime * 0.5 + way * 3.0) * 1.0 - uTime * 0.25;
    p.z += sin(uTime * 0.4 + way * 5.0) * 1.5;
    p.x = mod(p.x, BOX.x) - BOX.x * 0.5;
    p.y = mod(p.y, BOX.y) + 0.4;
    float from = uCraft.z - 98.0;
    p.z = from + mod(p.z - from, BOX.z);
    float shown = smoothstep(0.0, 26.0, p.z - from) * smoothstep(0.0, 3.0, BOX.y + 0.4 - p.y) * smoothstep(0.4, 1.6, p.y);
    shown *= smoothstep(0.0, 5.0, BOX.x * 0.5 - abs(p.x));

    // Shots: pushed off their line right after they pass, then back into place.
    vec2 off = vec2(0.0);
    for (int i = 0; i < LANES; i++) {
      float behind = p.z - uLane[i].z;
      float since = behind / max(uCourse[i].z, 1.0);
      if (behind < 0.0 || since > uCourse[i].w) continue;
      vec2 aside = p.xy - uLane[i].xy + uCourse[i].xy * behind;
      float r = length(aside) + 0.001;
      off += aside / r * uLane[i].w * exp(-r * r / (4.0 + uLane[i].w * 4.0)) * (1.0 - exp(-since * 14.0)) * exp(-since * 3.0);
    }
    // The craft: a bow wave, then two vortices that turn against each other.
    float after = p.z - uCraft.z;
    vec2 aside = p.xy - uCraft.xy + uWake.xy * max(after, 0.0);
    float r = length(aside) + 0.001;
    float near = exp(-r * r / 20.0) * smoothstep(-7.0, 1.0, after) * exp(-max(after, 0.0) * 0.035) * uWake.z;
    off += aside / r * near * 4.0;
    float turn = near * min(max(after, 0.0) * 0.16, 2.2) * (aside.x < 0.0 ? 1.0 : -1.0) * uWake.w;
    off += vec2(-aside.y, aside.x) / r * turn;
    p.xy += off;
    p.y = max(p.y, 0.3);

    vec4 mvPosition = viewMatrix * vec4(p, 1.0);
    // One in five is a big soft tuft, out of focus.
    float tuft = step(0.8, aSeed.w);
    float size = mix(0.13 + 0.17 * fract(aSeed.w * 17.0), 0.5, tuft);
    mvPosition.xy += position.xy * size;
    // Never a large blot right in front of the lens.
    shown *= smoothstep(2.0, 8.0, -mvPosition.z);
    float glint = 0.65 + 0.35 * sin(uTime * (1.5 + aSeed.x * 2.0) + way * 7.0);
    vec3 colour = mix(vec3(1.3, 1.65, 0.5), vec3(1.7, 1.6, 1.25), step(0.55, fract(aSeed.w * 29.0)));
    vLight = vec4(colour * (1.0 + min(length(off), 2.0) * 0.8), shown * mix(0.95 * glint, 0.2, tuft));
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vLight;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    float r = length(vUv);
    if (r >= 1.0 || vLight.a < 0.01) discard;
    float body = (1.0 - r) * (1.0 - r);
    float core = 1.0 - smoothstep(0.1, 0.4, r);
    float haze = 0.0;
    #ifdef USE_FOG
      haze = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    float show = vLight.a * (1.0 - haze);
    gl_FragColor = vec4((vLight.rgb * body + vec3(0.7) * core) * show, (body * 0.6 + core * 0.3) * show);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createSpores(scene) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  // An even spread without chance: the golden ratio and its kin.
  const seeds = Float32Array.from({ length: COUNT * 4 }, (_, i) => ((i >> 2) + 1) * [0.8191725, 0.6710436, 0.5497005, 0.4502995][i % 4] % 1);
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = COUNT;
  const vectors = () => Array.from({ length: LANES }, () => new THREE.Vector4(0, 0, 0, 0));
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: { value: 0 },
    uCraft: { value: new THREE.Vector4() },
    uWake: { value: new THREE.Vector4() },
    uLane: { value: vectors() },
    uCourse: { value: vectors() },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  scene.add(mesh);

  const lanes = Array.from({ length: LANES }, () => ({ shot: null, left: 0, flying: false }));
  let time = 0;

  function laneOf(id) {
    for (let i = 0; i < LANES; i++) if (lanes[i].shot === id && lanes[i].left > 0) return i;
    return -1;
  }
  function shotWith(id, shots) {
    for (const s of shots) if (s.id === id) return s;
    return null;
  }

  /** A lane goes on along the course of its shot after the shot is gone. */
  function follow(shots, dt) {
    for (const s of shots) {
      if (laneOf(s.id) >= 0) continue;
      // The lane closest to closing gives way, but never one whose shot still flies: with more shots
      // than lanes they would take turns every frame, and none would open.
      let slot = -1;
      for (let i = 0; i < LANES; i++) if (!lanes[i].flying && (slot < 0 || lanes[i].left < lanes[slot].left)) slot = i;
      if (slot < 0) break;
      lanes[slot].flying = true;
      lanes[slot].shot = s.id;
      lanes[slot].left = LANE_LIFE + 1;
      uniforms.uLane.value[slot].set(s.x, s.y, s.z, s.kind === 'charge' ? 4.5 : 2.6);
      uniforms.uCourse.value[slot].set(0, 0, 1, 0);
    }
    for (let i = 0; i < LANES; i++) {
      const lane = lanes[i];
      if (lane.left <= 0) continue;
      lane.left -= dt;
      const at = uniforms.uLane.value[i];
      const course = uniforms.uCourse.value[i];
      const s = shotWith(lane.shot, shots);
      lane.flying = s !== null;
      if (s) {
        const v = Math.max(1, -s.vz);
        at.set(s.x, s.y, s.z, at.w);
        course.set(s.vx / v, s.vy / v, v, course.w + dt);
        lane.left = LANE_LIFE;
      } else {
        at.x += course.x * course.z * dt;
        at.y += course.y * course.z * dt;
        at.z -= course.z * dt;
        course.w += dt;
      }
      if (lane.left <= 0) at.w = 0;
    }
  }

  return {
    /** @param {boolean} on whether there are any in this stage */
    show(on) {
      mesh.visible = on;
      for (let i = 0; i < LANES; i++) {
        lanes[i].left = 0;
        lanes[i].shot = null;
        lanes[i].flying = false;
        uniforms.uLane.value[i].w = 0;
      }
    },
    update({ player: p, shots, speed, status }, dt) {
      if (!mesh.visible) return;
      time += dt;
      uniforms.uTime.value = time;
      uniforms.uCraft.value.set(p.x, p.y, p.z, speed);
      const v = Math.max(speed, 10);
      const rolling = p.rollT > 0 ? 0.7 : 0;
      const push = status === 'playing' ? 1 + (p.boosting ? 0.5 : 0) + rolling : 0.3;
      uniforms.uWake.value.set(p.vx / v, p.vy / v, push, prefersReducedMotion() ? 0.3 : 1 + rolling);
      follow(shots, dt);
    },
  };
}
