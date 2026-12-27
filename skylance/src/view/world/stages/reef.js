/** Stage 2, Sunken Reef: a shallow sea that goes from sunset into a night full of living light. */
import * as THREE from 'three';
import { damp } from '../../../core/math.js';
import { seeThrough } from '../../ship/see-through.js';
import { createProcession } from '../procession.js';
import { openPack } from '../pack.js';
import { createReflections } from '../reflections.js';
import { createTile } from '../tile.js';
import { createFloor, createGround } from './reef/floor.js';
import { createPlankton, createShafts, createShoals, createSpawning } from './reef/life.js';
import { BEAST, PULSES, createReefMaterial, createReefUniforms } from './reef/light.js';
import { layOutReef } from './reef/plan.js';
import { createRuins } from './reef/ruins.js';
import { createCoralSkin } from './reef/skin.js';
import { createFarReefs, createReefDome } from './reef/sky.js';
import { createWater } from './reef/water.js';

/**
 * Sunset, violet dusk, night, and the deep: black water under a veiled moon, and
 * low over it a cold pale mist, against which the black serpent is a silhouette.
 * @type {import('../atmosphere.js').Palette}
 */
export const PALETTE = {
  storm: 0,
  key: new THREE.Vector3(-0.6, 0.74, 0.3).normalize(),
  colors: {
    horizon: [0xf2824e, 0xa8508c, 0x24617f, 0x1f4a4c],
    zenith: [0x43327f, 0x1c1c5c, 0x060d2c, 0x02050d],
    sun: [0xffb070, 0xff6a62, 0x9fc6ff, 0x9fc8d0],
    key: [0xffc79a, 0xd6a4d8, 0xa9c8ff, 0xa4c8d8],
    rim: [0xff9a62, 0xff6f98, 0x6fd8ff, 0x8cf0ff],
    fillSky: [0xb79be0, 0x7a74c4, 0x4a6cb8, 0x3f6468],
    fillGround: [0x7a7f86, 0x4b6a86, 0x1f6a78, 0x14444c],
    deep: [0x0d5f74, 0x123f6c, 0x06264a, 0x010812],
    shallow: [0x3cc4b2, 0x2f8fae, 0x0f6f8c, 0x0b3a48],
    foam: [0xfff0e2, 0xd8c8ee, 0xb4e4f4, 0xb8e0e4],
    cloudLit: [0xff9c72, 0xe0709a, 0x3f5f92, 0x3f6a74],
    cloudShade: [0x6a4a92, 0x37327a, 0x0d1638, 0x070d18],
    mountain: [0x6a4d8e, 0x3a3a7c, 0x12284e, 0x050d14],
  },
  numbers: {
    sunPower: [5, 2.4, 1, 0.7],
    keyPower: [3, 2.2, 1.9, 1.0],
    rimPower: [2.8, 2, 1.7, 3.2],
    fillPower: [1.7, 1.6, 1.5, 0.75],
    reflections: [0.55, 0.5, 0.42, 0.5],
    fogNear: [80, 70, 60, 45],
    fogFar: [580, 540, 500, 330],
    swell: [0.5, 0.55, 0.6, 0.9],
  },
};
/** Wider than the usual lanes: the shallows have to show. */
const LANES = [
  { spacing: 58, wide: [36, 60], narrow: [25, 34] },
  { spacing: 88, wide: [96, 134], narrow: [70, 90] },
  { spacing: 128, wide: [185, 255], narrow: [125, 170] },
];
const FAR = ['tablesTallFar', 'archWideFar'];

/** Seconds after the victory in which the dread lifts. */
const FREED = { from: 2.5, to: 6 };
/** Metres over which an obstacle comes out of the haze. */
const APPEAR = [196, 238];

/** Events that send a ring of light over the water, and how bright it is. */
const RINGS = { enemyDown: 0.7, partDown: 0.9, mineBlast: 1, chargeBlast: 0.5, bomb: 1.6, bossPhase: 1.6, breach: 2, dive: 1.6 };

/** Night falls in two steps: dusk over the kelp, darkness over the wrecks. */
const nightAt = (share) => THREE.MathUtils.smoothstep(share, 0.08, 0.44) * 0.5 + THREE.MathUtils.smoothstep(share, 0.46, 0.7) * 0.5;

/** @type {import('./index.js').CreateStage} */
export function createStage({ atmosphere, renderer }, { scenery, length }) {
  // Half a dozen looks per pixel: without the filter for flat angles they cost a fraction, and nothing here needs it.
  const tile = createTile(renderer, 1);
  const uniforms = createReefUniforms(atmosphere, tile.texture);
  const pack = openPack(scenery);
  const plan = layOutReef(length);
  const ground = createGround(plan.depthAt);
  const skin = createCoralSkin(renderer, pack.raw('ridges'));
  const materials = { full: createReefMaterial(uniforms, skin), lite: createReefMaterial(uniforms, skin, { lite: true }) };
  const solid = seeThrough(createReefMaterial(uniforms, skin, { fade: APPEAR }));
  const root = new THREE.Group();

  const reflections = createReflections(renderer, atmosphere, createReefDome(uniforms), PALETTE, 4);
  const procession = createProcession({
    models: { near: pack.build, far: (name) => pack.build(`${name}Far`) }, material: materials.full, plan, lanes: LANES, ground,
  });
  const floor = createFloor(uniforms, ground);
  const water = createWater(uniforms);
  const plankton = createPlankton(uniforms);
  const spawning = createSpawning(uniforms);
  const shafts = createShafts(uniforms);
  const farReefs = FAR.map((name, i) => createFarReefs(uniforms, pack.build(name), 11, 11 + i, { near: 230, far: 560, size: [2, 3.6] }));
  procession.sample.material = materials.lite;
  root.add(procession.object, procession.sample, floor.object, createReefDome(uniforms), ...farReefs, ...water.objects, createShoals(uniforms), plankton.object, spawning.object, shafts.object);

  const mother = plan.landmarks.find(({ model }) => model === 'mother');
  let night = 0;
  let deep = 0; // how near the serpent's home, where the floor falls away
  let wakeful = 0; // how much the reef notices the craft
  let next = 0;
  let wonFor = 0; // seconds since the boss was beaten
  /** A ring of light runs over the water from here. */
  function pulse(x, z, strength) {
    uniforms.uPulse.value[next].set(x, z, 1, strength);
    next = (next + 1) % PULSES;
  }
  /** Where the serpent swims below the surface, the water lights up around it. */
  function watchBeast(beast) {
    uniforms.uBeast.value.forEach((at, i) => {
      if (!beast) {
        at.w = 0;
        return;
      }
      const p = beast.spine[Math.round((i / (BEAST - 1)) * (beast.spine.length - 1))];
      const y = beast.y + p.y;
      const w = THREE.MathUtils.smoothstep(y, -24, -7) * (1 - THREE.MathUtils.smoothstep(y, 0, p.radius + 2));
      at.set(beast.x + p.x, beast.z + p.z, p.radius, w);
    });
  }

  return {
    object: root,
    palette: PALETTE,
    environments: reflections.environments,
    obstacles: createRuins(pack, solid),
    essential: [tile.paint, ...skin.steps, ...[0, 1, 2, 3].map((moment) => () => {
      uniforms.uNight.value = Math.min(1, moment / 2);
      uniforms.uDread.value = moment === 3 ? 1 : 0;
      reflections.capture(moment);
      uniforms.uNight.value = night;
      uniforms.uDread.value = deep;
    })],
    later: procession.steps,
    update(state, { time, elapsed, calm, title }) {
      const { player, status } = state;
      const distance = -player.z;
      const goal = title ? 0.24 : nightAt(distance / length);
      // Skipping about settles at once; in flight the night follows the way.
      night = Math.abs(goal - night) > 0.2 ? goal : damp(night, goal, 1.5, elapsed);
      uniforms.uNight.value = night;
      // Once the serpent goes home, the moon comes out and the reef wakes up again.
      wonFor = status === 'clear' ? wonFor + elapsed : 0;
      const freed = THREE.MathUtils.smoothstep(wonFor, FREED.from, FREED.to);
      deep = title ? 0 : THREE.MathUtils.smoothstep(distance / length, 0.87, 0.985) * (1 - freed);
      uniforms.uDread.value = deep;
      watchBeast(state.enemies.find((enemy) => enemy.spine));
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
      plankton.setSwarm(THREE.MathUtils.smoothstep(night, 0.4, 0.95) * (calm ? 0.45 : 1) * (1 - 0.5 * deep));
      const near = 1 - THREE.MathUtils.smoothstep(Math.abs(mother.at - distance), 330, 480);
      spawning.set(mother.side * mother.x, -mother.at, near * night);
      shafts.set(title ? 0.8 : 1 - 0.75 * deep);
      return night * 0.5;
    },
    onEvent(event) {
      const { type, x, z } = event;
      if (x === undefined || z === undefined) return;
      const strength = RINGS[type];
      if (strength) pulse(x, z, strength);
    },
    setNarrow: procession.setNarrow,
    setDetail(detail) {
      water.setDetail(detail);
      procession.wear(materials[detail], detail === 'lite' ? 40 : undefined);
    },
    dispose() {
      reflections.dispose();
      water.dispose();
      skin.dispose();
      tile.dispose();
      for (const material of [solid, ...Object.values(materials)]) material.dispose();
    },
  };
}
