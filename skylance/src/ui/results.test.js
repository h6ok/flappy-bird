import { describe, expect, it } from 'vitest';
import { performance, rankOf } from '../sim/results.js';
import { nextRank, resultRows } from './results.js';

const groups = Object.fromEntries(Array.from({ length: 22 }, (_, i) => [i, {}]));
const run = (change, stats) => ({
  status: 'clear', hits: 107, lives: 3, groups, ...change,
  stats: { shotsFired: 870, shotsHit: 330, damageTaken: 118, maxChain: 4, formations: 18, enemiesSpawned: 95, ...stats },
});
/** The run after following the advice. */
const follow = (state, { steps }) => steps.reduce((after, { key, value }) => {
  const { stats } = after;
  return { ...after, ...{
    hits: { hits: after.hits + value },
    accuracy: { stats: { ...stats, shotsHit: (stats.shotsFired * value) / 100 } },
    chain: { stats: { ...stats, maxChain: value } },
    formations: { stats: { ...stats, formations: stats.formations + value } },
    damage: { stats: { ...stats, damageTaken: value }, lives: Math.max(after.lives, 3 - Math.floor(value / 100)) },
    lives: { lives: value },
  }[key] };
}, state);

describe('result rows', () => {
  it('lists what is known and leaves out the rest', () => {
    const text = (state) => resultRows(state).map(({ key, value, format }) => `${key} ${format(value)}`);
    expect(text(run())).toEqual(['hits 107', 'accuracy 38%', 'chain ×4', 'formations 18', 'damage 118', 'lives 3']);
    expect(text({ status: 'over', hits: 3, lives: 0 })).toEqual(['hits 3']);
    expect(text(run({ status: 'over' }, { shotsFired: 0, shotsHit: 0 }))).toContain('accuracy 0%');
  });
});

describe('the way to the next rank', () => {
  it('names a change that the rules really reward with a better rank', () => {
    const order = 'DCBAS';
    const reasons = { steps: 0, goal: 0, top: 0 };
    for (const hits of [40, 60, 80, 95, 107, 115]) for (const damageTaken of [0, 60, 150, 300]) for (const formations of [5, 12, 19]) for (const lives of [1, 2, 3]) {
      const state = run({ hits, lives }, { damageTaken, formations });
      const advice = nextRank(state);
      reasons[advice.reason] += 1;
      if (advice.reason === 'top') continue;
      const after = follow(state, advice);
      expect(performance(after)).toBeGreaterThan(performance(state));
      if (advice.reason === 'goal') continue;
      expect(rankOf(after)).toBe(advice.rank);
      expect(order.indexOf(rankOf(after))).toBeGreaterThan(order.indexOf(rankOf(state)));
    }
    expect(reasons.steps).toBeGreaterThan(50);
    expect(reasons.goal).toBeGreaterThan(0);
  });

  it('stays within what a player can do', () => {
    // Runs of the pilots in bot.js: once they were told to hit 19 more, or 58% instead of 36%, or to take no damage.
    const far = [
      run({ hits: 97, lives: 1 }, { shotsHit: 330, damageTaken: 257, formations: 15 }),
      run({ hits: 106, lives: 1 }, { shotsHit: 313, damageTaken: 310, formations: 16 }),
      run({ hits: 118 }, { shotsHit: 261, damageTaken: 92, formations: 19 }),
    ];
    for (const state of far) {
      for (const { key, value } of nextRank(state).steps) {
        if (key === 'hits') expect(state.hits + value).toBeLessThanOrEqual(114);
        if (key === 'accuracy') expect(value).toBeLessThanOrEqual(47);
        if (key === 'damage') expect(value).toBeGreaterThanOrEqual(state.stats.damageTaken / 3);
      }
    }
  });

  it('names the easier of two ways', () => {
    // One lancer more or 16 hits more both make rank B.
    expect(nextRank(run({ hits: 107, lives: 1 }, { shotsHit: 340, damageTaken: 330, formations: 17 }))).toEqual({ reason: 'steps', rank: 'B', steps: [{ key: 'lives', value: 2 }] });
    // A little more accuracy is less than either.
    expect(nextRank(run({ hits: 113, lives: 1 }, { shotsHit: 340, damageTaken: 350, formations: 19 }))).toEqual({ reason: 'steps', rank: 'B', steps: [{ key: 'accuracy', value: 41 }] });
  });

  it('sets a goal when the next rank is out of reach', () => {
    const state = run({ hits: 20, lives: 1 }, { shotsHit: 60, damageTaken: 500, formations: 1, maxChain: 1 });
    expect(nextRank(state)).toMatchObject({ reason: 'goal', steps: [{ key: 'hits' }] });
  });

  it('has nothing to ask of the best, and only a finish of the lost', () => {
    expect(nextRank(run({ hits: 119 }, { shotsHit: 600, damageTaken: 0, formations: 22 }))).toEqual({ reason: 'top' });
    expect(nextRank(run({ status: 'over', lives: 0 }))).toEqual({ reason: 'lost' });
  });

  it('names no figure when none leaves room for a fair goal', () => {
    const state = run({ hits: 125, groups: {} }, { shotsFired: 100, shotsHit: 49, damageTaken: 0, formations: 0, enemiesSpawned: 100 });
    expect(rankOf(state)).not.toBe('S');
    expect(nextRank(state)).toEqual({ reason: 'close' });
  });

  it('copes with a run in which nothing happened', () => {
    const state = run({ hits: 0, groups: {} }, { shotsFired: 0, shotsHit: 0, damageTaken: 0, maxChain: 0, formations: 0, enemiesSpawned: 0 });
    expect(['steps', 'goal']).toContain(nextRank(state).reason);
  });
});
