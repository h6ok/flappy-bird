/** Hull paint with panel lines, damage flash, shimmer and materialise effects. */
import * as THREE from 'three';
import { createRng } from '../../core/math.js';

/** Panel seams, rivets and wear, drawn once and multiplied over the paint. */
function createPanelTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  const rng = createRng(21);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, size, size);
  // Slightly different tone per panel, then its seam.
  const panel = (x, y, w, h) => {
    const tone = 255 - Math.floor(rng() * 26);
    c.fillStyle = `rgb(${tone},${tone},${tone})`;
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(38,48,66,0.62)';
    c.lineWidth = 2.5;
    c.strokeRect(x, y, w, h);
    c.fillStyle = 'rgba(38,48,66,0.5)';
    if (w > 26 && h > 26) for (const [i, j] of [[6, 6], [w - 8, 6], [6, h - 8], [w - 8, h - 8]]) c.fillRect(x + i, y + j, 2.5, 2.5);
  };
  for (let y = 0; y < size;) {
    const h = 30 + rng() * 46;
    for (let x = 0; x < size / 2;) {
      const w = 26 + rng() * 60;
      panel(x, y, w, h);
      panel(size - x - w, y, w, h);
      x += w;
    }
    y += h;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Caps mirror-like glints of the sun: one such pixel would bloom over the whole screen. */
export function limitGlints(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(5.0));\n#include <opaque_fragment>');
}

export function createHullMaterial() {
  const uniforms = {
    uShipZ: { value: 0 },
    uTime: { value: 0 },
    uShimmer: { value: 0 },
    uFlash: { value: 0 },
    uReveal: { value: 1 },
    uRim: { value: new THREE.Color(0.45, 0.72, 1) },
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: createPanelTexture(),
    metalness: 0.3,
    roughness: 0.36,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    limitGlints(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uShipZ;\nvarying float vAlong;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAlong = (modelMatrix * vec4(transformed, 1.0)).z - uShipZ;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        uniform float uShimmer;
        uniform float uFlash;
        uniform float uReveal;
        uniform vec3 uRim;
        varying float vAlong;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // Respawning: the hull knits together from the nose backwards.
        float seam = mix(-5.0, 5.0, uReveal) - vAlong;
        if (seam < 0.0) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float glancing = pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 2.5);
        totalEmissiveRadiance += uRim * glancing * 0.16;
        float sweep = pow(0.5 + 0.5 * sin(vAlong * 1.7 - uTime * 9.0), 8.0);
        totalEmissiveRadiance += vec3(0.03, 0.9, 1.8) * uShimmer * (glancing * 0.8 + sweep * 0.9 + 0.04);
        totalEmissiveRadiance += vec3(1.5, 0.12, 0.04) * uFlash;
        if (uReveal < 1.0) totalEmissiveRadiance += vec3(0.2, 1.8, 4.5) * (1.0 - smoothstep(0.0, 1.1, seam));`);
  };
  return { material, uniforms };
}
