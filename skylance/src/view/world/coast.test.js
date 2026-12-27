import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER, STEP } from '../../config.js';
import { createPilot } from '../../sim/bot.js';
import { createGame, startGame, step } from '../../sim/game.js';
import { STAGES } from '../../sim/stage.js';
import { COAST, layOutCoast } from './coast.js';
import { createScenery } from './scenery.js';

describe('coast', () => {
  it('stretches with the stage and keeps the first gate behind the boss', () => {
    for (const length of [2600, 4900, 8000]) {
      const { biomes, landmarks, gates, biomeAt } = layOutCoast(length);
      expect(biomes.at(-1).until).toBe(Infinity);
      expect(biomeAt(length).name).toBe('storm gate');
      expect(biomeAt(0).name).toBe('open islands');
      // Four seconds of flight later the warning is gone and the gate still ahead.
      expect(gates.from - length).toBeGreaterThan(PLAYER.cruise * 4 + 60);
      expect(gates.from - length).toBeLessThan(400);
      for (const { at } of landmarks) expect(at).toBeLessThan(gates.from - 200);
    }
    expect(COAST.gates.from).toBeGreaterThan(STAGES[0].length);
  });

  it('has no two landmarks in one place', () => {
    for (const a of COAST.landmarks) {
      for (const b of COAST.landmarks) if (a !== b && a.side === b.side) expect(Math.abs(a.at - b.at)).toBeGreaterThan(a.clear + b.clear);
    }
  });

  it.each([['wide', 0], ['narrow', 1]])('never hides a fight from the camera on a %s screen', (screen, narrow) => {
    const scenery = createScenery(new MeshBasicMaterial({ side: DoubleSide }));
    for (const build of scenery.steps) build();
    scenery.setNarrow(narrow);
    const state = createGame({ seed: 5 });
    startGame(state);
    const pilot = createPilot();
    const ray = new Raycaster();
    const eye = new Vector3();
    const to = new Vector3();
    const hidden = [];
    let looks = 0;
    for (let i = 0; state.distance < state.stage.length + 300 && i < 200 / STEP; i += 1) {
      const { player } = state;
      Object.assign(player, { shield: 100, lives: 3 });
      step(state, pilot(state, STEP), STEP);
      state.events.length = 0;
      if (i % 20) continue;
      scenery.update(state.distance, { underway: i * STEP });
      for (const mesh of scenery.object.children) mesh.boundingSphere = null; // copies have moved
      // About where the chase camera is.
      eye.set(player.x * 0.75, player.y * 0.8 + 3.5, player.z + 13);
      for (const { id, type, x, y, z, hp } of state.enemies) {
        const range = player.z - z;
        const locked = player.lockId === id;
        // Craft may slip out from behind the scenery at the sides, but not fight there.
        if (hp <= 0 || range < 15 || range > 150 || (!locked && (Math.abs(x) > 28 || y > 32))) continue;
        looks += 1;
        to.set(x, y, z).sub(eye);
        ray.far = to.length() - 2;
        ray.set(eye, to.normalize());
        if (ray.intersectObjects(scenery.object.children.filter(({ visible }) => visible), false).length) hidden.push(`${type} at ${Math.round(state.distance)}`);
      }
    }
    expect(looks).toBeGreaterThan(300);
    expect(hidden).toEqual([]);
  }, 60000);
});
