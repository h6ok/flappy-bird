import { describe, expect, it } from 'vitest';
import { STEP } from '../../config.js';
import { damageEnemy } from '../combat.js';
import { spawnEnemy } from '../enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from '../game.js';
import { shoal } from './finling.js';

function openSea(entries, options) {
  const state = createGame();
  startGame(state, options);
  state.stage = { ...state.stage, script: [], length: 1e6 };
  for (const entry of entries) spawnEnemy(state, entry);
  drainEvents(state);
  return state;
}

/** Steps on and collects the events. `each` runs after every step. */
function run(state, seconds, input = {}, each = () => {}) {
  const events = [];
  for (let t = 0; t < seconds; t += STEP) {
    step(state, { ...noInput(), ...input }, STEP);
    events.push(...drainEvents(state));
    each(state);
  }
  return events;
}

const span = (state) => {
  const xs = state.enemies.map((e) => e.x);
  return Math.max(...xs) - Math.min(...xs);
};

describe('a shoal of finlings', () => {
  it('stays together, warns, streams through the marked spot and is gone', () => {
    const state = openSea(shoal(0, 9));
    run(state, 5);
    expect(state.enemies).toHaveLength(9);
    expect(span(state)).toBeLessThan(30);
    const events = run(state, 9);
    const warning = events.findIndex((e) => e.type === 'warning' && e.kind === 'dash');
    const hit = events.findIndex((e) => e.type === 'playerHit');
    expect(warning).toBeGreaterThan(-1);
    expect(hit).toBeGreaterThan(warning);
    expect(state.enemies).toHaveLength(0);
  });

  it('misses a ship that leaves the marked spot', () => {
    const state = openSea(shoal(0, 9));
    let warned = false;
    const events = [];
    for (let t = 0; t < 14; t += STEP) {
      step(state, { ...noInput(), x: warned ? 1 : 0 }, STEP);
      const now = drainEvents(state);
      warned ||= now.some((e) => e.type === 'warning');
      events.push(...now);
    }
    expect(warned).toBe(true);
    expect(events.filter((e) => e.type === 'playerHit')).toHaveLength(0);
  });

  it('bursts apart when one is hit, and comes together again', () => {
    const state = openSea(shoal(0, 9));
    run(state, 4.2);
    const calm = span(state);
    damageEnemy(state, state.enemies[0], 5);
    const [down] = drainEvents(state).filter((e) => e.type === 'enemyDown');
    expect(down).toMatchObject({ organic: true, enemy: 'finling' });
    expect(down.size).toBeGreaterThan(down.radius);
    run(state, 0.5);
    expect(span(state)).toBeGreaterThan(calm * 1.2);
  });

  it('flees without an attack when most of it is gone', () => {
    const state = openSea(shoal(0, 5));
    run(state, 4);
    for (const e of state.enemies.slice(0, 3)) damageEnemy(state, e, 5);
    drainEvents(state);
    const events = run(state, 5);
    expect(events.some((e) => e.type === 'warning')).toBe(false);
    expect(state.enemies).toHaveLength(0);
  });
});
