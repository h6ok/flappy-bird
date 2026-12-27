/** Shows the pick-ups with a halo; the models live in `models/items.js`. */
import * as THREE from 'three';
import { createEntityPool } from '../entities.js';
import { ITEMS } from './models/items.js';

/** Soft halo with a turning star, drawn on a card that faces the camera. */
function haloMaterial(tone) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tone: { value: new THREE.Color(tone) }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      varying float vFade;
      void main() {
        vAt = position.xy;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vFade = 1.0 - smoothstep(196.0, 238.0, -mv.z);
        mv.xy += position.xy * (3.8 + max(-mv.z - 40.0, 0.0) * 0.022); // stays findable far away
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 tone;
      uniform float uTime;
      varying vec2 vAt;
      varying float vFade;
      void main() {
        float d = length(vAt);
        float angle = atan(vAt.y, vAt.x);
        float glow = pow(max(1.0 - d, 0.0), 2.4) * 0.3;
        float rays = pow(abs(cos(angle * 3.0 + uTime * 0.7)), 18.0) * pow(max(1.0 - d, 0.0), 1.6) * 0.22;
        float pulse = fract(uTime * 0.6);
        float ring = (1.0 - smoothstep(0.0, 0.045, abs(d - 0.45 - pulse * 0.5))) * (1.0 - pulse) * 0.4;
        gl_FragColor = vec4(tone * (glow + rays + ring) * vFade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createItems(scene, materials) {
  const card = new THREE.PlaneGeometry(2, 2);
  const kinds = {};
  for (const [type, { build, tone, spin, swing }] of Object.entries(ITEMS)) {
    let model = null;
    kinds[type] = { model: () => (model ??= build(materials)), halo: haloMaterial(tone), spin, swing };
  }
  const kindOf = ({ type }) => kinds[type] ?? kinds.ring;
  function create(item) {
    const { model, halo } = kindOf(item);
    const { geometry, material } = model();
    const view = new THREE.Group();
    view.add(new THREE.Mesh(geometry, material), new THREE.Mesh(card, halo));
    return view;
  }
  const pool = createEntityPool(scene, {
    create,
    update(view, item, time) {
      const { spin, swing } = kindOf(item);
      const [model] = view.children;
      // Flat models swing instead of turning edge-on, so the silhouette always reads.
      model.rotation.y = swing ? Math.sin(time * spin) * 0.75 : time * spin;
      model.position.y = Math.sin(time * 2 + item.id) * 0.18;
    },
  });
  return {
    samples: [create({ type: 'ring' })],
    /** Work to spread over the title screen: each builds a sample. */
    steps: Object.keys(kinds).filter((type) => type !== 'ring').map((type) => () => create({ type })),
    update(state, time) {
      for (const { halo } of Object.values(kinds)) halo.uniforms.uTime.value = time;
      pool.sync(state.items, time);
    },
  };
}
