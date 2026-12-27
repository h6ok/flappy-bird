/** Energy shell around the ship: spins up during a roll and flares on impacts. */
import * as THREE from 'three';

export function createShell(parent) {
  const uniforms = { uSpin: { value: 0 }, uRoll: { value: 0 }, uFlare: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
            uniform float uSpin;
      uniform float uRoll;
      uniform float uFlare;
      varying vec3 vLocal;
      varying vec3 vNormalView;
      varying vec3 vView;
      #include <common>
      void main() {
        float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vNormalView), normalize(vView)))), 2.2);
        float around = atan(vLocal.y, vLocal.x);
        // Three blades of light wound around the axis of flight.
        float blade = fract((around + uSpin) / 6.2832 * 3.0 + vLocal.z * 0.55);
        float streak = pow(blade, 5.0) + 0.35 * pow(fract(blade * 2.0 + 0.3), 9.0);
        float ends = (1.0 - smoothstep(0.55, 1.0, abs(vLocal.z)));
        vec3 light = vec3(0.03, 1.5, 3.6) * uRoll * (streak * ends * (0.12 + rim * 0.6) + rim * 0.07);
        light += vec3(1.6, 3.2, 4.4) * uRoll * pow(blade, 22.0) * ends * 0.45;
        light += vec3(0.2, 2.0, 4.0) * uFlare * (rim * 0.22 + 0.004);
        gl_FragColor = vec4(light, min(0.4, streak * ends * 0.5) * uRoll);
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
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
  mesh.renderOrder = 11;
  mesh.visible = false;
  parent.add(mesh);
  let flare = 0;

  return {
    flare(strength = 1) { flare = Math.max(flare, strength); },
    /** @param {number} roll 0..1 @param {number} direction of the spin */
    update(dt, roll, direction) {
      flare = Math.max(0, flare - dt * 4);
      mesh.visible = roll > 0.01 || flare > 0.01;
      uniforms.uSpin.value -= direction * dt * 26;
      uniforms.uRoll.value = roll;
      uniforms.uFlare.value = flare;
      mesh.scale.set(3, 2.3, 3.9).multiplyScalar(1 + (1 - roll) * 0.12 * (roll > 0 ? 1 : 0) + flare * 0.06);
    },
  };
}
