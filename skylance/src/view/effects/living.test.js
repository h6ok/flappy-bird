import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createEffects } from '../effects.js';
import { createLiving, isLiving } from './living.js';
import { PARTICLE_BUDGET } from './particles.js';
import { LOOK } from './styles.js';
import { surfaceOf } from './surface.js';

const SERPENT = { id: 7, type: 'serpent', living: true, radius: 6, x: 0, y: 9, z: -60, spine: Array.from({ length: 60 }, (_, i) => ({ x: i * 0.5, y: 0, z: -i, radius: 2 })) };

/** Counts what is spawned, by look. */
function setup() {
  const spawned = new Map();
  const xs = [];
  const count = (look, x) => {
    spawned.set(look, (spawned.get(look) ?? 0) + 1);
    if (look === LOOK.soul) xs.push(x);
  };
  const sparks = (look, amount) => { for (let i = 0; i < amount; i++) count(look, 0); };
  return { living: createLiving({ spawn: count }, { sparks }), spawned, xs };
}
const run = (living, enemies, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) living.update(1 / 60, { enemies }, 42); };
const total = (spawned) => [...spawned.values()].reduce((a, b) => a + b, 0);

describe('effects of living creatures', () => {
  it('are chosen by the event, and never for machines', () => {
    expect(isLiving({ enemy: 'dart' })).toBe(false);
    expect(isLiving({ enemy: 'warden' })).toBe(false);
    expect(isLiving({ type: 'enemyDown' })).toBe(false);
    expect(isLiving({ enemy: 'dart', living: true })).toBe(true);
  });

  it('burn nothing', () => {
    const { living, spawned } = setup();
    living.hit({ x: 0, y: 3, z: 0 });
    living.down({ x: 0, y: 3, z: 0, radius: 2 }, 42);
    living.part({ x: 0, y: 3, z: 0, radius: 2 }, 42);
    run(living, [SERPENT], 0.1);
    living.down({ ...SERPENT }, 42);
    run(living, [], 4);
    for (const look of [LOOK.fire, LOOK.smoke, LOOK.ember, LOOK.spark, LOOK.damage]) expect(spawned.has(look)).toBe(false);
    expect(spawned.get(LOOK.soul)).toBeGreaterThan(200);
  });

  it('dissolve a long body along its last seen shape, and leave room in the pool', () => {
    const { living, spawned, xs } = setup();
    run(living, [SERPENT], 0.1);
    living.down({ id: 7, radius: 6, x: 0, y: 9, z: -60 }, 42);
    expect(Math.min(...xs)).toBeLessThan(3);
    expect(Math.max(...xs)).toBeGreaterThan(25);
    run(living, [], 4);
    expect(total(spawned)).toBeLessThan(PARTICLE_BUDGET * 0.5);
    const before = total(spawned);
    run(living, [], 2);
    expect(total(spawned)).toBe(before);
  });

  it('let water run off what has just risen, for a while', () => {
    const { living, spawned } = setup();
    run(living, [SERPENT], 0.1);
    living.breach({ id: 7, x: 0, z: -60, radius: 6 }, 42);
    run(living, [SERPENT], 4);
    const poured = spawned.get(LOOK.pour);
    expect(poured).toBeGreaterThan(50);
    run(living, [SERPENT], 2);
    expect(spawned.get(LOOK.pour)).toBe(poured);
  });

  it('give insects wing scales, plants sap and leaves, and sea creatures neither', () => {
    const own = [LOOK.scale, LOOK.petal, LOOK.sap, LOOK.puff];
    const seen = (kind) => {
      const { living, spawned } = setup();
      living.down({ x: 0, y: 9, z: 0, radius: 2, living: kind }, 42);
      return own.map((look) => spawned.has(look));
    };
    expect(seen(true)).toEqual([false, false, false, false]);
    expect(seen('insect')).toEqual([true, false, false, false]);
    expect(seen('plant')).toEqual([false, true, true, true]);
  });

  it('of the storm lose their charge, and jellyfish deflate without a burst of light at the end', () => {
    const beams = { add: vi.fn(), glow: vi.fn() };
    const husks = { leave: vi.fn() };
    const make = () => createLiving({ spawn: () => {} }, { sparks: () => {} }, { beams, husks });
    const storm = make();
    storm.down({ x: 0, y: 9, z: 0, radius: 2, living: 'storm' }, 42);
    run(storm, [], 0.1);
    expect(beams.add.mock.calls.length).toBeGreaterThan(20);
    run(storm, [], 2);
    beams.add.mockClear();
    run(storm, [], 0.5);
    expect(beams.add).not.toHaveBeenCalled();
    expect(husks.leave).not.toHaveBeenCalled();
    make().down({ id: 1, x: 0, y: 9, z: 0, radius: 14, living: 'jelly' }, 42);
    expect(husks.leave).toHaveBeenCalledTimes(1);
  });

  it('throw up soil in the valley, and no water', () => {
    const { living, spawned } = setup();
    living.over(surfaceOf('valley'));
    living.breach({ id: 1, x: 0, z: 0, radius: 6 }, 42);
    living.splat({ x: 0, y: 0.4, z: 0, radius: 1 });
    living.down({ x: 0, y: 1, z: 0, radius: 2, living: 'insect' }, 42);
    for (const look of [LOOK.jet, LOOK.mist, LOOK.wave, LOOK.spray, LOOK.bubble]) expect(spawned.has(look)).toBe(false);
    expect(spawned.get(LOOK.clod)).toBeGreaterThan(20);
  });

  it('leave room in the pool when a giant insect dissolves', () => {
    const { living, spawned } = setup();
    run(living, [{ ...SERPENT, living: 'insect' }], 0.1);
    living.down({ ...SERPENT, living: 'insect' }, 42);
    run(living, [], 4);
    expect(total(spawned)).toBeLessThan(PARTICLE_BUDGET * 0.6);
  });

  it('survive every event of the contract, also without any creature around', () => {
    const effects = createEffects(new THREE.Scene());
    const state = { status: 'playing', speed: 42, player: { x: 0, y: 7, z: 0, laserLevel: 1 }, shots: [], enemies: [], enemyShots: [{ id: 1, kind: 'spat', x: 0, y: 5, z: -20, vx: 0, vy: 0, vz: 30 }] };
    const at = { id: 7, x: 0, y: 1, z: -40, radius: 6, living: true };
    state.enemyShots.push({ ...state.enemyShots[0], id: 2, kind: 'silk' }, { ...state.enemyShots[0], id: 5, kind: 'spark' });
    state.shots.push({ id: 3, kind: 'laser', x: 0, y: 7, z: -20, vx: 0, vy: 0, vz: -200 });
    for (const stage of ['reef', 'valley', 'canopy']) for (const type of ['start', 'enemyHit', 'enemyFire', 'partDown', 'bossBurst', 'splat', 'ink', 'spores', 'silk', 'weather', 'leader', 'strike', 'gust', 'loom', 'breach', 'coil', 'dive', 'enemyDown']) effects.onEvent({ ...at, stage, type });
    for (let t = 0; t < 4; t += 1 / 60) effects.update(state, 1 / 60, t);
  });
});
