/**
 * Living skin. One material and one shadow material draw every creature: wet
 * hide with light in its depth, translucent fins on rays, coral crust and eyes.
 * What is what comes from `surface` (see `tools/creatures/sculpt.js`).
 */
import * as THREE from 'three';
import { limitGlints } from '../ship/materials.js';

/** Texels per bone in the pose texture: three rows of its matrix, then its look. */
export const TEXELS = 4;
export const WIDTH = 128;

const after = (source, chunk, code) => source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

const NOISE = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

/** Blends the four bones of a vertex into `rig0..2`. */
function posed(vertexShader, uniforms, shader, extra = '') {
  Object.assign(shader.uniforms, uniforms);
  let source = after(vertexShader, 'common', /* glsl */ `
    uniform highp sampler2D uPoses;
    attribute vec4 joints;
    attribute vec4 weights;
    attribute vec4 being; // first bone, how far dissolved into light (below 0: hidden in mist), seed, skin scale
    vec4 rig0, rig1, rig2;
    vec4 boneTexel(float joint, int k) {
      int i = int(being.x + joint + 0.5) * ${TEXELS} + k;
      return texelFetch(uPoses, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0);
    }
    void addBone(float joint, float weight) {
      if (weight <= 0.0) return;
      rig0 += boneTexel(joint, 0) * weight;
      rig1 += boneTexel(joint, 1) * weight;
      rig2 += boneTexel(joint, 2) * weight;
    }
    void blendBones() {
      rig0 = rig1 = rig2 = vec4(0.0);
      addBone(joints.x, weights.x);
      addBone(joints.y, weights.y);
      addBone(joints.z, weights.z);
      addBone(joints.w, weights.w);
    }
    ${extra}`);
  source = source.replace('void main() {', 'void main() {\nblendBones();');
  if (source.includes('#include <beginnormal_vertex>')) {
    source = after(source, 'beginnormal_vertex', 'objectNormal = vec3(dot(rig0.xyz, objectNormal), dot(rig1.xyz, objectNormal), dot(rig2.xyz, objectNormal));');
  }
  return after(source, 'begin_vertex', /* glsl */ `
    vec4 rest = vec4(position, 1.0);
    transformed = vec3(dot(rig0, rest), dot(rig1, rest), dot(rig2, rest));`);
}

export function createSkinMaterials(poses) {
  const uniforms = { uPoses: { value: poses }, uTime: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.4, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    limitGlints(shader);
    const vertex = posed(shader.vertexShader, uniforms, shader, /* glsl */ `
      attribute vec4 tint;
      attribute vec4 surface;
      varying vec4 vTint;
      varying vec4 vSurface;
      flat varying float vKind;
      varying vec3 vRest;
      varying vec2 vPatch;
      varying vec4 vLook;
      varying vec3 vBeing;`);
    shader.vertexShader = after(vertex, 'project_vertex', /* glsl */ `
      vTint = vec4(tint.rgb * tint.rgb, tint.a);
      vSurface = vec4(surface.xy / 255.0, 0.0, surface.w);
      vKind = surface.z / 32.0;
      vRest = position * being.w;
      vPatch = uv;
      vLook = boneTexel(joints.x, 3);
      vBeing = being.yzw;`);

    let fragment = after(shader.fragmentShader, 'common', /* glsl */ `
      uniform float uTime;
      varying vec4 vTint;
      varying vec4 vSurface; // openness, thinness, -, rays of a fin
      flat varying float vKind;
      varying vec3 vRest;
      varying vec2 vPatch;
      varying vec4 vLook; // hit flash, hurt (eyes: pupil width), glow, light on the outline
      varying vec3 vBeing;
      ${NOISE}
      /** Bend a normal by the slope of a height, both in view space. */
      vec3 bumped(vec3 n, float height, vec3 at) {
        vec3 dx = dFdx(at), dy = dFdy(at);
        float hx = dFdx(height), hy = dFdy(height);
        vec3 r1 = cross(dy, n), r2 = cross(n, dx);
        float det = dot(dx, r1);
        vec3 grad = sign(det) * (hx * r1 + hy * r2);
        return normalize(abs(det) * n - grad + 1e-9);
      }`);
    fragment = after(fragment, 'color_fragment', /* glsl */ `
      float kind = floor(vKind + 0.5);
      float isFin = float(kind == 1.0), isEye = float(kind == 2.0), isWet = float(kind == 3.0), isCoral = float(kind == 4.0), isOrgan = float(kind == 5.0), isScales = float(kind == 6.0);
      float isSkin = float(kind == 0.0);
      float open = vSurface.x, thin = vSurface.y;
      // Detail fades before it gets finer than a pixel.
      float grainSize = max(length(dFdx(vRest)), length(dFdy(vRest)));
      float near = 1.0 - smoothstep(0.012, 0.05, grainSize);
      float nearer = 1.0 - smoothstep(0.004, 0.02, grainSize);
      float mottle = noise3(vRest.yzx * mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * 3.1 + 4.0) * 0.6 + noise3(vRest * 8.3) * 0.4;
      // Turned against the axes, or the lattice of the noise would show.
      vec3 skew = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * vRest;
      float pores = near > 0.0 ? noise3(skew * 21.0) * 0.6 + noise3(skew.zxy * 37.0) * 0.4 : 0.5;
      float grain = nearer > 0.0 ? noise3(skew * 71.0) : 0.5;
      vec3 hide = vTint.rgb;
      float light = vTint.a;
      float height = 0.0; // of the bump, in metres
      float wet = 0.8;
      float organVein = 0.0;

      if (isSkin + isWet > 0.5) {
        hide *= 0.72 + 0.56 * mottle;
        hide *= mix(1.0, 0.76 + 0.48 * smoothstep(0.25, 0.7, pores), near);
        height = (pores * 0.007 * near + grain * 0.0022 * nearer) * isSkin / vBeing.z;
        wet = mix(0.62, 0.95, mottle);
      } else if (isCoral > 0.5) {
        float crust = noise3(vRest * 13.0) * 0.6 + pores * 0.4;
        hide *= 0.5 + crust;
        height = (crust * 0.05 + grain * 0.004 * nearer) * near / vBeing.z;
        wet = 0.25;
      }

      // Scales in staggered rows, each with a rim; broad plates across the belly.
      if (isScales > 0.5) {
        float under = smoothstep(0.7, 0.8, 1.0 - abs(vPatch.y - 0.5) * 2.0);
        vec2 cell = vPatch * vec2(190.0, 34.0);
        cell.y += 0.5 * mod(floor(cell.x), 2.0);
        float tone = hash3(vec3(floor(cell), 3.0));
        vec2 off = fract(cell) - 0.5;
        float scale = 1.0 - length(vec2(off.x + 0.18 - off.y * off.y * 0.9, off.y * 0.94)) * 1.55;
        float plate = 1.0 - abs(fract(vPatch.x * 130.0) - 0.4) * 1.5;
        // From the patch itself: the staggered rows would jump at their seams.
        float sharp = (1.0 - smoothstep(0.15, 0.6, fwidth(vPatch.x) * 190.0 + fwidth(vPatch.y) * 34.0)) * smoothstep(0.02, 0.055, vPatch.x);
        float shape = clamp(mix(scale, plate, under), 0.0, 1.0);
        hide *= mix(1.0, (0.35 + smoothstep(0.0, 0.5, shape)) * mix(0.72 + 0.56 * tone, 1.0, under), sharp);
        hide *= 0.75 + 0.5 * mottle;
        height = (smoothstep(0.0, 0.55, shape) * 0.045 * sharp + pores * 0.006 * near) / vBeing.z;
        wet = mix(0.7, 0.98, tone) - 0.3 * (1.0 - sharp);
      }

      // Organs: a thin skin over light that drifts, with veins drawn across it.
      if (isOrgan > 0.5) {
        vec3 at = vRest * 2.2;
        float drift = noise3(at + vec3(0.0, -uTime * 0.7, uTime * 0.3));
        float vein = max(smoothstep(0.74, 0.97, 1.0 - abs(noise3(at * 0.9 + 9.0) * 2.0 - 1.0)), 0.7 * smoothstep(0.8, 0.98, 1.0 - abs(noise3(at * 2.3 + 3.0) * 2.0 - 1.0)));
        float spent = vLook.y; // a wounded organ goes out, it does not bleed
        light *= (0.55 + 0.75 * drift) * (1.0 - 0.75 * vein) * (1.0 - spent);
        hide = mix(hide * (0.5 + 0.5 * drift), vec3(0.16, 0.12, 0.18) * (0.6 + 0.6 * mottle), max(vein * 0.6, spent));
        height = (vein * 0.03 + mottle * 0.03) * near / vBeing.z;
        organVein = vein;
        wet = 0.85;
      }

      // Fins: ribs of gristle with skin stretched between them.
      float rib = 0.0;
      if (isFin > 0.5) {
        float rays = vPatch.y * vSurface.w;
        float across = abs(fract(rays) - 0.5) * 2.0; // 1 on a rib
        float blur = fwidth(rays) * 2.0;
        float wide = mix(0.86, 0.95, vPatch.x);
        rib = smoothstep(wide - blur, wide + blur * 0.5 + 0.03, across) * (1.0 - smoothstep(0.7, 1.0, vPatch.x) * 0.6);
        // Fine side branches run from the ribs to the rim.
        float twig = abs(fract(vPatch.x * 17.0 + (1.0 - across) * 1.7 + mottle * 1.4) - 0.5) * 2.0;
        float fine = 1.0 - smoothstep(0.2, 0.6, fwidth(vPatch.x * 17.0) + fwidth(across));
        float branch = smoothstep(0.86, 0.98, twig) * fine * smoothstep(0.1, 0.3, vPatch.x);
        hide *= (0.75 + 0.5 * mottle) * (1.0 - 0.35 * branch);
        hide = mix(hide, hide * 0.5 + vec3(0.03, 0.006, 0.02), rib);
        height = rib * 0.02 * near;
        thin *= (1.0 - 0.75 * rib) * (1.0 - 0.3 * branch);
        wet = 0.3;
      }

      // Eyes: iris fibres round a slit that widens and narrows.
      float pupil = 0.0, iris = 0.0, ring = 0.0, fibre = 0.0;
      if (isEye > 0.5) {
        float around = vPatch.y * 6.2831853;
        float off = vPatch.x * 3.14159265;
        vec2 at = off * vec2(cos(around), sin(around));
        float edge = fwidth(off) + 0.015;
        iris = 1.0 - smoothstep(0.86 - edge, 0.86 + edge, off);
        float open0 = clamp(vLook.y, 0.0, 1.0);
        pupil = 1.0 - smoothstep(1.0 - edge * 3.0, 1.0 + edge * 3.0, length(at / vec2(mix(0.1, 0.44, open0), mix(0.62, 0.52, open0))));
        fibre = noise3(vec3(cos(around) * 9.0, sin(around) * 9.0, off * 2.2)) * 0.6 + noise3(vec3(cos(around) * 23.0, sin(around) * 23.0, off * 3.0)) * 0.4;
        ring = smoothstep(0.5, 0.84, off) * iris;
        vec3 inner = mix(mix(vec3(1.0, 0.86, 0.35), hide * 1.2 + 0.2, vLook.w), hide, smoothstep(0.12, 0.6, off));
        vec3 white = mix(vec3(0.05, 0.03, 0.07), vec3(0.2, 0.08, 0.12), mottle);
        hide = mix(white, inner * (0.35 + 1.1 * fibre) * (1.0 - 0.85 * ring), iris);
        hide *= 1.0 - pupil;
        // In the mist only a slit of fire is left of an eye: no ball, no rim.
        float lens = length(at / vec2(0.36, 0.82));
        if (lens > mix(9.0, 1.0, smoothstep(0.2, 0.8, -vBeing.x))) discard;
        // Old eyes (those with an outline of their own) burn along the slit and are dark at the rim.
        float slit = exp(-abs(at.x) * 5.5) * smoothstep(0.85, 0.35, abs(at.y));
        light *= iris * (1.0 - pupil) * (0.4 + fibre) * (1.0 - ring) * mix(1.0, 0.22 + 1.1 * slit, vLook.w);
        hide *= mix(1.0, 0.25 + 0.75 * slit, vLook.w);
        wet = 1.0;
        thin = 0.0;
        open = max(open, 0.75);
      }

      // Pain drains the colour out of the hide in blotches; what is under it shines.
      float hurt = vLook.y * (1.0 - isEye) * (1.0 - isOrgan);
      float scar = smoothstep(1.02 - hurt * 0.62, 1.12 - hurt * 0.62, mottle * 0.7 + pores * 0.12 + 0.3) * step(0.01, hurt) * (1.0 - isEye);
      hide = mix(hide, vec3(0.55, 0.78, 0.8) * (0.4 + 0.6 * mottle), scar * 0.55);

      // Dissolving: the body frays into motes of light.
      float gone = max(vBeing.x, 0.0);
      float fray = noise3(vRest * 5.0 + vec3(0.0, uTime * 0.6, 0.0)) * 0.7 + noise3(vRest * 15.0) * 0.3;
      float edgeOfLight = 0.0;
      float far = 1.0;
      // Hidden in mist: grain by grain she is not there, until only the eyes are left.
      float mist = max(-vBeing.x, 0.0) * (1.0 - isEye);
      if (mist > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < mist * 1.03) discard;
      if (gone > 0.0) {
        // Close to the lens it goes sooner and without the glare, or it would fill the picture.
        far = smoothstep(8.0, 34.0, vViewPosition.z);
        float left = fray - gone * 1.15 + 0.1 - (1.0 - far) * 0.55;
        if (left < 0.0) discard;
        edgeOfLight = 1.0 - smoothstep(0.0, 0.16, left);
        edgeOfLight *= 0.12 + 0.88 * far;
      }
      diffuseColor.rgb = hide;`);
    fragment = after(fragment, 'roughnessmap_fragment', 'roughnessFactor = clamp(mix(0.78, 0.2, wet) + (pores - 0.5) * 0.16 * near * isSkin, 0.06, 1.0);\nif (isEye > 0.5) roughnessFactor = 0.07;');
    fragment = fragment.replace('#include <normal_fragment_maps>', /* glsl */ `
      vec3 smoothNormal = normal;
      if (height != 0.0) normal = bumped(normal, height, -vViewPosition);`);
    fragment = after(fragment, 'lights_physical_fragment', /* glsl */ `
      // A film of water over the hide.
      material.specularColor = vec3(mix(0.04, 0.075, wet) * (1.0 - 0.45 * isOrgan)); // little sky on organs: they keep their colour from afar`);
    fragment = after(fragment, 'lights_fragment_end', /* glsl */ `
      // Light that enters on one side and leaves on the other, red-shifted on its way.
      #if NUM_DIR_LIGHTS > 0
        vec3 toEye = normalize(vViewPosition);
        vec3 flesh = mix(hide, vec3(1.0, 0.18, 0.12) * dot(hide, vec3(0.5)) + hide * 0.6, 0.4 * (1.0 - isFin));
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 lightDir = directionalLights[i].direction;
          vec3 power = directionalLights[i].color * 0.3183 * (1.0 - 0.75 * isOrgan);
          float wrap = clamp(dot(normal, lightDir) * 0.6 + 0.4, 0.0, 1.0) - clamp(dot(normal, lightDir), 0.0, 1.0);
          reflectedLight.directDiffuse += flesh * power * max(wrap, 0.0) * 0.6 * (1.0 - isEye) * open;
          float through = pow(clamp(dot(toEye, -normalize(lightDir + smoothNormal * 0.35)), 0.0, 1.0), 2.5);
          float behind = clamp(-dot(smoothNormal, lightDir), 0.0, 1.0);
          reflectedLight.directDiffuse += flesh * power * thin * mix(through * 1.1, through * 1.6 + behind * 1.5, isFin);
        }
      #endif`);
    fragment = after(fragment, 'emissivemap_fragment', /* glsl */ `
      float glancing = 1.0 - abs(dot(smoothNormal, normalize(vViewPosition)));
      // Cool light of the sky caught in the wet rim.
      totalEmissiveRadiance += (vec3(0.05, 0.13, 0.17) + hide * 0.35) * pow(glancing, 3.0) * open * (1.0 - isEye) * (1.0 - isOrgan) * (1.0 - 0.9 * isFin);
      totalEmissiveRadiance += vec3(0.13, 0.27, 0.36) * vLook.w * pow(glancing, 3.5) * open * (0.6 + 0.8 * mottle) * (1.0 - isEye) * (1.0 - isOrgan) * (1.0 - 0.95 * isFin);
      totalEmissiveRadiance += hide * (1.0 - glancing) * 0.1 * open;
      // Organs of light: they pulse, and flare up with the temper.
      float pulse = 0.82 + 0.18 * sin(uTime * 2.6 + vRest.z * 1.4 + vBeing.y * 40.0);
      totalEmissiveRadiance += vTint.rgb * light * light * vLook.z * mix(pulse * 2.6, 1.5, isEye) * (1.0 - isOrgan);
      // Where to aim: magenta right to the rim with a hot core that beats while it is bare, embers while it is covered.
      float bare = smoothstep(0.5, 1.0, vLook.z);
      float beat = pow(0.5 + 0.5 * sin(uTime * 7.0), 2.0) * bare;
      // Deep like a glass of wine: nearly black at the edge, lit in the middle, veins in front of the light.
      float deep = pow(1.0 - glancing, 1.6);
      float core = pow(1.0 - glancing, 5.0) * light;
      vec3 blood = mix(vec3(0.1, 0.0, 0.045), vec3(1.0, 0.012, 0.36), deep) * (0.16 + light * 0.36) * (0.8 + 0.7 * beat);
      blood += vec3(1.0, 0.2, 0.52) * core * (0.1 + bare * (0.25 + 0.9 * beat));
      totalEmissiveRadiance += isOrgan * (1.0 - vLook.y) * vLook.z * blood * (1.0 - 0.8 * organVein);
      totalEmissiveRadiance += mix(vec3(0.2, 0.9, 1.1), vec3(1.0, 0.95, 0.8), mottle) * scar * hurt * 0.35;
      totalEmissiveRadiance += vec3(0.75, 0.5, 0.48) * vLook.x * (0.4 + 0.6 * glancing);
      totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.4, 1.5, 1.7), min(1.0, gone * 1.2) * (0.35 + 0.65 * glancing) * far);
      totalEmissiveRadiance += vec3(1.8, 2.6, 2.4) * edgeOfLight;`);
    fragment = after(fragment, 'aomap_fragment', /* glsl */ `
      float ambient = mix(0.22, 1.0, open);
      reflectedLight.indirectDiffuse *= ambient;
      reflectedLight.indirectSpecular *= ambient * ambient;
      reflectedLight.directDiffuse *= mix(0.5, 1.0, open);
      reflectedLight.directSpecular *= mix(0.3, 1.0, open);`);
    shader.fragmentShader = fragment.replace('#include <fog_fragment>', /* glsl */ `
      vec3 unhazed = gl_FragColor.rgb;
      #include <fog_fragment>
      gl_FragColor.rgb = mix(unhazed, gl_FragColor.rgb, 0.35);
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist * 0.7);
      #endif`);
  };
  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  depth.onBeforeCompile = (shader) => { shader.vertexShader = posed(shader.vertexShader, uniforms, shader); };
  return { material, depth, uniforms };
}
