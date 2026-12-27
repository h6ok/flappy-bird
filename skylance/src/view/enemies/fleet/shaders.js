/** Surfaces of the enemy machines. One material and one shadow material draw them all. */
import * as THREE from 'three';
import { limitGlints } from '../../ship/materials.js';
import { createPanelTextures } from '../../ship/model/textures.js';
import { DECAL_COLUMNS, DECAL_ROWS, createMarkings } from '../markings.js';

/** Texels per joint in the pose texture: three rows of its matrix, then its look. */
export const TEXELS = 4;
export const WIDTH = 128;

const after = (source, chunk, code) => source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

/** Vertices follow the joint they belong to; pieces shed by damage collapse. */
function posed(vertexShader, uniforms, shader, extra = '') {
  Object.assign(shader.uniforms, uniforms);
  let source = after(vertexShader, 'common', /* glsl */ `
    uniform highp sampler2D uPoses;
    attribute float joint;
    attribute float base;
    attribute float flare;
    vec4 rigTexel(int k) {
      int i = int(base + joint + 0.5) * ${TEXELS} + k;
      return texelFetch(uPoses, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0);
    }
    ${extra}`);
  if (source.includes('#include <beginnormal_vertex>')) {
    source = after(source, 'beginnormal_vertex', 'objectNormal = vec3(dot(rigTexel(0).xyz, objectNormal), dot(rigTexel(1).xyz, objectNormal), dot(rigTexel(2).xyz, objectNormal));');
  }
  return after(source, 'begin_vertex', /* glsl */ `
    vec4 rigLook = rigTexel(3);
    if (flare > 0.0 && rigLook.y > flare) transformed = vec3(0.0);
    transformed = vec3(dot(rigTexel(0), vec4(transformed, 1.0)), dot(rigTexel(1), vec4(transformed, 1.0)), dot(rigTexel(2), vec4(transformed, 1.0)));`);
}

export function createFleetMaterials(poses) {
  const { detail, normal } = createPanelTextures();
  const uniforms = { uPoses: { value: poses }, uDetail: { value: detail }, uDecals: { value: createMarkings() }, uTime: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, normalMap: normal, normalScale: new THREE.Vector2(0.7, 0.7), metalness: 1, roughness: 1,
  });
  material.onBeforeCompile = (shader) => {
    limitGlints(shader);
    const vertex = posed(shader.vertexShader, uniforms, shader, /* glsl */ `
      attribute vec4 surface;
      attribute vec4 decal;
      varying vec4 vSurface;
      varying vec4 vDecal;
      varying vec4 vLook;`);
    shader.vertexShader = after(vertex, 'project_vertex', 'vSurface = surface; vDecal = decal; vLook = rigLook;');

    let fragment = after(shader.fragmentShader, 'common', /* glsl */ `
      uniform sampler2D uDetail;
      uniform sampler2D uDecals;
      uniform float uTime;
      varying vec4 vSurface;
      varying vec4 vDecal;
      varying vec4 vLook; // hit flash, damage, power of the lamps, heat`);
    fragment = after(fragment, 'color_fragment', /* glsl */ `
      vec3 skin = texture2D(uDetail, vNormalMapUv).rgb;
      vec3 broad = texture2D(uDetail, vNormalMapUv * 0.37 + 0.21).rgb;
      float stone = step(1.5, vDecal.w) * step(vDecal.w, 2.5);
      float rust = step(2.5, vDecal.w);
      float show = vDecal.w < 1.5 ? vDecal.w : 0.8 * rust;
      float occlusion = vSurface.z;
      float solid = step(vSurface.x, 1.0); // not a lamp
      diffuseColor.rgb *= mix(1.0, mix(0.72, 1.16, skin.r), show);
      // Courses of stone, staggered, with a tone for every block.
      vec2 course = vNormalMapUv * vec2(2.6, 5.2);
      course.x += 0.5 * mod(floor(course.y), 2.0);
      vec2 inBlock = abs(fract(course) - 0.5);
      float sharp = 1.0 - smoothstep(0.25, 0.7, fwidth(course.y));
      float mortar = step(vDecal.w, 2.15) * max(smoothstep(0.455, 0.49, inBlock.x), smoothstep(0.41, 0.48, inBlock.y)) * sharp;
      float block = fract(sin(dot(floor(course), vec2(12.99, 78.23))) * 437.5);
      diffuseColor.rgb *= mix(1.0, mix(1.0, 0.74 + 0.36 * block, step(vDecal.w, 2.15)) * (0.7 + 0.6 * broad.b) * (1.0 - 0.6 * mortar), stone);
      // Weed runs down the stone, rust eats the metal.
      float streak = texture2D(uDetail, vNormalMapUv * vec2(0.61, 0.07) + 0.4).b;
      float growth = smoothstep(0.52, 0.66, streak) * stone;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.12, 0.085), growth * 0.7);
      float bite = smoothstep(0.5, 0.62, broad.b * 0.6 + skin.b * 0.4) * rust;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.06, 0.02) * (0.6 + skin.b), bite * 0.8);
      vec2 stamp = clamp(vDecal.xy, 0.004, 0.996);
      vec2 cell = vec2(mod(vDecal.z + 0.5, ${DECAL_COLUMNS}.0) - 0.5, floor((vDecal.z + 0.5) / ${DECAL_COLUMNS}.0));
      vec4 ink = texture2D(uDecals, (floor(cell + 0.5) + stamp) / vec2(${DECAL_COLUMNS}.0, ${DECAL_ROWS}.0));
      vec2 within = step(abs(vDecal.xy - 0.5), vec2(0.5));
      ink.a *= step(-0.5, vDecal.z) * within.x * within.y * (0.7 + 0.4 * broad.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, clamp(ink.a, 0.0, 1.0));
      diffuseColor.rgb *= 1.0 - 0.6 * skin.g * show;
      float grime = smoothstep(0.75, 0.2, occlusion) * (0.35 + 0.65 * broad.b);
      diffuseColor.rgb *= 1.0 - 0.5 * grime * solid;
      // Bare metal, or pale stone, along the edges.
      float chip = smoothstep(0.58, 0.68, vSurface.w * 0.66 + (skin.b - 0.5) * 0.9 + (broad.b - 0.5) * 0.5) * solid * step(0.01, vDecal.w);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.38, 0.46), diffuseColor.rgb * 1.5 + 0.03, max(stone, rust)), chip * 0.8);
      // Far out by day only the silhouette counts: pale trim would melt into the
      // bright haze, so small craft go dark there and keep nothing but their reds.
      float distant = 0.0;
      float toSun = 0.0;
      #ifdef USE_FOG
        // In front of the sun its glow lies over everything: go dark sooner there.
        toSun = smoothstep(0.945, 0.985, dot(normalize((vec4(vFogView, 0.0) * viewMatrix).xyz), SUN_DIR));
        distant = smoothstep(mix(26.0, 6.0, toSun), mix(90.0, 42.0, toSun), vFogDepth) * smoothstep(60.0, 85.0, fogNear) * (1.0 - stone) * solid;
      #endif
      float red = smoothstep(0.08, 0.3, diffuseColor.r - 1.5 * diffuseColor.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.03, 0.012, 0.15), vec3(0.4, 0.003, 0.016), red) * (1.0 - 0.6 * toSun), distant * 0.92);
      // Scorched where it was hit hardest; the rims of the burns still glow.
      float wound = vLook.y * 0.62 + 0.14 - (broad.b * 0.88 + skin.b * 0.12);
      float burn = smoothstep(-0.03, 0.05, wound) * step(0.02, vLook.y) * solid;
      diffuseColor.rgb *= mix(1.0, 0.2, burn);`);
    fragment = after(fragment, 'roughnessmap_fragment', /* glsl */ `
      roughnessFactor = clamp(vSurface.x + (skin.b - 0.5) * 0.35 * show + skin.g * 0.25 * show + grime * 0.2, 0.2, 0.97);
      roughnessFactor = mix(roughnessFactor, 0.92, max(burn, bite));`);
    fragment = after(fragment, 'metalnessmap_fragment', /* glsl */ `
      metalnessFactor = mix(vSurface.y * solid, 0.8, chip * (1.0 - stone)) * (1.0 - max(burn, bite) * 0.9);`);
    fragment = fragment.replace('#include <normal_fragment_maps>', /* glsl */ `
      vec3 smoothNormal = normal;
      #include <normal_fragment_maps>
      normal = normalize(mix(normal, smoothNormal, 1.0 - show));`);
    fragment = after(fragment, 'emissivemap_fragment', /* glsl */ `
      float lamp = max(0.0, vSurface.x - 1.0) * 10.0;
      // A lamp that goes by close to the lens must not flood the picture.
      float dim = mix(0.12, 1.0, smoothstep(8.0, 15.0, vViewPosition.z));
      totalEmissiveRadiance += vColor.rgb * lamp * mix(1.0, vLook.z, vSurface.y) * dim;
      float flicker = 0.7 + 0.3 * sin(uTime * 19.0 + broad.b * 60.0);
      totalEmissiveRadiance += vec3(1.5, 0.09, 0.03) * burn * (1.0 - smoothstep(0.004, 0.032, wound)) * step(0.45, skin.b) * flicker * solid;
      totalEmissiveRadiance += vec3(1.6, 0.12, 0.1) * vLook.w * (0.25 + skin.g) * solid;
      // A hard, hot edge light keeps the shape apart from bright haze.
      float glancing = 1.0 - abs(dot(smoothNormal, normalize(vViewPosition)));
      totalEmissiveRadiance += mix(vec3(1.0, 0.12, 0.26), vec3(0.5, 0.42, 0.6), stone) * smoothstep(0.76, 1.0, glancing) * 0.36 * occlusion * solid * (1.0 - distant);
      // The sun is behind them: a little light of their own from the front, more on the pale stone.
      totalEmissiveRadiance += diffuseColor.rgb * (1.0 - glancing) * mix(0.12, 0.42, stone) * (0.4 + 0.6 * occlusion) * solid;
      // No paint is dark behind that glow, but a deeper hue still comes through it.
      totalEmissiveRadiance += mix(vec3(0.004, 0.0, 0.075), vec3(0.16, 0.0, 0.0), red) * distant * toSun;
      totalEmissiveRadiance += vec3(1.5, 1.05, 0.95) * vLook.x;`);
    fragment = after(fragment, 'aomap_fragment', /* glsl */ `
      float ambient = mix(0.2, 1.0, occlusion);
      reflectedLight.indirectDiffuse *= ambient;
      reflectedLight.indirectSpecular *= ambient * ambient;
      reflectedLight.directDiffuse *= mix(0.55, 1.0, occlusion);
      reflectedLight.directSpecular *= mix(0.4, 1.0, occlusion) * (1.0 - 0.9 * distant);
      reflectedLight.indirectSpecular *= 1.0 - 0.8 * distant;`);
    // Haze takes hold of them later than of the scenery, so that they read far out.
    shader.fragmentShader = fragment.replace('#include <fog_fragment>', /* glsl */ `
      vec3 unhazed = gl_FragColor.rgb;
      #include <fog_fragment>
      gl_FragColor.rgb = mix(unhazed, gl_FragColor.rgb, 0.16);`);
  };
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => { shader.vertexShader = posed(shader.vertexShader, uniforms, shader); };
  return { material, depth, uniforms };
}
