import { readFileSync } from 'node:fs';
import { Scene } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnEnemy } from '../../sim/enemies.js';
import { createGame, startGame } from '../../sim/game.js';
import { createCreatureViews } from './index.js';

beforeEach(() => vi.stubGlobal('fetch', async (url) => {
  const bytes = readFileSync(url);
  return { ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
}));
afterEach(() => vi.unstubAllGlobals());

function play(stage) {
  const state = createGame();
  startGame(state, { seed: 1, stage });
  return state;
}

describe('the creatures of two stages', () => {
  it('are both kept, so that the next one can be loaded during a fight', async () => {
    const views = createCreatureViews(new Scene());
    await views.prepare('reef');
    const reef = play('reef');
    views.update(reef, 1 / 60, 0);
    await views.prepare('valley');
    views.update(reef, 1 / 60, 0.1);
    expect(views.ready).toBe(true);
    views.update(play('valley'), 1 / 60, 0.2);
    expect(views.ready).toBe(true);
    views.update(reef, 1 / 60, 0.3);
    expect(views.ready).toBe(true);
  });

  it('give an id that a new game uses again to the creature that has it now', async () => {
    const views = createCreatureViews(new Scene());
    await views.prepare('valley');
    const state = play('valley');
    for (const type of ['pod', 'stag', 'moth']) {
      state.enemies.length = 0;
      spawnEnemy(state, { type, x: 0, y: 8, ahead: 60 });
      state.enemies[0].id = 7;
      expect(() => views.update(state, 1 / 60, 1)).not.toThrow();
    }
  });
});
