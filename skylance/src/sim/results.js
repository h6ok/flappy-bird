/** Ranking for the result screen. */

const GRADES = [[92, 'S'], [82, 'A'], [68, 'B'], [50, 'C'], [0, 'D']];

/** 0..100 from kills, accuracy, survival and flair. */
export function performance(state) {
  const { stats, hits, lives } = state;
  const kills = stats.enemiesSpawned ? Math.min(1, hits / (stats.enemiesSpawned * 1.25)) : 0;
  const accuracy = stats.shotsFired ? Math.min(1, stats.shotsHit / stats.shotsFired / 0.6) : 0;
  const survival = Math.max(0, 1 - stats.damageTaken / 160) * 0.6 + Math.min(1, (lives - 1) / 2) * 0.4;
  const flair = Math.min(1, stats.formations / (state.stage?.flights ?? 22) + (stats.maxChain >= 3 ? 0.15 : 0));
  return 100 * (0.45 * kills + 0.15 * accuracy + 0.25 * survival + 0.15 * flair);
}

/** @returns {'S'|'A'|'B'|'C'|'D'} */
export function rankOf(state) {
  if (state.status === 'over') return 'D';
  const value = performance(state);
  return GRADES.find(([least]) => value >= least)[1];
}
