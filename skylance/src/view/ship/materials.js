/** Surface of the craft: worn, panelled paint with decals, lamps and the in-flight effects. */
import * as THREE from 'three';
import { DECAL_COLUMNS, DECAL_ROWS, decalTextureInSteps, panelTexturesInSteps } from './model/textures.js';

/** Caps mirror-like glints of the sun: one such pixel would bloom over the whole screen. */
export function limitGlints(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(5.0));\n#include <opaque_fragment>');
}

/** Insert GLSL after a three.js shader chunk. */
const after = (source, chunk, code) => source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

/** Reads the vertex attributes written by `model/kit.js`. Yields wherever it may be interrupted. */
export function* createHullMaterial() {
  const { detail, normal } = yield* panelTexturesInSteps();
  yield;
  const decals = yield* decalTextureInSteps();
  yield;
  const uniforms = {
    uShipZ: { value: 0 },
    uTime: { value: 0 },
    uShimmer: { value: 0 },
    uFlash: { value: 0 },
    uReveal: { value: 1 },
    uPower: { value: 1 },
    uNozzle: { value: 0 },
    uWet: { value: 0 },
    uBelow: { value: new THREE.Color(0, 0, 0) },
    uPollen: { value: 0 },
    uStorm: { value: new THREE.Vector4(0, 1, 0, 0) },
    uDetail: { value: detail },
    uDecals: { value: decals },
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 1,
    roughness: 1,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    limitGlints(shader);
    let vertex = after(shader.vertexShader, 'common', /* glsl */ `
      attribute vec4 surface;
      attribute vec4 decal;
      attribute float flare;
      uniform float uShipZ;
      uniform float uNozzle;
      varying vec4 vSurface;
      varying vec4 vDecal;
      varying float vAlong;
      varying vec2 vPlan;`);
    vertex = after(vertex, 'begin_vertex', /* glsl */ `
      // The nozzle petals breathe with the throttle.
      transformed.xy += normalize(position.xy - vec2(sign(position.x) * 0.8, 0.02) + 1e-5) * flare * uNozzle;`);
    shader.vertexShader = after(vertex, 'project_vertex', /* glsl */ `
      vAlong = (modelMatrix * vec4(transformed, 1.0)).z - uShipZ;
      vSurface = surface;
      vDecal = decal;
      vPlan = position.xz;`);

    let fragment = after(shader.fragmentShader, 'common', /* glsl */ `
      uniform sampler2D uDetail;
      uniform sampler2D uDecals;
      uniform float uTime;
      uniform float uShimmer;
      uniform float uFlash;
      uniform float uReveal;
      uniform float uPower;
      varying vec4 vSurface;
      varying vec4 vDecal;
      varying float vAlong;
      varying vec2 vPlan;
      uniform float uWet;
      uniform vec3 uBelow;
      uniform float uPollen;
      uniform vec4 uStorm; // where lightning is, seen from the craft, and how bright
      /** Drops that run aft in lanes of their own, each with a fading trail. */
      float runningDrops(vec2 p, float lanes, float pace) {
        float x = p.x * lanes;
        float lane = fract(sin(floor(x) * 91.7 + lanes) * 4375.85);
        float across = 1.0 - smoothstep(0.05, 0.32, abs(fract(x + 0.12 * sin(p.y * 5.0 + lane * 20.0)) - 0.5));
        float f = fract(p.y * 0.55 - uTime * pace * (0.6 + lane) + lane * 7.0);
        return across * (0.35 * smoothstep(0.3, 0.8, f) + 0.65 * smoothstep(0.72, 0.84, f)) * (1.0 - smoothstep(0.84, 0.9, f)) * step(0.3, fract(lane * 13.0));
      }`);
    fragment = after(fragment, 'color_fragment', /* glsl */ `
      vec3 skin = texture2D(uDetail, vNormalMapUv).rgb;
      vec3 broad = texture2D(uDetail, vNormalMapUv * 0.37 + 0.21).rgb;
      float show = vDecal.w;
      float occlusion = vSurface.z;
      diffuseColor.rgb *= mix(1.0, mix(0.84, 1.08, skin.r), show);
      vec2 stamp = clamp(vDecal.xy, 0.004, 0.996);
      vec2 cell = vec2(mod(vDecal.z + 0.5, ${DECAL_COLUMNS}.0) - 0.5, floor((vDecal.z + 0.5) / ${DECAL_COLUMNS}.0));
      vec4 ink = texture2D(uDecals, (floor(cell + 0.5) + stamp) / vec2(${DECAL_COLUMNS}.0, ${DECAL_ROWS}.0));
      vec2 within = step(abs(vDecal.xy - 0.5), vec2(0.5));
      // Respawning: the hull knits together from the nose backwards.
      float seam = mix(-5.0, 5.0, uReveal) - vAlong;
      if (seam < 0.0) discard;
      ink.a *= step(-0.5, vDecal.z) * within.x * within.y * (0.75 + 0.35 * broad.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, clamp(ink.a, 0.0, 1.0));
      // Seams collect dirt; dirt also gathers in sheltered corners and streaks aft.
      diffuseColor.rgb *= 1.0 - 0.5 * skin.g * show;
      float grime = smoothstep(0.75, 0.2, occlusion) * (0.35 + 0.65 * broad.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.4, 0.4), grime * 0.75);
      float drops = 0.0;
      if (uWet > 0.0) {
        drops = max(runningDrops(vPlan, 17.0, 1.1), 0.6 * runningDrops(vPlan + 3.7, 29.0, 0.8)) * smoothstep(0.0, 0.5, uWet) * show;
        diffuseColor.rgb *= 1.0 - 0.3 * uWet * show;
      }
      // Paint chips along the edges down to bare metal.
      float chip = smoothstep(0.62, 0.7, vSurface.w * 0.62 + (skin.b - 0.5) * 0.9 + (broad.b - 0.5) * 0.5) * step(vSurface.x, 1.0) * step(0.01, show);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.53, 0.58), chip * 0.85);`);
    fragment = after(fragment, 'roughnessmap_fragment', /* glsl */ `
      roughnessFactor = clamp(vSurface.x + (skin.b - 0.5) * 0.3 * show + skin.g * 0.25 * show + grime * 0.2, 0.16, 0.95);
      roughnessFactor = mix(roughnessFactor, 0.38, chip);
      roughnessFactor = mix(roughnessFactor, max(0.14, roughnessFactor * 0.45), uWet);`);
    fragment = after(fragment, 'metalnessmap_fragment', /* glsl */ `
      metalnessFactor = mix(vSurface.y * step(vSurface.x, 1.0), 0.85, chip);`);
    fragment = after(fragment, 'emissivemap_fragment', /* glsl */ `
      float lamp = max(0.0, vSurface.x - 1.0) * 10.0;
      totalEmissiveRadiance += vColor.rgb * lamp * mix(1.0, uPower, vSurface.y);
      float glancing = pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 2.5);
      totalEmissiveRadiance += vec3(0.45, 0.72, 1.0) * glancing * 0.1 * occlusion;
      float sweep = pow(0.5 + 0.5 * sin(vAlong * 1.7 - uTime * 9.0), 8.0);
      totalEmissiveRadiance += vec3(0.03, 0.9, 1.8) * uShimmer * (glancing * 0.45 + sweep * 0.4);
      totalEmissiveRadiance += vec3(0.9, 0.08, 0.03) * uFlash;
      // Drops and the wet film mirror the sky at a glancing angle.
      totalEmissiveRadiance += vec3(0.5, 0.66, 0.8) * (drops * (0.28 + glancing) + glancing * 0.16 * uWet);
      if (uStorm.w > 0.0) {
        float facing = 0.5 + 0.5 * dot(inverseTransformDirection(normal, viewMatrix), uStorm.xyz);
        totalEmissiveRadiance += (diffuseColor.rgb * vec3(1.2, 1.45, 2.4) * facing * facing * mix(0.4, 1.0, occlusion) + vec3(0.7, 0.85, 1.4) * (drops * 0.7 + glancing * 0.3)) * uStorm.w;
      }
      if (uPollen > 0.0) {
        // Pollen lies on what faces up or forward, thickest in the seams, in clumps and bright grains.
        float up = smoothstep(-0.1, 0.75, inverseTransformDirection(normal, viewMatrix).y);
        float bed = up * (0.35 + 0.65 * broad.b) + 0.5 * skin.g * up;
        float layer = smoothstep(0.75 - 0.6 * uPollen, 1.15 - 0.6 * uPollen, bed) * step(vSurface.x, 1.0);
        vec2 grain = vPlan * 13.0;
        float speck = fract(sin(dot(floor(grain), vec2(12.99, 78.23))) * 43758.55);
        float spot = step(1.0 - 0.3 * uPollen, speck) * (1.0 - smoothstep(0.12, 0.42, length(fract(grain) - 0.5)));
        float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + speck * 90.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.16), layer * 0.6);
        totalEmissiveRadiance += vec3(0.5, 0.66, 0.1) * layer * 0.3 + vec3(1.0, 1.3, 0.3) * spot * (0.25 + up) * twinkle * uPollen;
      }
      // Light from glowing water below wraps around the hull.
      totalEmissiveRadiance += diffuseColor.rgb * uBelow * smoothstep(-0.55, 1.0, -inverseTransformDirection(normal, viewMatrix).y) * mix(0.3, 1.0, occlusion);
      if (uReveal < 1.0) totalEmissiveRadiance += vec3(0.2, 1.8, 4.5) * (1.0 - smoothstep(0.0, 1.1, seam));`);
    shader.fragmentShader = after(fragment, 'aomap_fragment', /* glsl */ `
      float ambient = mix(0.22, 1.0, occlusion);
      // Sunlit water throws more light up than the environment map holds. Scaling what
      // is there keeps the hue of the hour and the shading of the panels.
      float down = max(0.0, -inverseTransformDirection(normal, viewMatrix).y);
      reflectedLight.indirectDiffuse *= ambient * (1.0 + 2.8 * down);
      reflectedLight.indirectSpecular *= ambient * ambient;
      reflectedLight.directDiffuse *= mix(0.6, 1.0, occlusion);
      // The sun must not set whole panels ablaze.
      reflectedLight.directSpecular = min(reflectedLight.directSpecular * mix(0.4, 1.0, occlusion), vec3(0.32));`);
  };
  return { material, uniforms };
}

/** @returns the glass, and `uniforms` for the rain on it */
export function createGlassMaterial() {
  const uniforms = { uRain: { value: 0 }, uTime: { value: 0 }, uLight: { value: 0 } };
  const glass = new THREE.MeshStandardMaterial({
    color: 0x3d78b0, metalness: 0.92, roughness: 0.08, transparent: true, depthWrite: false,
  });
  glass.onBeforeCompile = (shader) => {
    limitGlints(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = after(after(shader.vertexShader, 'common', 'varying vec3 vPane;'), 'project_vertex', 'vPane = position;');
    shader.fragmentShader = after(shader.fragmentShader, 'common', /* glsl */ `
      varying vec3 vPane;
      uniform float uRain, uTime, uLight;
      /** Beads that sit on the glass, and streams that the wind drives back. */
      float rainOn(vec3 p) {
        vec2 q = vec2(p.x + p.y * 0.35, p.z) * 11.0;
        vec2 cell = floor(q);
        float seed = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.55);
        float life = fract(uTime * (0.35 + seed * 0.5) + seed * 9.0);
        vec2 off = fract(q) - 0.5 - 0.22 * vec2(seed - 0.5, fract(seed * 7.0) - 0.5);
        float bead = (1.0 - smoothstep(0.1, 0.3, length(off))) * (1.0 - life) * step(seed, uRain);
        float lane = floor(p.x * 16.0 + 0.2 * sin(p.z * 9.0));
        float pace = fract(sin(lane * 91.7) * 4375.85);
        float run = fract(p.z * 0.8 - uTime * (0.7 + pace) + pace * 7.0);
        float stream = (1.0 - smoothstep(0.1, 0.45, abs(fract(p.x * 16.0 + 0.2 * sin(p.z * 9.0)) - 0.5))) * smoothstep(0.45, 0.85, run) * (1.0 - smoothstep(0.85, 0.92, run)) * step(0.4, pace);
        return max(bead, stream * uRain);
      }`);
    // Clear to look into, mirror-like at a glancing angle.
    shader.fragmentShader = shader.fragmentShader.replace('outgoingLight = min', /* glsl */ `
      diffuseColor.a = mix(0.3, 0.95, pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 2.2));
      if (uRain > 0.0) {
        float water = rainOn(vPane);
        outgoingLight += vec3(0.4, 0.5, 0.64) * water * (0.8 + 2.0 * uLight);
        diffuseColor.a = max(diffuseColor.a, water * 0.75);
      }
      outgoingLight = min`);
  };
  return { glass, uniforms };
}
