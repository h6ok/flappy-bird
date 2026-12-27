/**
 * Mood of the world: palettes, lights, fog and the uniforms every world shader
 * shares. Two moods (clear morning, stormy dusk) blend through `setMood`.
 */
import * as THREE from 'three';

/** Direction towards the visible sun: low, ahead and slightly to the left. */
export const SUN = new THREE.Vector3(-0.3, 0.2, -1).normalize();
/** The key light is cheated round to the left so shapes facing the camera stay lit. */
export const KEY = new THREE.Vector3(-0.6, 0.74, 0.3).normalize();
/** Half size of the area around the ship that gets real shadows. */
const SHADOW_REACH = 34;

export const glslVec3 = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(', ')})`;

/**
 * Low sky as a tint of the fog colour. Fog, sky, sea and haze all use it, so
 * anything fully fogged is exactly the sky behind it and there is no hard line.
 */
export const LOW_SKY = /* glsl */ `
#ifndef LOW_SKY
#define LOW_SKY
const vec3 SUN_DIR = ${glslVec3(SUN)};
vec3 lowSky(vec3 horizon, vec3 dir) {
  float up = clamp(dir.y, 0.0, 1.0);
  float s = max(dot(dir, SUN_DIR), 0.0);
  float s2 = s * s, s4 = s2 * s2, s16 = s4 * s4 * s4 * s4;
  vec3 c = horizon * mix(vec3(1.0), vec3(0.5, 0.86, 1.36), smoothstep(0.0, 0.26, up));
  // Away from the sun the low sky turns from gold to a clear blue.
  // By way of rose: gold and blue mixed directly would be grey.
  float to = dot(dir, SUN_DIR);
  c *= mix(vec3(0.42, 0.9, 1.95), mix(vec3(0.94, 0.8, 1.22), vec3(1.0), smoothstep(0.35, 0.9, to)), smoothstep(-0.45, 0.5, to));
  return c * (1.0 + vec3(0.06, 0.0, -0.08) * s4 + vec3(0.3, 0.1, -0.06) * s16);
}
/** Depth haze: crisp nearby, cool in the middle distance, exactly the low sky at the end. */
vec3 inHaze(vec3 c, vec3 horizon, vec3 dir, float depth, float from, float to) {
  float t = clamp((depth - from) / (to - from), 0.0, 1.0);
  vec3 air = lowSky(horizon, dir) * mix(vec3(0.6, 0.8, 1.06), vec3(1.0), smoothstep(0.15, 0.9, t));
  return mix(c, air, t * (0.55 + t * (1.35 - 0.9 * t)));
}
#endif
`;

/** Patch the fog chunks so every fogged material, whoever owns it, melts into the sky. */
function patchFog() {
  const { ShaderChunk } = THREE;
  ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogView;
#endif`;
  ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = length(mvPosition.xyz);
  vFogView = mvPosition.xyz;
#endif`;
  ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogNear;
  uniform float fogFar;
  varying float vFogDepth;
  varying vec3 vFogView;
  ${LOW_SKY}
#endif`;
  ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  vec3 fogDir = normalize((vec4(vFogView, 0.0) * viewMatrix).xyz);
  gl_FragColor.rgb = inHaze(gl_FragColor.rgb, fogColor, fogDir, vFogDepth, fogNear, fogFar);
#endif`;
}

const COLORS = {
  // name: [clear morning, stormy dusk]
  horizon: [0xe6bd98, 0x8c5a68],
  zenith: [0x1f66c4, 0x171a35],
  sun: [0xffe2b0, 0xff8a5a],
  key: [0xffdcae, 0xd9a0b0],
  rim: [0xffc58a, 0xff7a5c],
  fillSky: [0xa9cdf5, 0x5a5f96],
  fillGround: [0x7d8f8c, 0x423e62],
  deep: [0x044a72, 0x1a3a63],
  shallow: [0x1fa9a8, 0x3a6a86],
  foam: [0xfff4e6, 0xa8a4bc],
  cloudLit: [0xfff3e4, 0xa8707a],
  cloudShade: [0x8facd8, 0x2f3050],
  mountain: [0x567fae, 0x2b2c4c],
};
const NUMBERS = {
  sunPower: [6.5, 1.6],
  keyPower: [3.1, 1.9],
  rimPower: [2.4, 1.7],
  fillPower: [1.5, 1.35],
  reflections: [0.55, 0.4],
  fogNear: [90, 50],
  fogFar: [600, 430],
  swell: [1, 1.7],
};

export function createAtmosphere(scene) {
  patchFog();
  // uBehind: metres of the far layers kept behind the camera, for views that look back.
  const uniforms = { uTime: { value: 0 }, uTravel: { value: 0 }, uMood: { value: 0 }, uFlash: { value: 0 }, uBehind: { value: 0 } };
  const day = {};
  const dusk = {};
  for (const [name, [a, b]] of Object.entries(COLORS)) {
    day[name] = new THREE.Color(a);
    dusk[name] = new THREE.Color(b);
    uniforms[name] = { value: new THREE.Color(a) };
  }
  for (const [name, [a]] of Object.entries(NUMBERS)) uniforms[name] = { value: a };

  scene.fog = new THREE.Fog(0xffffff, 1, 2);
  scene.fog.color = uniforms.horizon.value;
  const fill = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  fill.color = uniforms.fillSky.value;
  fill.groundColor = uniforms.fillGround.value;
  key.color = uniforms.key.value;
  // Back light from the visible sun: bright edges on everything we chase.
  const rim = new THREE.DirectionalLight();
  rim.color = uniforms.rim.value;
  rim.position.copy(SUN).setY(0.42);
  scene.add(fill, key, key.target, rim);

  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.06;
  key.shadow.bias = -0.0006;
  key.shadow.radius = 2.5;
  Object.assign(key.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 20, far: 180,
  });

  let mood = -1;
  const atmosphere = {
    uniforms,
    /** @type {THREE.Texture[]} reflections for the clear and the stormy mood */
    environments: [],
    /** @param {number} value 0 clear morning .. 1 stormy dusk */
    setMood(value) {
      if (value === mood) return;
      mood = value;
      uniforms.uMood.value = value;
      for (const name of Object.keys(COLORS)) uniforms[name].value.lerpColors(day[name], dusk[name], value);
      for (const [name, [a, b]] of Object.entries(NUMBERS)) uniforms[name].value = a + (b - a) * value;
      scene.fog.near = uniforms.fogNear.value;
      scene.fog.far = uniforms.fogFar.value;
      key.intensity = uniforms.keyPower.value;
      rim.intensity = uniforms.rimPower.value;
      fill.intensity = uniforms.fillPower.value;
      atmosphere.refresh();
      scene.environmentIntensity = uniforms.reflections.value;
    },
    /** Pick the reflections that fit the mood best. */
    refresh() {
      scene.environment = atmosphere.environments[mood < 0.5 ? 0 : 1] ?? atmosphere.environments[0] ?? null;
    },
    /** Sheet lightning behind the clouds. @param {number} amount 0..1 */
    flash(amount) {
      uniforms.uFlash.value = amount;
      fill.intensity = uniforms.fillPower.value * (1 + amount * 1.2);
    },
    /**
     * Freeze and empty the shadow map instead of toggling `castShadow`: that would
     * recompile every lit material, just when frames are slow.
     */
    setShadows(renderer, enabled) {
      if (enabled === renderer.shadowMap.autoUpdate) return;
      renderer.shadowMap.autoUpdate = enabled;
      if (enabled || !key.shadow.map) return;
      renderer.setRenderTarget(key.shadow.map);
      renderer.clear();
      renderer.setRenderTarget(null);
    },
    follow(z) {
      key.target.position.set(0, 6, z - 18);
      key.position.copy(KEY).multiplyScalar(90).add(key.target.position);
    },
  };
  return atmosphere;
}
