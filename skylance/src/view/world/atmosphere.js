/**
 * Mood of the world: lights, fog and the uniforms every world shader shares.
 * Each stage brings its own palette; `setMood` blends along it.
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
 * @param {{ up: string, away: string, aside: string, middle: string }} tints as RGB: higher up, away from the sun,
 *   on the way there, and what stands halfway in the haze
 */
export const lowSkyWith = ({ up, away, aside, middle }) => /* glsl */ `
#ifndef LOW_SKY
#define LOW_SKY
const vec3 SUN_DIR = ${glslVec3(SUN)};
vec3 lowSky(vec3 horizon, vec3 dir) {
  float up = clamp(dir.y, 0.0, 1.0);
  float s = max(dot(dir, SUN_DIR), 0.0);
  float s2 = s * s, s4 = s2 * s2, s16 = s4 * s4 * s4 * s4;
  vec3 c = horizon * mix(vec3(1.0), vec3(${up}), smoothstep(0.0, 0.26, up));
  // Away from the sun the low sky turns from gold to a clear blue.
  // By way of rose: gold and blue mixed directly would be grey.
  float to = dot(dir, SUN_DIR);
  c *= mix(vec3(${away}), mix(vec3(${aside}), vec3(1.0), smoothstep(0.35, 0.9, to)), smoothstep(-0.45, 0.5, to));
  return c * (1.0 + vec3(0.06, 0.0, -0.08) * s4 + vec3(0.3, 0.1, -0.06) * s16);
}
/** Depth haze: crisp nearby, cool in the middle distance, exactly the low sky at the end. */
vec3 inHaze(vec3 c, vec3 horizon, vec3 dir, float depth, float from, float to) {
  float t = clamp((depth - from) / (to - from), 0.0, 1.0);
  vec3 air = lowSky(horizon, dir) * mix(vec3(${middle}), vec3(1.0), smoothstep(0.3, 1.0, t));
  return mix(c, air, t * (0.4 + t * (1.2 - 0.6 * t)));
}
#endif
`;
export const LOW_SKY = lowSkyWith({ up: '0.5, 0.86, 1.36', away: '0.42, 0.9, 1.95', aside: '0.94, 0.8, 1.22', middle: '0.5, 0.71, 1.0' });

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

/**
 * The light of a stage at successive moments; `setMood` blends from the first to the last.
 * @typedef {object} Palette
 * @property {Record<string, number[]>} colors one colour per moment, for every name in COLORS
 * @property {Record<string, number[]>} numbers one value per moment, for every name in NUMBERS
 * @property {number} [storm] how much of the mood is bad weather, for shaders that ask
 * @property {THREE.Vector3} [key] direction the key light comes from
 */
const COLORS = [
  'horizon', 'zenith', 'sun', 'key', 'rim', 'fillSky', 'fillGround', 'deep', 'shallow', 'foam', 'cloudLit', 'cloudShade', 'mountain',
];
const NUMBERS = ['sunPower', 'keyPower', 'rimPower', 'fillPower', 'reflections', 'fogNear', 'fogFar', 'swell'];

export function createAtmosphere(scene) {
  patchFog();
  // uBehind: metres of the far layers kept behind the camera, for views that look back.
  const uniforms = { uTime: { value: 0 }, uTravel: { value: 0 }, uMood: { value: 0 }, uFlash: { value: 0 }, uBehind: { value: 0 } };
  for (const name of COLORS) uniforms[name] = { value: new THREE.Color() };
  for (const name of NUMBERS) uniforms[name] = { value: 0 };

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

  let palette = null;
  let shades = null; // the palette's colours, ready to blend
  let mood = -1;
  const atmosphere = {
    uniforms,
    /** @type {THREE.Texture[]} reflections for successive moods, evenly spread from first to last */
    environments: [],
    /** Take on the light of a stage. @param {Palette} next @param {THREE.Texture[]} environments its reflections, possibly still to be filled */
    wear(next, environments) {
      palette = next;
      shades = Object.fromEntries(COLORS.map((name) => [name, next.colors[name].map((hex) => new THREE.Color(hex))]));
      atmosphere.environments = environments;
      const now = Math.max(mood, 0);
      mood = -1;
      atmosphere.setMood(now);
    },
    /** What `wear` was last called with, to restore it. */
    worn: () => [palette, atmosphere.environments, mood],
    /** @param {number} value 0 first .. 1 last moment of the palette */
    setMood(value) {
      if (value === mood) return;
      mood = value;
      uniforms.uMood.value = value * (palette.storm ?? 1);
      const steps = shades.horizon.length - 1;
      const from = Math.min(Math.floor(value * steps), steps - 1);
      const t = value * steps - from;
      for (const name of COLORS) uniforms[name].value.lerpColors(shades[name][from], shades[name][from + 1], t);
      for (const name of NUMBERS) {
        const [a, b] = [palette.numbers[name][from], palette.numbers[name][from + 1]];
        uniforms[name].value = a + (b - a) * t;
      }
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
      const { environments } = atmosphere;
      const best = Math.min(Math.floor(mood * environments.length), environments.length - 1);
      scene.environment = environments[best] ?? environments[0] ?? null;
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
      key.position.copy(palette.key ?? KEY).multiplyScalar(90).add(key.target.position);
    },
  };
  return atmosphere;
}
