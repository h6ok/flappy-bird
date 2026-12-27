/** Stage 3, Spore Valley: a gorge full of giant fungi, at a dusk that never quite ends. */
import * as THREE from 'three';
import { damp } from '../../../core/math.js';
import { seeThrough } from '../../ship/see-through.js';
import { openPack } from '../pack.js';
import { createProcession } from '../procession.js';
import { createReflections } from '../reflections.js';
import { createTile } from '../tile.js';
import { createShafts, createSporeRain } from './valley/air.js';
import { createFloor, createGround } from './valley/ground.js';
import { PULSES, createValleyMaterial, createValleyUniforms } from './valley/light.js';
import { layOutValley } from './valley/plan.js';
import { createValleySkin } from './valley/skin.js';
import { createFarGrowth, createLamp, createValleyDome } from './valley/sky.js';
import { createPerches } from './valley/perches.js';
import { createTrunks } from './valley/trunks.js';

/**
 * Seven moments: pale mist; tarnished gold; the grey green of old silk; the dark
 * of the roost; an open evening; the light of gills under the great caps; and
 * the cold silver of the nest.
 * @type {import('../atmosphere.js').Palette}
 */
export const PALETTE = {
  storm: 0,
  key: new THREE.Vector3(-0.6, 0.74, 0.3).normalize(),
  colors: {
    horizon: [0xd9cd98, 0xb09a56, 0x8a9478, 0x2f3d33, 0x9d8a62, 0x3d4d30, 0x8f9a92],
    zenith: [0x6d8468, 0x36442f, 0x1e2a24, 0x050907, 0x2c3630, 0x0b1512, 0x2b2c3c],
    sun: [0xfff2c4, 0xffdc8c, 0xd8e0b8, 0x7d8f80, 0xf8d09a, 0xc8d880, 0xdfe6ea],
    key: [0xfff0c4, 0xffd890, 0xd0dcb4, 0x8ea898, 0xf6dcb4, 0xc6d68c, 0xd2dce4],
    rim: [0xffeeb0, 0xffd070, 0xc4d8a0, 0x7fa08c, 0xf6cc92, 0xb8d468, 0xd8dcf4],
    fillSky: [0xc4cfa4, 0x99a26c, 0x82927a, 0x34443a, 0x8e9070, 0x6f8a62, 0x949aa8],
    fillGround: [0x6e6c48, 0x574a28, 0x3a4030, 0x10150f, 0x4a3e26, 0x39461f, 0x4c4f58],
    deep: [0x2a2a1a, 0x1c1608, 0x10140e, 0x020302, 0x181208, 0x0a0e04, 0x14161a],
    shallow: [0x6a6a44, 0x54451e, 0x343c2c, 0x0a0f0b, 0x4a3a1c, 0x2c3614, 0x44484c],
    foam: [0xf4ecc8, 0xe8d49c, 0xccd4b8, 0x6c7c70, 0xe4cc98, 0xb8c888, 0xd8dce0],
    cloudLit: [0xf0e4b4, 0xd8b466, 0x8f9a80, 0x26302a, 0xc09a70, 0x54622f, 0xa8b0ac],
    cloudShade: [0x93a084, 0x4c5236, 0x35423a, 0x090d0b, 0x3c3c2c, 0x161e10, 0x3e4250],
    mountain: [0x7c8462, 0x4c4a2a, 0x36423a, 0x101714, 0x3a3826, 0x161c0e, 0x484c56],
  },
  numbers: {
    sunPower: [2.2, 2.4, 0.9, 0.12, 2.2, 0.5, 1],
    keyPower: [2.6, 3, 1.9, 0.75, 2.6, 1.4, 2],
    rimPower: [2.6, 3.2, 1.8, 0.9, 3, 1.5, 2.6],
    fillPower: [1.9, 1.5, 1.4, 1, 1.5, 1.6, 1.6],
    reflections: [0.55, 0.5, 0.45, 0.3, 0.5, 0.45, 0.5],
    fogNear: [20, 40, 25, 30, 60, 40, 30],
    fogFar: [330, 430, 300, 300, 520, 400, 340],
    swell: [0, 0, 0, 0, 0, 0, 0],
  },
};
/** Per moment as well: how much light the gills give, mist at the ground and how high it stands, shafts, falling spores. */
const MOMENTS = {
  glow: [0.1, 0.22, 0.42, 0.42, 0.25, 1, 0.55],
  mist: [0.011, 0.006, 0.0095, 0.007, 0.0035, 0.006, 0.0125],
  height: [9, 7, 9, 6, 5, 7, 6],
  shafts: [0.42, 0.5, 0.2, 0, 0.25, 0.1, 0.16],
  rain: [0.12, 0.1, 0.15, 0.05, 0.05, 1, 0.3],
};
/** Which moment it is along the way, in metres. */
const DUSK = [[0, 0], [620, 0], [980, 1], [1560, 1], [1800, 2], [2480, 2], [2700, 3], [3120, 3], [3330, 4], [3900, 4], [4130, 5], [4820, 5], [5060, 6]];
const LAST = MOMENTS.glow.length - 1;

export const LANES = [
  { spacing: 46, wide: [30, 48], narrow: [25, 34] },
  { spacing: 66, wide: [82, 122], narrow: [62, 84] },
  { spacing: 104, wide: [160, 250], narrow: [110, 170] },
];
const FAR = ['parasolCFar', 'parasolBFar', 'parasolAFar'];
/** Metres over which an obstacle comes out of the haze. */
const APPEAR = [196, 238];
/** Seconds after the victory in which the mist opens. */
const FREED = { from: 2.5, to: 7 };

/** Events that send a ring of light over the ground, and how bright it is. */
const RINGS = { enemyDown: 0.6, partDown: 0.8, mineBlast: 1, chargeBlast: 0.5, bomb: 1.5, bossPhase: 1.5, breach: 1, dive: 0.8 };

function momentAt(distance) {
  const i = DUSK.findIndex(([at]) => distance < at);
  if (i < 1) return i ? LAST : 0;
  const [[a, from], [b, to]] = [DUSK[i - 1], DUSK[i]];
  return from + (to - from) * THREE.MathUtils.smoothstep(distance, a, b);
}

/** @type {import('./index.js').CreateStage} */
export function createStage({ atmosphere, renderer }, { scenery }) {
  const tile = createTile(renderer, 1);
  const uniforms = createValleyUniforms(atmosphere, tile.texture);
  const pack = openPack(scenery);
  const plan = layOutValley();
  const ground = createGround(plan.landAt);
  const skin = createValleySkin(renderer);
  const materials = { full: createValleyMaterial(uniforms, skin), lite: createValleyMaterial(uniforms, skin, { lite: true }) };
  const solid = seeThrough(createValleyMaterial(uniforms, skin, { fade: APPEAR }));
  const root = new THREE.Group();

  const reflections = createReflections(renderer, atmosphere, createValleyDome(uniforms), PALETTE, LAST + 1);
  const procession = createProcession({
    models: { near: pack.build, far: (name) => pack.build(`${name}Far`) }, material: materials.full, plan, lanes: LANES, ground, perRow: 8, rooted: true,
  });
  const floor = createFloor(uniforms, ground);
  const shafts = createShafts(uniforms);
  const rain = createSporeRain(uniforms);
  const farGrowth = FAR.map((name, i) => createFarGrowth(uniforms, pack.build(name), 10, 21 + i, { near: 260, far: 620, size: [2.4, 4.6] }));
  const perches = createPerches(pack.build('perch'), materials.full);
  const lamp = createLamp(uniforms, pack.build('lamp'));
  procession.sample.material = materials.lite;
  root.add(procession.object, procession.sample, floor.object, createValleyDome(uniforms), ...farGrowth, lamp.object, perches.object, shafts.object, rain.object);

  let moment = 0;
  let wakeful = 0; // how much the valley notices the craft
  let next = 0;
  let wonFor = 0; // seconds since the boss was beaten
  const of = (name) => {
    const list = MOMENTS[name];
    const i = Math.min(Math.floor(moment), LAST - 1);
    return list[i] + (list[i + 1] - list[i]) * (moment - i);
  };

  return {
    object: root,
    palette: PALETTE,
    environments: reflections.environments,
    obstacles: createTrunks(pack, solid),
    essential: [tile.paint, ...skin.steps, ...Array.from({ length: LAST + 1 }, (_, i) => () => reflections.capture(i))],
    later: procession.steps,
    update(state, { elapsed, calm, title }) {
      const { player, status } = state;
      const distance = -player.z;
      const goal = title ? 0.6 : momentAt(distance);
      // Skipping about settles at once; in flight the light follows the way.
      moment = Math.abs(goal - moment) > 0.4 ? goal : damp(moment, goal, 1.5, elapsed);
      // Once the Queen folds her wings, the mist opens.
      wonFor = status === 'clear' ? wonFor + elapsed : 0;
      const freed = THREE.MathUtils.smoothstep(wonFor, FREED.from, FREED.to);
      uniforms.uGlow.value = of('glow') * (1 + 0.6 * freed);
      uniforms.uMist.value.set(of('mist') * (1 - 0.6 * freed), of('height'));
      uniforms.uNest.value = THREE.MathUtils.smoothstep(moment, LAST - 1, LAST) * (1 - 0.35 * freed);
      atmosphere.setMood(moment / LAST);
      wakeful = damp(wakeful, status === 'over' ? 0 : 1, 3, elapsed);
      uniforms.uShip.value.set(player.x, player.y, player.z, wakeful);
      for (const ring of uniforms.uPulse.value) {
        if (ring.w <= 0) continue;
        ring.z += elapsed * 30;
        ring.w = ring.z > 90 ? 0 : ring.w * Math.exp(-elapsed * 1.5);
      }
      procession.update(distance, title);
      floor.update(distance, title);
      perches.update(distance);
      lamp.update(distance, freed);
      shafts.set(of('shafts'));
      rain.set(of('rain') * (calm ? 0.45 : 1));
      return THREE.MathUtils.smoothstep(moment, 2, 3) * (1 - THREE.MathUtils.smoothstep(moment, 3, 4)) * 0.4;
    },
    onEvent({ type, x, z }) {
      if (x === undefined || z === undefined || !RINGS[type]) return;
      uniforms.uPulse.value[next].set(x, z, 1, RINGS[type]);
      next = (next + 1) % PULSES;
    },
    setNarrow: procession.setNarrow,
    setDetail(detail) {
      procession.wear(materials[detail], detail === 'lite' ? 40 : undefined);
      perches.object.material = materials[detail];
    },
    dispose() {
      reflections.dispose();
      skin.dispose();
      tile.dispose();
      for (const material of [solid, ...Object.values(materials)]) material.dispose();
    },
  };
}
