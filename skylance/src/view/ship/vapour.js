/** Cones of vapour that stand around the craft when it speeds up in humid air. */
import * as THREE from 'three';

export function createVapour(parent) {
  const uniforms = { uTime: { value: 0 }, uShow: { value: 0 }, uLight: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalMatrix * normal;
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uShow, uLight;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        float side = 1.0 - abs(dot(normalize(vNormalView), normalize(vView)));
        float a = vUv.x * 6.2832;
        float back = 1.0 - vUv.y; // 0 at the narrow end
        float streaks = 0.6 + 0.22 * sin(a * 7.0 + back * 3.0) + 0.18 * sin(a * 17.0 - uTime * 21.0 + back * 9.0);
        // Dense at the front edge, torn off towards the back.
        float show = smoothstep(0.0, 0.08, back) * pow(1.0 - back, 1.3) * streaks * (0.3 + 0.9 * side * side) * uShow;
        gl_FragColor = vec4(vec3(0.8, 0.88, 1.0) * (1.0 + uLight) * show, show * 0.8);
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
  // Narrow end forward, two of them: a broad one at the shoulders, a small one at the prow.
  const cone = new THREE.CylinderGeometry(0.75, 2.5, 1.9, 48, 6, true).rotateX(-Math.PI / 2);
  const meshes = [[0, 0.1, 0.5, 1], [0, 0.05, -1.5, 0.42]].map(([x, y, z, size]) => {
    const mesh = new THREE.Mesh(cone, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(size, size * 0.72, size);
    mesh.renderOrder = 10;
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  });
  let fresh = 0;
  let was = 0;
  return {
    /** @param {number} humid 0..1 @param {number} boost 0..1 @param {number} light 0..1 of a flash */
    update(dt, humid, boost, light, time) {
      // Strongest while it speeds up, then a thin rest.
      fresh = Math.max(0, fresh - dt * 1.1, boost > was + 0.001 ? boost : 0);
      was = boost;
      uniforms.uShow.value = humid * boost * (0.3 + 0.7 * fresh);
      uniforms.uLight.value = light;
      uniforms.uTime.value = time % (Math.PI * 2);
      for (const mesh of meshes) mesh.visible = uniforms.uShow.value > 0.01;
    },
  };
}
