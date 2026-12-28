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
 * Eight moments: pale mist; tarnished gold; the grey green of old silk; the dark
 * of the roost; an open evening; the light of gills under the great caps; the
 * cold silver of the nest; and the dark that comes and goes with its Queen.
 * @type {import('../atmosphere.js').Palette}
 */
export const PALETTE = {
  storm: 0,
  key: new THREE.Vector3(-0.6, 0.74, 0.3).normalize(),
  colors: {
    horizon: [0xd9cd98, 0xb09a56, 0x8a9478, 0x4b6152, 0x9d8a62, 0x566a40, 0x8f9a92, 0x3a444c],
    zenith: [0x6d8468, 0x36442f, 0x1e2a24, 0x050907, 0x2c3630, 0x0b1512, 0x2b2c3c, 0x06070c],
    sun: [0xfff2c4, 0xffdc8c, 0xd8e0b8, 0x7d8f80, 0xf8d09a, 0xc8d880, 0xdfe6ea, 0x9aa6b4],
    key: [0xfff0c4, 0xffd890, 0xd0dcb4, 0x8ea898, 0xf6dcb4, 0xc6d68c, 0xd2dce4, 0xa8b6c6],
    rim: [0xffeeb0, 0xffd070, 0xc4d8a0, 0x7fa08c, 0xf6cc92, 0xb8d468, 0xd8dcf4, 0xb4c0dc],
    fillSky: [0xc4cfa4, 0x99a26c, 0x82927a, 0x34443a, 0x8e9070, 0x6f8a62, 0x949aa8, 0x3e4854],
    fillGround: [0x6e6c48, 0x574a28, 0x3a4030, 0x10150f, 0x4a3e26, 0x39461f, 0x4c4f58, 0x14161a],
    deep: [0x2a2a1a, 0x1c1608, 0x10140e, 0x020302, 0x181208, 0x0a0e04, 0x14161a, 0x040506],
    shallow: [0x6a6a44, 0x54451e, 0x343c2c, 0x0a0f0b, 0x4a3a1c, 0x2c3614, 0x44484c, 0x14181b],
    foam: [0xf4ecc8, 0xe8d49c, 0xccd4b8, 0x6c7c70, 0xe4cc98, 0xb8c888, 0xd8dce0, 0x8c989c],
    cloudLit: [0xf0e4b4, 0xd8b466, 0x8f9a80, 0x26302a, 0xc09a70, 0x54622f, 0xa8b0ac, 0x2c343c],
    cloudShade: [0x93a084, 0x4c5236, 0x35423a, 0x090d0b, 0x3c3c2c, 0x161e10, 0x3e4250, 0x0b0d12],
    mountain: [0x7c8462, 0x4c4a2a, 0x36423a, 0x101714, 0x3a3826, 0x161c0e, 0x484c56, 0x12161b],
  },
  numbers: {
    sunPower: [2.2, 2.4, 0.9, 0.12, 2.2, 0.5, 1, 0.25],
    keyPower: [2.6, 3, 1.9, 0.75, 2.6, 1.4, 2, 1.1],
    rimPower: [2.6, 3.2, 1.8, 0.9, 3, 1.5, 2.6, 2.2],
    fillPower: [1.9, 1.5, 1.4, 1, 1.5, 1.6, 1.6, 1.2],
    reflections: [0.55, 0.5, 0.45, 0.3, 0.5, 0.45, 0.5, 0.35],
    fogNear: [20, 40, 25, 30, 60, 40, 30, 16],
    fogFar: [330, 430, 300, 300, 520, 400, 370, 260],
    swell: [0, 0, 0, 0, 0, 0, 0, 0],
  },
};
/** Per moment as well: how much light the gills give, mist at the ground and how high it stands, shafts, falling spores. */
const MOMENTS = {
  glow: [0.1, 0.22, 0.42, 0.42, 0.25, 1, 0.55, 0.75],
  mist: [0.011, 0.006, 0.0095, 0.009, 0.0035, 0.006, 0.0105, 0.016],
  height: [9, 7, 9, 6, 5, 7, 6, 8],
  shafts: [0.42, 0.5, 0.2, 0, 0.25, 0.1, 0.16, 0],
  rain: [0.12, 0.1, 0.15, 0.05, 0.05, 1, 0.3, 0.45],
};
/** Which moment it is along the way, in metres. */
const DUSK = [[0, 0], [620, 0], [980, 1], [1560, 1], [1800, 2], [2480, 2], [2700, 3], [3120, 3], [3330, 4], [3900, 4], [4130, 5], [4820, 5], [5060, 6]];
const LAST = MOMENTS.glow.length - 1;
const NEST = LAST - 1;

export const LANES = [
  { spacing: 46, wide: [30, 48], narrow: [25, 34] },
  { spacing: 66, wide: [82, 122], narrow: [62, 84] },
  { spacing: 104, wide: [160, 250], narrow: [110, 170] },
];
const FAR = ['parasolCFar', 'parasolBFar', 'parasolAFar'];
/** Metres over which an obstacle comes out of the haze. */
const APPEAR = [196, 238];
/** Seconds after the victory in which the mist opens. */
const FREED = { from: 1.2, to: 4.6 };
/** How much of the light the Queen takes with her while she is hidden, and all through the second phase. */
const HUSH = { hidden: 1, hunting: 0.62 };

/** Events that send a ring of light over the ground, and how bright it is. */
const RINGS = { enemyDown: 0.6, partDown: 0.8, mineBlast: 1, chargeBlast: 0.5, bomb: 1.5, bossPhase: 1.5, breach: 1, dive: 0.8 };

function momentAt(distance) {
  const i = DUSK.findIndex(([at]) => distance < at);
  if (i < 1) return i ? NEST : 0;
  const [[a, from], [b, to]] = [DUSK[i - 1], DUSK[i]];
  return from + (to - from) * THREE.MathUtils.smoothstep(distance, a, b);
}

const isQueen = (e) => e.type === 'velvet';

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
  let way = 0; // the moment without the Queen's doing
  let hush = 0;
  let wakeful = 0; // how much the valley notices the craft
  let next = 0;
  let turn = 0.4; // of the lamp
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
      way = Math.abs(goal - way) > 0.4 ? goal : damp(way, goal, 1.5, elapsed);
      // Where the Queen hides it grows dark, so that her eyes are all there is; the light comes back with her wings.
      const queen = state.enemies.find(isQueen);
      const dark = !queen || queen.mode === 'dying' ? 0 : Math.max(queen.dark * HUSH.hidden, queen.bossPhase === 2 ? HUSH.hunting : 0);
      hush = damp(hush, dark, dark > hush ? 2.2 : 2.4, elapsed);
      moment = Math.min(LAST, way + hush * THREE.MathUtils.smoothstep(way, NEST - 1, NEST));
      // Once the Queen folds her wings, the mist opens.
      wonFor = status === 'clear' ? wonFor + elapsed : 0;
      const freed = THREE.MathUtils.smoothstep(wonFor, FREED.from, FREED.to);
      uniforms.uGlow.value = of('glow') * (1 + 0.6 * freed);
      uniforms.uMist.value.set(of('mist') * (1 - 0.6 * freed), of('height'));
      uniforms.uNest.value = THREE.MathUtils.smoothstep(way, NEST - 1, NEST) * (1 - 0.35 * freed);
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
      turn += elapsed * 0.45 * freed * (calm ? 0 : 1);
      lamp.update(distance, freed, turn);
      shafts.set(of('shafts'));
      rain.set(of('rain') * (calm ? 0.45 : 1));
      return THREE.MathUtils.smoothstep(moment, 2, 3) * (1 - THREE.MathUtils.smoothstep(moment, 3, 4)) * 0.4;
    },
    onEvent({ type, x, z }) {
      if (x === undefined || z === undefined || !RINGS[type]) return;
      uniforms.uPulse.value[next].set(x, z, 1, RINGS[type]);
      next = (next + 1) % PULSES;
    },
    setNarrow(narrow) {
      procession.setNarrow(narrow);
      lamp.setNarrow(narrow);
    },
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
