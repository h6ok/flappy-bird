/** Stage 1, Azure Coast: a clear morning over a turquoise sea that turns into a storm at dusk. */
import * as THREE from 'three';
import { damp } from '../../../core/math.js';
import { createLife } from '../life.js';
import { createOcean } from '../ocean.js';
import { createReflections } from '../reflections.js';
import { createScenery } from '../scenery.js';
import { createSolidMaterial, hash } from '../shaping.js';
import { createDome, createSky } from '../sky.js';

/** @type {import('../atmosphere.js').Palette} clear morning, stormy dusk */
const PALETTE = {
  colors: {
    horizon: [0xdfae86, 0x8c5a68],
    zenith: [0x1f66c4, 0x171a35],
    sun: [0xffe2b0, 0xff8a5a],
    key: [0xffdcae, 0xd9a0b0],
    rim: [0xffc58a, 0xff7a5c],
    fillSky: [0xa9cdf5, 0x5a5f96],
    fillGround: [0x7d8f8c, 0x423e62],
    deep: [0x044a72, 0x1a3a63],
    shallow: [0x1fa9a8, 0x3a6a86],
    foam: [0xfff4e6, 0xa8a4bc],
    cloudLit: [0xfff3e4, 0xa8707a],
    cloudShade: [0x8facd8, 0x2f3050],
    mountain: [0x567fae, 0x2b2c4c],
  },
  numbers: {
    sunPower: [6.5, 1.6],
    keyPower: [3.1, 1.9],
    rimPower: [2.4, 1.7],
    fillPower: [1.5, 1.35],
    reflections: [0.55, 0.4],
    fogNear: [90, 50],
    fogFar: [600, 430],
    swell: [1, 1.7],
  },
};
/** Seconds after the victory in which the storm gives way, and how much of it remains. */
const DAYBREAK = { from: 2.8, to: 5.2, mood: 0.12 };
/** How many of the scenery's building steps the title screen needs. */
const TITLE_MODELS = 15;

/** Soft double flash, once in a while and never faster than the eye finds comfortable. */
function lightning(time) {
  const beat = Math.floor(time / 2.3);
  if (hash(beat, 5) < 0.45) return 0;
  const t = time - beat * 2.3 - hash(beat, 6);
  if (t < 0) return 0;
  return Math.max(Math.exp(-t * 5), t > 0.42 ? 0.6 * Math.exp(-(t - 0.42) * 4) : 0) * Math.min(1, t * 14);
}

/** @type {import('./index.js').CreateStage} */
export function createStage({ renderer, atmosphere, tile }) {
  const { uniforms } = atmosphere;
  const root = new THREE.Group();
  const material = createSolidMaterial({ life: { uTime: uniforms.uTime, tile: { value: tile } } });
  const reflections = createReflections(renderer, atmosphere, createDome(atmosphere, tile), PALETTE, 2);
  const sky = createSky(atmosphere, tile);
  const ocean = createOcean(atmosphere, tile);
  const scenery = createScenery(material);
  const life = createLife(atmosphere, material);
  ocean.sample.visible = false;
  root.add(...sky.objects, ocean.object, ocean.sample, scenery.object, ...life.objects);

  let mood = 0;
  let wonFor = 0; // seconds since the boss was beaten
  let stormAtWin = 1;
  let underway = 0; // seconds since the mission began

  function weather(state, elapsed) {
    const storm = state.bossId !== null && (state.status === 'playing' || state.status === 'over');
    if (state.status === 'title') mood = 0;
    // The weather turns while the gate comes into view, then the storm breaks.
    const ahead = state.status === 'playing' ? THREE.MathUtils.smoothstep(state.distance, state.stage.length - 330, state.stage.length - 20) * 0.46 : 0;
    if (state.status === 'clear') {
      // The dusk stays while the boss goes down, then the light breaks through.
      wonFor += elapsed;
      mood = THREE.MathUtils.lerp(stormAtWin, DAYBREAK.mood, THREE.MathUtils.smoothstep(wonFor, DAYBREAK.from, DAYBREAK.to));
      return;
    }
    const goal = storm ? 1 : ahead;
    mood = damp(mood, goal, 0.9, elapsed);
    if (Math.abs(mood - goal) < 0.002) mood = goal;
    wonFor = 0;
    stormAtWin = mood;
  }

  return {
    object: root,
    palette: PALETTE,
    environments: reflections.environments,
    essential: [
      () => reflections.capture(0),
      ...scenery.steps.slice(0, TITLE_MODELS),
      () => scenery.update(0, { lookBack: true }),
    ],
    // What the title can do without, in the order the journey needs it.
    later: [...scenery.steps.slice(TITLE_MODELS), () => reflections.capture(1)],
    update(state, { time, elapsed, calm, title }) {
      const { z } = state.player;
      underway = state.status === 'playing' ? underway + elapsed : title ? 0 : underway;
      weather(state, elapsed);
      atmosphere.setMood(mood);
      const strike = calm ? 0 : lightning(time) * THREE.MathUtils.smoothstep(mood, 0.2, 0.6);
      atmosphere.flash(strike * 0.55);
      ocean.update(state);
      if (scenery.update(-z, { time, underway, strike, lookBack: title })) life.followSmoke(scenery.smoke);
      life.update(-z, time, mood < 0.2);
      return mood;
    },
    setNarrow: scenery.setNarrow,
    setDetail: ocean.setDetail,
    dispose() {
      reflections.dispose();
      ocean.dispose();
      material.dispose();
    },
  };
}
