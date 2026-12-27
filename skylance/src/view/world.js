/** Sky, sea, light, coast, obstacles and items of the Azure Coast. */
import * as THREE from 'three';
import { damp } from '../core/math.js';
import { STAGES } from '../sim/stage.js';
import { createAtmosphere } from './world/atmosphere.js';
import { createItems } from './world/items.js';
import { createObstacles } from './world/obstacles.js';
import { createOcean } from './world/ocean.js';
import { createScenery } from './world/scenery.js';
import { createSolidMaterial, hash } from './world/shaping.js';
import { createSky } from './world/sky.js';
import { createStreaks } from './world/streaks.js';
import { paintTile } from './world/tile.js';

/** Entities spawn 230 m ahead; they fade in over these distances from the camera. */
const APPEAR = [196, 238];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Prefiltered reflections of the sky alone, for metal and glass on the craft. */
function captureReflections(renderer, atmosphere, dome) {
  const generator = new THREE.PMREMGenerator(renderer);
  const studio = new THREE.Scene();
  studio.add(dome);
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
  studio.add(surround);
  for (const mood of [0, 1]) {
    atmosphere.setMood(mood);
    atmosphere.environments[mood] = generator.fromScene(studio, 0.015, 0.1, 100, { size: 128 }).texture;
  }
  surround.geometry.dispose();
  stand.dispose();
  generator.dispose();
  studio.remove(dome);
}

/** Soft double flash, once in a while and never faster than the eye finds comfortable. */
function lightning(time) {
  const beat = Math.floor(time / 2.3);
  if (hash(beat, 5) < 0.45) return 0;
  const t = time - beat * 2.3 - hash(beat, 6);
  if (t < 0) return 0;
  return Math.max(Math.exp(-t * 5), t > 0.42 ? 0.6 * Math.exp(-(t - 0.42) * 4) : 0) * Math.min(1, t * 14);
}

export function createWorld(scene, renderer) {
  const atmosphere = createAtmosphere(scene);
  const { uniforms } = atmosphere;
  const tile = paintTile(renderer);
  const sky = createSky(atmosphere, tile);
  captureReflections(renderer, atmosphere, sky.dome);
  atmosphere.setMood(0);

  const ocean = createOcean(atmosphere, tile);
  const materials = {
    scenery: createSolidMaterial(),
    obstacle: createSolidMaterial({ fade: APPEAR, surface: { roughness: 0.62, metalness: 0.15 } }),
    item: createSolidMaterial({ fade: APPEAR, surface: { roughness: 0.28, metalness: 0.55 } }),
  };
  const scenery = createScenery(materials);
  const streaks = createStreaks(atmosphere);
  const obstacles = createObstacles(scene, materials, STAGES.flatMap((s) => s.script).filter((e) => e.kind === 'obstacle'));
  const items = createItems(scene, materials);
  scene.add(...sky.objects, ocean.object, ...scenery.objects, streaks.object);

  // Hidden, but part of the scene: compiled with everything else at start-up.
  const samples = new THREE.Group();
  samples.visible = false;
  samples.add(...obstacles.samples, ...items.samples, ocean.sample);
  scene.add(samples);

  const look = { mood: 0, blur: 0 };
  let lastTime = null;
  let mood = 0;
  let rush = 0;

  return {
    /** What the finishing pass needs to know. */
    look,
    /** @param {object} state game state @param {number} _dt @param {number} time seconds */
    update(state, _dt, time) {
      // Real elapsed time, so skipping ahead in debug mode settles the mood too.
      const elapsed = lastTime === null ? 0 : Math.max(0, time - lastTime);
      lastTime = time;
      const { z } = state.player;
      const storm = state.bossId !== null && (state.status === 'playing' || state.status === 'over');
      if (state.status === 'title') mood = 0;
      mood = damp(mood, storm ? 1 : 0, 0.9, elapsed);
      if (Math.abs(mood - (storm ? 1 : 0)) < 0.002) mood = storm ? 1 : 0;
      rush = damp(rush, state.status === 'playing' && state.player.boosting ? 1 : 0, 5, elapsed);

      uniforms.uTime.value = time;
      uniforms.uTravel.value = -z;
      atmosphere.setMood(mood);
      atmosphere.flash(reducedMotion.matches ? 0 : mood * mood * lightning(time) * 0.55);
      atmosphere.follow(z);
      ocean.update(state);
      scenery.update(-z);
      streaks.update(state.speed, rush, reducedMotion.matches, mood);
      obstacles.update(state);
      items.update(state, time);
      look.mood = mood;
      look.blur = reducedMotion.matches ? 0 : rush;
    },
    onEvent(_event) {},
    /** @param {{ shadows: boolean, sea: 'full' | 'lite' }} level see LEVELS in quality.js */
    setQuality({ shadows, sea }) {
      atmosphere.setShadows(renderer, shadows);
      ocean.setDetail(sea);
    },
  };
}
