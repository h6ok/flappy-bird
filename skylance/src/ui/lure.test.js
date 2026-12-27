import { describe, expect, it } from 'vitest';
import { STEP } from '../config.js';
import { spawnEnemy } from '../sim/enemies.js';
import { createGame, noInput, startGame, step } from '../sim/game.js';
import { flock, roost } from '../sim/valley/groups.js';
import { lurable, lureSign } from './lure.js';

function valley(entries, difficulty = 'normal') {
  const state = createGame();
  startGame(state, { stage: 'valley', difficulty });
  state.stage = { ...state.stage, script: [], length: 1e6 };
  for (const entry of entries) spawnEnemy(state, entry, entry.path === 'roost' ? -entry.at : undefined);
  return state;
}
/** Flies on and notes each change of the sign. */
function watch(state, seconds, fire) {
  const seen = [];
  for (let t = 0; t < seconds; t += STEP) {
    state.player.invulnerable = 1;
    step(state, { ...noInput(), fire }, STEP);
    const { kind, hot } = lureSign(state);
    const now = `${kind}${hot ? ' hot' : ''}`;
    if (seen.at(-1)?.now !== now) seen.push({ now, angry: Object.values(state.groups).some((group) => group.flock?.angry) });
  }
  return seen;
}

describe('the sign for the light', () => {
  it.each(['easy', 'normal', 'hard'])('says that moths come, and warns before they lose their patience (%s)', (difficulty) => {
    const state = valley(flock(0, 6), difficulty);
    expect(watch(state, 4, false).map(({ now }) => now)).toEqual(['null']);
    expect(lurable(state)).toBe(true);
    expect(watch(state, 2.8, true).slice(0, 3)).toEqual([{ now: 'null', angry: false }, { now: 'drawn', angry: false }, { now: 'angry hot', angry: false }]);
    expect(watch(state, 0.1, false).at(-1).now).toBe('null');
  });

  it('asks for darkness near sleepers, urgently once a charge builds up, and is gone when they are awake', () => {
    const state = valley(roost(330, [[0, -10, 6], [20, 10, 8]]));
    expect(lurable(state)).toBe(false);
    expect(watch(state, 6, false).map(({ now }) => now)).toEqual(['null', 'asleep']);
    const lit = watch(state, 1.4, true).map(({ now }) => now);
    expect(lit.slice(0, 2)).toEqual(['asleep', 'asleep hot']);
    expect(lit.at(-1)).not.toMatch('asleep');
  });

  it('counts the time the Queen looks into the light', () => {
    const state = valley([]);
    state.player.charge = 1;
    const queen = { type: 'velvet', hp: 9, mode: 'drawn', telegraph: 0.2 };
    state.enemies.push(queen);
    expect(lureSign(state)).toMatchObject({ kind: 'drawn', level: 0.2 });
    queen.telegraph = 0.8;
    expect(lureSign(state)).toMatchObject({ kind: 'angry', hot: true });
    state.player.charge = 0;
    expect(lureSign(state).kind).toBe(null);
  });
});
