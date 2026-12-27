import { describe, expect, it } from 'vitest';
import { rankOf } from '../sim/results.js';
import { nextRank, resultRows } from './results.js';

const groups = Object.fromEntries(Array.from({ length: 22 }, (_, i) => [i, {}]));
const run = (change, stats) => ({
  status: 'clear', hits: 107, lives: 3, groups, ...change,
  stats: { shotsFired: 870, shotsHit: 330, damageTaken: 118, maxChain: 4, formations: 18, enemiesSpawned: 95, ...stats },
});
/** The run after following the advice. */
function follow(state, { reason, value }) {
  const { stats } = state;
  const change = {
    hits: { hits: state.hits + value },
    accuracy: { stats: { ...stats, shotsHit: (stats.shotsFired * value) / 100 } },
    chain: { stats: { ...stats, maxChain: value } },
    formations: { stats: { ...stats, formations: stats.formations + value } },
    damage: { stats: { ...stats, damageTaken: value } },
  }[reason];
  return { ...state, ...change };
}

describe('result rows', () => {
  it('lists what is known and leaves out the rest', () => {
    const text = (state) => resultRows(state).map(({ key, value, format }) => `${key} ${format(value)}`);
    expect(text(run())).toEqual(['hits 107', 'accuracy 38%', 'chain ×4', 'formations 18', 'damage 118', 'lives 3']);
    expect(text({ status: 'over', hits: 3, lives: 0 })).toEqual(['hits 3']);
    expect(text(run({ status: 'over' }, { shotsFired: 0, shotsHit: 0 }))).toContain('accuracy 0%');
  });
});

describe('the way to the next rank', () => {
  it('names one change that the rules really reward with a better rank', () => {
    const order = 'DCBAS';
    let checked = 0;
    for (const hits of [40, 60, 80, 95, 107, 115]) for (const damageTaken of [0, 60, 150, 300]) for (const formations of [5, 12, 19]) for (const lives of [1, 2, 3]) {
      const state = run({ hits, lives }, { damageTaken, formations });
      const advice = nextRank(state);
      if (['top', 'most'].includes(advice.reason)) continue;
      checked += 1;
      const after = rankOf(follow(state, advice));
      expect(after).toBe(advice.rank);
      expect(order.indexOf(after)).toBeGreaterThan(order.indexOf(rankOf(state)));
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('points at the weakest figure when no single change is enough', () => {
    const advice = nextRank(run({ hits: 20, lives: 1 }, { shotsHit: 60, damageTaken: 500, formations: 1, maxChain: 1 }));
    expect(advice.reason).toBe('most');
    expect(['hits', 'accuracy', 'chain', 'formations', 'damage']).toContain(advice.key);
  });

  it('has nothing to ask of the best, and only a finish of the lost', () => {
    expect(nextRank(run({ hits: 119 }, { shotsHit: 600, damageTaken: 0, formations: 22 }))).toEqual({ reason: 'top' });
    expect(nextRank(run({ status: 'over', lives: 0 }))).toEqual({ reason: 'lost' });
  });

  it('copes with a run in which nothing happened', () => {
    const state = run({ hits: 0, groups: {} }, { shotsFired: 0, shotsHit: 0, damageTaken: 0, maxChain: 0, formations: 0, enemiesSpawned: 0 });
    expect(['chain', 'most']).toContain(nextRank(state).reason);
  });
});
