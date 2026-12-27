import { describe, expect, it } from 'vitest';
import { STEP } from '../config.js';
import { damageEnemy } from '../sim/combat.js';
import { createEnemy } from '../sim/enemies.js';
import { createGame, noInput, startGame, step } from '../sim/game.js';
import { largeEnemy, stageOf, stageTicks } from './bosses.js';

/** Take a machine apart in its real order and note its health at every change of stage. */
function dismantle(type) {
  const state = createGame();
  startGame(state);
  state.stage = { ...state.stage, script: [] };
  const enemy = createEnemy(state.nextId++, { type, x: 0, y: 9 }, state.player.z - 60);
  state.enemies.push(enemy);
  if (type === 'warden') state.bossId = enemy.id;
  const changes = [];
  let phase = enemy.bossPhase;
  for (let t = 0; t < 120 && enemy.hp > 0; t += STEP) {
    state.player.invulnerable = 5;
    step(state, noInput(), STEP);
    const part = enemy.parts.find((p) => p.open && p.hp > 0);
    if (!part) continue;
    damageEnemy(state, enemy, 1, 'charge', part);
    if (enemy.bossPhase !== phase) changes.push(enemy.hp / enemy.maxHp);
    phase = enemy.bossPhase;
  }
  return { enemy, changes };
}

describe('large machines', () => {
  it('puts the ticks where the boss really changes phase', () => {
    const { enemy, changes } = dismantle('warden');
    const ticks = stageTicks(enemy);
    expect(changes).toHaveLength(2);
    expect(ticks).toHaveLength(2);
    ticks.forEach((tick, i) => expect(tick).toBeCloseTo(changes[i], 5));
  });

  it('marks where the mid-boss opens its core', () => {
    const harrow = createEnemy(1, { type: 'harrow', x: 0, y: 9 }, -60);
    const [tick, ...others] = stageTicks(harrow);
    expect(others).toEqual([]);
    expect(tick).toBeCloseTo(harrow.parts.at(-1).maxHp / harrow.maxHp, 5);
    expect(stageOf(harrow, [tick])).toBe(1);
    expect(stageOf({ ...harrow, hp: harrow.maxHp * tick }, [tick])).toBe(2);
  });

  it('counts the organs of a creature that belong together as one stage', () => {
    const parts = [['gillLeft', 40], ['gillRight', 40], ['heart0', 34], ['heart1', 34], ['heart2', 34], ['throat', 98]].map(([name, maxHp]) => ({ name, maxHp }));
    expect(stageTicks({ maxHp: 280, parts })).toEqual([200 / 280, 98 / 280]);
  });

  it('is only interested in machines that are here and made of parts', () => {
    const enemy = (extra) => ({ id: 1, hp: 5, maxHp: 5, ...extra });
    const find = (...enemies) => largeEnemy({ bossId: 9, enemies });
    expect(find(enemy())).toBeUndefined();
    expect(find(enemy({ parts: [], harmless: true }))).toBeUndefined();
    expect(find(enemy({ parts: [], hp: 0 }))).toBeUndefined();
    expect(find(enemy({ parts: [] }))).toBeTruthy();
    expect(find(enemy({ id: 9 }))).toBeTruthy();
    expect(find(enemy({ type: 'eel', parts: [] }))).toBeUndefined(); // they come by twos and threes
    expect(find(enemy({ type: 'eel', parts: [] }), enemy({ id: 9, type: 'nimbus', parts: [] })).type).toBe('nimbus');
    expect(stageTicks(enemy())).toEqual([]);
  });
});
