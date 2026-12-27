/**
 * The expanding energy sphere of a bomb (cool) or a dying boss (hot). Only its
 * rim is bright and it fades near the lens, so flying through it never whites
 * out the screen.
 */
import * as THREE from 'three';
import { prefersReducedMotion } from './timing.js';

export function createBlastShell(scene) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uAge: { value: 0 }, uHot: { value: 0 }, uStrength: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vView;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAge;
      uniform float uHot;
      uniform float uStrength;
      varying vec3 vNormalView;
      varying vec3 vView;
      varying vec3 vLocal;
      #include <common>
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(vView)));
        float rim = pow(max(0.0, 1.0 - facing), 3.0);
        // Energy filaments racing over the surface.
        vec3 p = vLocal * 5.0;
        float w = sin(p.x * 2.1 + sin(p.y * 3.3 + uAge * 9.0) * 1.6) + sin(p.y * 2.7 - sin(p.z * 2.9 - uAge * 7.0) * 1.8);
        float vein = pow(1.0 - min(1.0, abs(w) * 0.9), 5.0);
        vec3 cool = mix(vec3(0.2, 0.75, 1.7), vec3(1.5, 1.6, 1.7), rim * (1.0 - uAge));
        vec3 warm = mix(vec3(1.5, 0.35, 0.08), vec3(1.8, 1.3, 0.7), rim * (1.0 - uAge));
        float fade = (1.0 - uAge) * (1.0 - uAge * uAge) * smoothstep(4.0, 22.0, -vView.z);
        vec3 light = mix(cool, warm, uHot) * (rim * 0.2 + vein * (0.04 + rim * 0.35) + 0.01) * fade * uStrength;
        gl_FragColor = vec4(light, 0.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), material);
  mesh.visible = false;
  mesh.renderOrder = 9;
  scene.add(mesh);
  let age = 0;
  let life = 0;
  let radius = 0;
  let drift = 0;

  return {
    start(x, y, z, size, seconds, hot, speedZ = 0) {
      mesh.position.set(x, y, z);
      radius = size;
      life = seconds;
      drift = speedZ;
      age = 0;
      material.uniforms.uHot.value = hot ? 1 : 0;
      material.uniforms.uStrength.value = prefersReducedMotion() ? 0.45 : 1;
    },
    clear() { life = 0; },
    update(dt) {
      age += dt;
      mesh.visible = age < life;
      if (!mesh.visible) return;
      const t = age / life;
      mesh.position.z += drift * dt;
      mesh.scale.setScalar(radius * (1 - (1 - t) ** 3) + 0.01);
      material.uniforms.uAge.value = t;
    },
  };
}
