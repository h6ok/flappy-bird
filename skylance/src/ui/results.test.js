import { describe, expect, it } from 'vitest';
import { estimateRank, resultRows } from './results.js';

const stats = { shotsFired: 100, shotsHit: 70, damageTaken: 0, maxChain: 4, formations: 9, enemiesSpawned: 50 };
const run = { status: 'clear', hits: 50, lives: 3, stats };

describe('results', () => {
  it('ranks a perfect run S, a poor one low and a lost one D', () => {
    expect(estimateRank(run)).toBe('S');
    expect(['C', 'D']).toContain(estimateRank({ ...run, hits: 5, lives: 1, stats: { ...stats, shotsHit: 5, damageTaken: 200 } }));
    expect(estimateRank({ ...run, status: 'over' })).toBe('D');
  });

  it('still ranks when the rules keep no statistics', () => {
    expect(['S', 'A', 'B', 'C', 'D']).toContain(estimateRank({ status: 'clear', hits: 10, lives: 3 }));
  });

  it('lists what is known and leaves out the rest', () => {
    const text = (state) => resultRows(state).map(({ key, value, format }) => `${key} ${format(value)}`);
    expect(text(run)).toEqual(['hits 50 / 50', 'accuracy 70%', 'chain ×4', 'formations 9', 'damage 0', 'lives 3']);
    expect(text({ status: 'over', hits: 3, lives: 0 })).toEqual(['hits 3']);
    expect(text({ ...run, status: 'over', stats: { ...stats, shotsFired: 0, shotsHit: 0 } })).toContain('accuracy 0%');
  });
});
