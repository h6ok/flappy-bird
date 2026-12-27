/** Turns a finished run into what the result screen says about it. Free of DOM. */
import { performance, rankOf } from '../sim/results.js';

const plain = (v) => Math.round(v).toLocaleString('en');

/**
 * @returns {{ key: string, value: number, format: (value: number) => string }[]} rows to count up;
 *   figures the rules do not track are left out
 */
export function resultRows({ hits, lives, stats = {}, status }) {
  const rows = [
    { key: 'hits', value: hits, format: plain },
    { key: 'accuracy', value: stats.shotsFired ? Math.min(1, stats.shotsHit / stats.shotsFired) * 100 : stats.shotsFired, format: (v) => `${Math.round(v)}%` },
    { key: 'chain', value: stats.maxChain, format: (v) => `×${Math.round(v)}` },
    { key: 'formations', value: stats.formations, format: plain },
    { key: 'damage', value: stats.damageTaken, format: plain },
  ];
  if (status === 'clear') rows.push({ key: 'lives', value: lives, format: plain });
  return rows.filter(({ value }) => Number.isFinite(value));
}

/** The same run, had one figure been better by `i` steps; null once it can't be. */
const IMPROVEMENTS = {
  hits: ({ hits, stats }, i) => ({ value: i, effort: i / Math.max(1, hits), change: { hits: hits + i }, possible: i <= stats.enemiesSpawned }),
  accuracy({ stats }, i) {
    const now = Math.round((100 * stats.shotsHit) / Math.max(1, stats.shotsFired));
    return { value: now + i, effort: i / Math.max(1, now), stats: { shotsHit: (stats.shotsFired * (now + i)) / 100 }, possible: stats.shotsFired > 0 && now + i <= 100 };
  },
  chain: ({ stats }, i) => ({ value: stats.maxChain + i, effort: i / Math.max(1, stats.maxChain), stats: { maxChain: stats.maxChain + i }, possible: stats.maxChain + i <= 5 }),
  formations: ({ stats, groups }, i) => ({ value: i, effort: i / Math.max(1, stats.formations), stats: { formations: stats.formations + i }, possible: stats.formations + i <= Object.keys(groups).length }),
  damage({ stats }, i) {
    const value = Math.ceil(stats.damageTaken / 5 - i) * 5; // in round figures
    return { value, effort: 1 - value / stats.damageTaken, stats: { damageTaken: value }, possible: value >= 0 };
  },
};

/**
 * What would have earned a better rank. The rules themselves judge each "what
 * if", so this holds whatever their thresholds are.
 * @returns {{ reason: 'top' | 'lost' }
 *   | { reason: 'hits' | 'accuracy' | 'chain' | 'formations' | 'damage', rank: string, value: number }
 *   | { reason: 'most', key: string }}
 *   the smallest single change that reaches the next rank, or, if none is enough alone,
 *   the figure that gains the most
 */
export function nextRank(state) {
  if (state.status !== 'clear') return { reason: 'lost' };
  const rank = rankOf(state);
  if (rank === 'S') return { reason: 'top' };
  const from = performance(state);
  let best = null;
  let most = { key: 'hits', gain: -1 };
  for (const [reason, improve] of Object.entries(IMPROVEMENTS)) {
    for (let i = 1; ; i++) {
      const { value, effort, change, stats, possible } = improve(state, i);
      if (!possible) break;
      const better = { ...state, ...change, stats: { ...state.stats, ...stats } };
      const gain = performance(better) - from;
      if (gain > most.gain) most = { key: reason, gain };
      const reached = rankOf(better);
      if (reached === rank) continue;
      if (!best || effort < best.effort) best = { reason, rank: reached, value, effort };
      break;
    }
  }
  if (!best) return { reason: 'most', key: most.key };
  const { reason, rank: next, value } = best;
  return { reason, rank: next, value };
}
