/** Sky, sea, light, coast, obstacles and items of the Azure Coast. */
import * as THREE from 'three';
import { damp } from '../core/math.js';
import { STAGES } from '../sim/stage.js';
import { seeThrough } from './ship/see-through.js';
import { settings } from '../ui/settings.js';
import { createAtmosphere } from './world/atmosphere.js';
import { createItems } from './world/items.js';
import { createLife } from './world/life.js';
import { createObstacles } from './world/obstacles.js';
import { createOcean } from './world/ocean.js';
import { createScenery } from './world/scenery.js';
import { createSolidMaterial, hash } from './world/shaping.js';
import { createDome, createSky } from './world/sky.js';
import { createStreaks } from './world/streaks.js';
import { createTile } from './world/tile.js';

/** Entities spawn 230 m ahead; they fade in over these distances from the camera. */
const APPEAR = [196, 238];
/** Seconds after the victory in which the storm gives way, and how much of it remains. */
const DAYBREAK = { from: 2.8, to: 5.2, mood: 0.12 };
/** How many of the scenery's building steps the title screen needs. */
const TITLE_MODELS = 15;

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
 * Prefiltered reflections of the sky alone, for metal and glass on the craft.
 * @returns {(mood: 0 | 1) => void} captures one mood; costly, so call them apart
 */
function createReflections(renderer, atmosphere, tile) {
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
  studio.add(createDome(atmosphere, tile), surround);
  return (mood) => {
    const { uMood } = atmosphere.uniforms;
    const before = uMood.value;
    const generator = quickGenerator(renderer);
    atmosphere.setMood(mood);
    // The craft are rough enough that the smallest size shows no difference.
    atmosphere.environments[mood] = generator.fromScene(studio, 0, 0.1, 100, { size: 64 }).texture;
    generator.dispose();
    atmosphere.setMood(before);
    atmosphere.refresh();
  };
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
  const { texture: tile, paint } = createTile(renderer);
  const sky = createSky(atmosphere, tile);
  const reflect = createReflections(renderer, atmosphere, tile);
  atmosphere.setMood(0);

  const ocean = createOcean(atmosphere, tile);
  const materials = {
    scenery: createSolidMaterial({ life: { uTime: uniforms.uTime, tile: { value: tile } } }),
    obstacle: seeThrough(createSolidMaterial({ fade: APPEAR, surface: { roughness: 0.62, metalness: 0.15 } })),
    item: createSolidMaterial({ fade: APPEAR, surface: { roughness: 0.28, metalness: 0.55 } }),
  };
  const scenery = createScenery(materials.scenery);
  const life = createLife(atmosphere, materials.scenery);
  const streaks = createStreaks(atmosphere);
  const obstacles = createObstacles(scene, materials, STAGES.flatMap((s) => s.script).filter((e) => e.kind === 'obstacle'));
  const items = createItems(scene, materials);
  scene.add(...sky.objects, ocean.object, scenery.object, ...life.objects, streaks.object);

  // Hidden, but part of the scene: compiled with everything else at start-up.
  // Each is hidden by itself, which lets the warm-up take them one at a time.
  const samples = new THREE.Group();
  function sample(object) {
    object.traverse((part) => { part.visible = !(part.isMesh || part.isPoints || part.isLine || part.isSprite); });
    samples.add(object);
  }
  for (const object of [...obstacles.samples, ...items.samples, ocean.sample]) sample(object);
  scene.add(samples);

  const look = { mood: 0, blur: 0 };
  let lastTime = null;
  let mood = 0;
  let wonFor = 0; // seconds since the boss was beaten
  let stormAtWin = 1;
  let rush = 0;
  let underway = 0; // seconds since the mission began
  // What the title can do without, in the order the journey needs it.
  const chores = [...scenery.steps, ...[...items.steps, ...obstacles.steps].map((build) => () => sample(build())), () => reflect(1)];

  return {
    /** Start-up in pieces, so the page can paint and answer in between. */
    * prepare() {
      paint();
      yield;
      reflect(0);
      // The models of the title's surroundings.
      for (const later = chores.length - TITLE_MODELS; chores.length > later; chores.shift()()) yield;
      scenery.update(0, { lookBack: true });
    },
    /** Do some of the remaining model building. @param {number} budget milliseconds @returns {boolean} whether all is done */
    work(budget) {
      const end = performance.now() + budget;
      while (chores.length && performance.now() < end) chores.shift()();
      return chores.length === 0;
    },
    /** What the finishing pass needs to know. */
    look,
    /** @param {object} state game state @param {number} _dt @param {number} time seconds */
    update(state, _dt, time) {
      // Real elapsed time, so skipping ahead in debug mode settles the mood too.
      const elapsed = lastTime === null ? 0 : Math.max(0, time - lastTime);
      lastTime = time;
      const { z } = state.player;
      const title = state.status === 'title';
      const calm = settings.reducedMotion;
      underway = state.status === 'playing' ? underway + elapsed : title ? 0 : underway;
      const storm = state.bossId !== null && (state.status === 'playing' || state.status === 'over');
      if (title) mood = 0;
      // The weather turns while the gate comes into view, then the storm breaks.
      const ahead = state.status === 'playing' ? THREE.MathUtils.smoothstep(state.distance, state.stage.length - 330, state.stage.length - 20) * 0.46 : 0;
      if (state.status === 'clear') {
        // The dusk stays while the boss goes down, then the light breaks through.
        wonFor += elapsed;
        mood = THREE.MathUtils.lerp(stormAtWin, DAYBREAK.mood, THREE.MathUtils.smoothstep(wonFor, DAYBREAK.from, DAYBREAK.to));
      } else {
        const goal = storm ? 1 : ahead;
        mood = damp(mood, goal, 0.9, elapsed);
        if (Math.abs(mood - goal) < 0.002) mood = goal;
        wonFor = 0;
        stormAtWin = mood;
      }
      rush = damp(rush, state.status === 'playing' && state.player.boosting ? 1 : 0, 5, elapsed);

      uniforms.uTime.value = time;
      uniforms.uTravel.value = -z;
      atmosphere.setMood(mood);
      uniforms.uBehind.value = title ? 410 : 0;
      const strike = calm ? 0 : lightning(time) * THREE.MathUtils.smoothstep(mood, 0.2, 0.6);
      atmosphere.flash(strike * 0.55);
      atmosphere.follow(z);
      ocean.update(state);
      if (scenery.update(-z, { time, underway, strike, lookBack: title })) life.followSmoke(scenery.smoke);
      life.update(-z, time, mood < 0.2);
      streaks.update(state.speed, rush, calm, mood);
      obstacles.update(state);
      items.update(state, time);
      look.mood = mood;
      look.blur = calm ? 0 : rush;
    },
    onEvent(_event) {},
    /** @param {number} aspect width divided by height */
    setAspect(aspect) {
      scenery.setNarrow(THREE.MathUtils.clamp((1.25 - aspect) / 0.75, 0, 1));
    },
    /** @param {{ shadows: boolean, sea: 'full' | 'lite' }} level see LEVELS in quality.js */
    setQuality({ shadows, sea }) {
      atmosphere.setShadows(renderer, shadows);
      ocean.setDetail(sea);
    },
  };
}
