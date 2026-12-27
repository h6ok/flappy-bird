/** Turns a finished run into the lines of the result screen. Free of DOM. */

const RANKS = [[88, 'S'], [74, 'A'], [58, 'B'], [40, 'C'], [0, 'D']];

/** Used only when the rules do not rank the run themselves. */
export function estimateRank({ status, stats, hits, lives }) {
  if (status === 'over') return 'D';
  const part = (value, fallback = 0.6) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback);
  const value = 45 * part(hits / (stats?.enemiesSpawned || NaN))
    + 15 * part(stats?.shotsHit / (stats?.shotsFired || NaN) / 0.6)
    + 25 * part(1 - stats?.damageTaken / 200)
    + 15 * part((lives - 1) / 2);
  return RANKS.find(([least]) => value >= least)[1];
}

/**
 * @returns {{ key: string, value: number, format: (value: number) => string }[]} rows to count up;
 *   figures the rules do not track are left out
 */
export function resultRows({ hits, lives, stats = {}, status }) {
  const plain = (v) => Math.round(v).toLocaleString('en');
  const rows = [
    { key: 'hits', value: hits, format: stats.enemiesSpawned ? (v) => `${plain(v)} / ${stats.enemiesSpawned}` : plain },
    { key: 'accuracy', value: stats.shotsFired ? Math.min(1, stats.shotsHit / stats.shotsFired) * 100 : stats.shotsFired, format: (v) => `${Math.round(v)}%` },
    { key: 'chain', value: stats.maxChain, format: (v) => `×${Math.round(v)}` },
    { key: 'formations', value: stats.formations, format: plain },
    { key: 'damage', value: stats.damageTaken, format: plain },
  ];
  if (status === 'clear') rows.push({ key: 'lives', value: lives, format: plain });
  return rows.filter(({ value }) => Number.isFinite(value));
}
