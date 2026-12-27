import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGame, startGame } from '../sim/game.js';
import { createEnemy } from '../sim/enemies.js';
import { createEnemyViews } from './enemies.js';

// Painted on a canvas, which only browsers have.
vi.mock('./ship/model/textures.js', async (original) => ({ ...(await original()), createPanelTextures: () => ({}) }));
vi.mock('./enemies/markings.js', async (original) => ({ ...(await original()), createMarkings: () => null }));

describe('views of machines', () => {
  it('are not reused for another machine that got the same id in a new game', () => {
    const state = createGame();
    startGame(state, { seed: 1 });
    const views = createEnemyViews(new THREE.Scene());
    for (const type of ['dart', 'harrow', 'warden', 'dart']) {
      state.enemies = [createEnemy(7, { type, x: 0, y: 8 }, -60)];
      expect(() => views.update(state, 1 / 60, 1), type).not.toThrow();
    }
  });
});
