/** Stage 2, Sunken Reef: a shallow sea that goes from sunset into a night full of living light. */
import * as THREE from 'three';
import { damp } from '../../../core/math.js';
import { createProcession } from '../procession.js';
import { openPack } from '../pack.js';
import { createReflections } from '../reflections.js';
import { createFloor, createGround } from './reef/floor.js';
import { createPlankton, createShafts, createShoals, createSpawning } from './reef/life.js';
import { PULSES, createReefMaterial, createReefUniforms } from './reef/light.js';
import { layOutReef } from './reef/plan.js';
import { createFarReefs, createReefDome } from './reef/sky.js';
import { createWater } from './reef/water.js';

/**
 * Sunset, violet dusk, night, and the light around the deep: a pale violet mist
 * over indigo water, against which the dark serpent with its red fins stands out.
 * @type {import('../atmosphere.js').Palette}
 */
export const PALETTE = {
  storm: 0,
  key: new THREE.Vector3(-0.6, 0.74, 0.3).normalize(),
  colors: {
    horizon: [0xf2824e, 0xa8508c, 0x24617f, 0x6f6cb8],
    zenith: [0x43327f, 0x1c1c5c, 0x060d2c, 0x0d0f3a],
    sun: [0xffb070, 0xff6a62, 0x9fc6ff, 0xc4c8ff],
    key: [0xffc79a, 0xd6a4d8, 0xa9c8ff, 0xc4d2ff],
    rim: [0xff9a62, 0xff6f98, 0x6fd8ff, 0x9fe4ff],
    fillSky: [0xb79be0, 0x7a74c4, 0x4a6cb8, 0x6d78c8],
    fillGround: [0x7a7f86, 0x4b6a86, 0x1f6a78, 0x3a5a94],
    deep: [0x0d5f74, 0x123f6c, 0x06264a, 0x0a1440],
    shallow: [0x3cc4b2, 0x2f8fae, 0x0f6f8c, 0x24469a],
    foam: [0xfff0e2, 0xd8c8ee, 0xb4e4f4, 0xcfdcff],
    cloudLit: [0xff9c72, 0xe0709a, 0x3f5f92, 0x6a68b4],
    cloudShade: [0x6a4a92, 0x37327a, 0x0d1638, 0x14153f],
    mountain: [0x6a4d8e, 0x3a3a7c, 0x12284e, 0x2a2c6c],
  },
  numbers: {
    sunPower: [5, 2.4, 1, 1],
    keyPower: [3, 2.2, 1.9, 2.4],
    rimPower: [2.8, 2, 1.7, 2.2],
    fillPower: [1.7, 1.6, 1.5, 1.7],
    reflections: [0.55, 0.5, 0.42, 0.46],
    fogNear: [80, 70, 60, 60],
    fogFar: [580, 540, 500, 460],
    swell: [0.5, 0.55, 0.6, 0.8],
  },
};
/** Wider than the usual lanes: the shallows have to show. */
const LANES = [
  { spacing: 58, wide: [36, 60], narrow: [25, 34] },
  { spacing: 88, wide: [96, 134], narrow: [70, 90] },
  { spacing: 128, wide: [185, 255], narrow: [125, 170] },
];
const FAR = ['tablesTallFar', 'archWideFar'];

/** Events that send a ring of light over the water, and how bright it is. */
const RINGS = { enemyDown: 0.7, partDown: 0.9, mineBlast: 1, chargeBlast: 0.5, bomb: 1.6, bossPhase: 1.6, breach: 2, dive: 1.6 };

/** Night falls in two steps: dusk over the kelp, darkness over the wrecks. */
const nightAt = (share) => THREE.MathUtils.smoothstep(share, 0.08, 0.44) * 0.5 + THREE.MathUtils.smoothstep(share, 0.46, 0.7) * 0.5;

/** @type {import('./index.js').CreateStage} */
export function createStage({ atmosphere, renderer, tile }, { scenery, length }) {
  const uniforms = createReefUniforms(atmosphere, tile);
  const pack = openPack(scenery);
  const plan = layOutReef(length);
  const ground = createGround(plan.depthAt);
  const material = createReefMaterial(uniforms);
  const root = new THREE.Group();

  const reflections = createReflections(renderer, atmosphere, createReefDome(uniforms), PALETTE, 4);
  const procession = createProcession({
    models: { near: pack.build, far: (name) => pack.build(`${name}Far`) }, material, plan, lanes: LANES, ground,
  });
  const floor = createFloor(uniforms, ground);
  const water = createWater(uniforms);
  const plankton = createPlankton(uniforms);
  const spawning = createSpawning(uniforms);
  const shafts = createShafts(uniforms);
  const farReefs = FAR.map((name, i) => createFarReefs(uniforms, pack.build(name), 11, 11 + i, { near: 230, far: 560, size: [2, 3.6] }));
  root.add(procession.object, floor.object, createReefDome(uniforms), ...farReefs, ...water.objects, createShoals(uniforms), plankton.object, spawning.object, shafts.object);

  const mother = plan.landmarks.find(({ model }) => model === 'mother');
  let night = 0;
  let deep = 0; // how near the edge where the floor falls away
  let wakeful = 0; // how much the reef notices the craft
  let next = 0;
  /** A ring of light runs over the water from here. */
  function pulse(x, z, strength) {
    uniforms.uPulse.value[next].set(x, z, 1, strength);
    next = (next + 1) % PULSES;
  }

  return {
    object: root,
    palette: PALETTE,
    environments: reflections.environments,
    essential: [0, 1, 2, 3].map((moment) => () => {
      uniforms.uNight.value = Math.min(1, moment / 2);
      reflections.capture(moment);
      uniforms.uNight.value = night;
    }),
    later: procession.steps,
    update(state, { time, elapsed, calm, title }) {
      const { player, status } = state;
      const distance = -player.z;
      const goal = title ? 0.24 : nightAt(distance / length);
      // Skipping about settles at once; in flight the night follows the way.
      night = Math.abs(goal - night) > 0.2 ? goal : damp(night, goal, 1.5, elapsed);
      uniforms.uNight.value = night;
      deep = title ? 0 : THREE.MathUtils.smoothstep(distance / length, 0.925, 0.99);
      atmosphere.setMood((night * 2 + deep) / 3);
      wakeful = damp(wakeful, status === 'over' ? 0 : 1, 3, elapsed);
      uniforms.uShip.value.set(player.x, player.y, player.z, wakeful);
      for (const ring of uniforms.uPulse.value) {
        if (ring.w <= 0) continue;
        ring.z += elapsed * 34;
        ring.w = ring.z > 90 ? 0 : ring.w * Math.exp(-elapsed * 1.5);
      }
      procession.update(distance, title);
      floor.update(distance, title);
      water.update(state);
      plankton.setSwarm(THREE.MathUtils.smoothstep(night, 0.4, 0.95) * (calm ? 0.45 : 1));
      const near = 1 - THREE.MathUtils.smoothstep(Math.abs(mother.at - distance), 330, 480);
      spawning.set(mother.side * mother.x, -mother.at, near * night);
      shafts.set(title ? 0.8 : 1);
      return night * 0.5;
    },
    onEvent(event) {
      const { type, x, z } = event;
      if (x === undefined || z === undefined) return;
      const strength = RINGS[type];
      if (strength) pulse(x, z, strength);
    },
    setNarrow: procession.setNarrow,
    setDetail: water.setDetail,
    dispose() {
      reflections.dispose();
      water.dispose();
      material.dispose();
    },
  };
}
