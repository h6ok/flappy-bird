/**
 * What stays of a jellyfish for a moment: a bell of light that beats once more,
 * loses its air, crumples and sinks while it goes dim.
 */
import * as THREE from 'three';

const COUNT = 4;

export function createHusks(scene) {
  const bell = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, 1.85);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', bell.attributes.position);
  geometry.setIndex(bell.index);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const age = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aPlace', place);
  geometry.setAttribute('aAge', age);
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    vertexShader: /* glsl */ `
      attribute vec4 aPlace; // xyz, radius
      attribute vec2 aAge;   // 0..1, seed
      varying vec3 vToLens;
      varying vec3 vPoint;
      varying vec3 vLocal;
      varying float vAge;
      #include <fog_pars_vertex>
      void main() {
        float t = aAge.x;
        float limp = smoothstep(0.08, 0.75, t);
        float a = atan(position.z, position.x);
        float low = 1.0 - position.y; // 0 at the crown
        vec3 p = position;
        p.xz *= 1.0 + sin(min(t * 16.0, 6.283)) * 0.13 * low - limp * 0.42;
        p.xz *= 1.0 + limp * low * (0.2 * sin(a * 5.0 + aAge.y) + 0.12 * sin(a * 9.0 - aAge.y * 2.0));
        p.y *= 1.0 - limp * 0.45;
        p.y -= limp * low * (0.35 + 0.22 * sin(a * 3.0 + aAge.y * 4.0));
        p.y -= limp * 0.25 * exp(-dot(p.xz, p.xz) * 5.0); // the crown falls in
        p.y -= t * t * 1.3;
        vLocal = vec3(a, low, limp);
        vAge = t;
        vec4 mvPosition = viewMatrix * vec4(aPlace.xyz + p * aPlace.w, 1.0);
        vToLens = -mvPosition.xyz;
        vPoint = mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vToLens;
      varying vec3 vPoint;
      varying vec3 vLocal;
      varying float vAge;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 n = normalize(cross(dFdx(vPoint), dFdy(vPoint)));
        float rim = pow(1.0 - abs(dot(n, normalize(vToLens))), 1.6);
        float ribs = pow(0.5 + 0.5 * cos(vLocal.x * 8.0), 10.0) * smoothstep(0.15, 0.5, vLocal.y);
        float hem = smoothstep(1.05, 1.27, vLocal.y);
        float left = 1.0 - vAge;
        // The light withdraws into the crown and goes out there last.
        float spark = left * left * smoothstep(vLocal.y - 0.3, vLocal.y + 0.3, left * 1.7);
        vec3 light = vec3(0.5, 0.55, 2.5) * (rim * 0.6 + ribs * 0.5 + hem * 0.5) * spark;
        float a = (0.1 + rim * 0.4 + hem * 0.15) * smoothstep(0.0, 0.35, left) * 0.8;
        vec3 skin = vec3(0.2, 0.2, 0.42) * a;
        float haze = 0.0;
        #ifdef USE_FOG
          haze = smoothstep(fogNear, fogFar, vFogDepth);
        #endif
        gl_FragColor = vec4((skin + light) * (1.0 - haze), a * (1.0 - haze));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: true,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  scene.add(mesh);
  const husks = Array.from({ length: COUNT }, () => ({ age: 1, life: 1, x: 0, y: 0, z: 0, radius: 0, drift: 0, seed: 0 }));
  let made = 0;

  return {
    leave(x, y, z, radius, drift) {
      let husk = husks[0];
      for (const h of husks) if (h.age / h.life > husk.age / husk.life) husk = h;
      Object.assign(husk, { age: 0, life: Math.min(5, 1.5 + radius * 0.35), x, y, z, radius, drift, seed: ++made * 2.4 });
    },
    update(dt) {
      let n = 0;
      for (const h of husks) {
        if (h.age >= h.life) continue;
        h.age += dt;
        h.z += h.drift * dt;
        place.setXYZW(n, h.x, h.y, h.z, h.radius);
        age.setXY(n++, Math.min(1, h.age / h.life), h.seed);
      }
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      if (n > 0) place.needsUpdate = age.needsUpdate = true;
    },
    clear() {
      for (const h of husks) h.age = h.life;
    },
  };
}
