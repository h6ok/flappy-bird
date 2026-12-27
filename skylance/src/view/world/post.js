/** Bloom plus one finishing pass: boost blur, tone mapping, grade and vignette. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/**
 * One endless pixel, as a sliver of a triangle can give, would spread through
 * the bloom and turn the whole picture white. The brightest light in the game
 * is about 45: a little more is allowed, and far more is a mistake and dropped.
 */
const BRIGHTEST = 64;
const MISTAKE = 1000;

/** Reads a colour of the scene. NaN fails every comparison, while clamp() and max() may let it through. */
const SOUND = /* glsl */ `
  float sound(float x) { return x > 0.0 && x < ${MISTAKE.toFixed(1)} ? min(x, ${BRIGHTEST.toFixed(1)}) : 0.0; }
  vec4 sound(vec4 c) { return vec4(sound(c.r), sound(c.g), sound(c.b), sound(c.a)); }`;

/** The bright pass of the bloom with sound colours. */
function guardBloom({ materialHighPassFilter: material }) {
  const read = 'clamp( texture2D( tDiffuse, vUv ), 0.0, 65504.0 )';
  if (!material.fragmentShader.includes(read)) throw new Error('The bright pass of three.js reads the scene in another way now');
  material.fragmentShader = material.fragmentShader.replace(read, 'sound( texture2D( tDiffuse, vUv ) )').replace('void main() {', `${SOUND}\n\t\tvoid main() {`);
}

const finish = {
  uniforms: {
    tDiffuse: { value: null },
    uBlur: { value: 0 },
    uMood: { value: 0 },
    uFocus: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBlur, uMood;
    uniform vec2 uFocus;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uBlur > 0.01) {
        // Radial smear that leaves the middle of the screen sharp.
        vec2 away = vUv - uFocus;
        vec2 stride = away * uBlur * 0.013 * smoothstep(0.16, 0.6, length(away));
        away = stride * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        for (int i = 1; i < 7; i++) c += texture2D(tDiffuse, vUv - stride * float(i) + away).rgb;
        c /= 7.0;
      }
      vec2 corner = vUv - 0.5;
      c *= 1.0 - smoothstep(0.12, 0.62, dot(corner, corner) * 1.25) * (0.48 - 0.14 * uMood);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      // Grade: warm lights, cool shadows, a little more colour.
      float light = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 graded = mix(vec3(light), gl_FragColor.rgb, 1.14);
      graded *= mix(vec3(0.93, 0.99, 1.09), vec3(1.03, 1.0, 0.96), smoothstep(0.02, 0.5, light));
      gl_FragColor.rgb = max(graded, 0.0);
      #include <colorspace_fragment>
      // Break up banding in the sky.
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      gl_FragColor.rgb += (grain - 0.5) / 255.0;
    }`,
};

export function createPost(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.5, 0.55, 1);
  bloom.highPassUniforms.smoothWidth.value = 0.6;
  guardBloom(bloom);
  // Glow is soft anyway: half the usual resolution costs a quarter.
  const setBloomSize = bloom.setSize;
  bloom.setSize = (w, h) => setBloomSize.call(bloom, Math.max(64, w / 2), Math.max(64, h / 2));
  const last = new ShaderPass(finish);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(last);

  return {
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
    },
    /**
     * Compile the scene's materials for the target they are drawn into. Colour
     * space and tone mapping are part of a program, so compiling for the canvas
     * would build the wrong ones and leave the hitch for the first frame.
     */
    compile() {
      renderer.setRenderTarget(composer.readBuffer);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(null);
    },
    setBloom(enabled) {
      bloom.enabled = enabled;
    },
    /** @param {{ blur: number, mood: number, focus: THREE.Vector2 }} look */
    render({ blur, mood }) {
      last.uniforms.uBlur.value = blur;
      last.uniforms.uMood.value = mood;
      bloom.strength = 0.5 + mood * 0.2;
      composer.render(0);
    },
  };
}
