/** Reflections for the craft, taken from the sky of a stage. */
import * as THREE from 'three';

/**
 * Reflection filter with fewer samples: three takes 256 per texel, meant for
 * photographs with tiny bright lamps, which can hold up slow GPUs for seconds.
 * The sky here is smooth. If three renames its internals this does nothing.
 */
function quickGenerator(renderer) {
  const generator = new THREE.PMREMGenerator(renderer);
  let filter = null;
  Object.defineProperty(generator, '_ggxMaterial', {
    get: () => filter,
    set(material) {
      if (material) material.fragmentShader = material.fragmentShader.replace(/#define GGX_SAMPLES \d+u/, '#define GGX_SAMPLES 40u');
      filter = material;
    },
  });
  return generator;
}

/**
 * Prefiltered reflections of a stage's sky alone, for metal and glass on the craft.
 * @param {THREE.Mesh} dome the stage's sky, a mesh of its own
 * @param {import('./atmosphere.js').Palette} palette
 * @param {number} moments how many moods to capture, evenly spread
 */
export function createReflections(renderer, atmosphere, dome, palette, moments) {
  const studio = new THREE.Scene();
  // Below the horizon: the sea, light where it meets the sky. Beside the key
  // light: a soft box, which gives metal a clean highlight.
  const { horizon, deep, key } = atmosphere.uniforms;
  const stand = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    toneMapped: false,
    uniforms: { horizon, deep, key },
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 horizon, deep, key;
      varying vec3 vAt;
      void main() {
        vec3 dir = normalize(vAt);
        float box = smoothstep(0.9, 0.96, dot(dir, normalize(vec3(-0.75, 0.6, 0.3))));
        if (dir.y > 0.0 && box <= 0.0) discard;
        vec3 sea = mix(horizon * 0.7, deep * 1.3, smoothstep(0.0, 0.35, -dir.y));
        gl_FragColor = vec4(dir.y > 0.0 ? key * box * 5.0 : sea, 1.0);
      }`,
  });
  const surround = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 24), stand);
  surround.renderOrder = 20; // the dome ignores depth
  studio.add(dome, surround);
  const targets = [];
  const environments = [];
  return {
    /** @type {THREE.Texture[]} one per moment, once captured */
    environments,
    /** Capture one moment. Costly, so call them apart. @param {number} moment */
    capture(moment) {
      const worn = atmosphere.worn();
      const generator = quickGenerator(renderer);
      if (worn[0] !== palette) atmosphere.wear(palette, environments);
      atmosphere.setMood(moment / (moments - 1));
      // The craft are rough enough that the smallest size shows no difference.
      targets[moment] = generator.fromScene(studio, 0, 0.1, 100, { size: 64 });
      environments[moment] = targets[moment].texture;
      generator.dispose();
      const [before, others, mood] = worn;
      if (before !== palette) atmosphere.wear(before, others);
      atmosphere.setMood(mood);
      atmosphere.refresh();
    },
    dispose() {
      for (const target of targets) target?.dispose();
      for (const mesh of [dome, surround]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
