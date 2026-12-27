/**
 * Solid things melt away in front of the craft. When it scrapes into a rock,
 * the camera behind it would only see stone; there is no way around a rock that
 * the craft is inside of, so a soft window opens in what stands between.
 */
import * as THREE from 'three';

/** Shared by all materials: where the craft is, and 0..1 how far the window opens. */
const view = { value: new THREE.Vector4(0, 0, 0, 0) };

/** @param {THREE.Vector3} craft @param {number} open 0..1 */
export function lookThroughTo(craft, open) {
  view.value.set(craft.x, craft.y, craft.z, open);
}

/** @param {THREE.Material} material fogged, and transparent so that it may fade; it is changed and returned */
export function seeThrough(material) {
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    shader.uniforms.uSeen = view;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uSeen;')
      .replace('#include <fog_fragment>', /* glsl */ `#include <fog_fragment>
        vec3 seen = (viewMatrix * vec4(uSeen.xyz, 1.0)).xyz;
        // How far along the way from the lens to the craft, and how far off that line at the craft.
        float way = vFogView.z / seen.z;
        vec2 aside = (vFogView.xy / max(way, 0.05) - seen.xy) / vec2(3.9, 2.7);
        float opening = uSeen.w * (1.0 - smoothstep(0.55, 1.0, length(aside))) * (1.0 - smoothstep(0.93, 1.02, way));
        gl_FragColor.a *= 1.0 - opening;
        if (gl_FragColor.a < 0.02) discard; // leaves the depth to the flames of the craft`);
  };
  material.customProgramCacheKey = () => `${key}-seen`;
  return material;
}
