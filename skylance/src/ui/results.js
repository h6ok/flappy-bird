/** Turns a finished run into what the result screen says about it. Free of DOM. */
import { PLAYER } from '../config.js';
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

/**
 * The figures a player can work on. `steps` lists better values, nearest first, each with the run it would have
 * made and what it takes: how often what is missing to the best imaginable would have to be halved. So the last
 * few hits cost more than the first, and nobody is sent after the very last one.
 */
const halvings = (missing, left) => (left > 0 ? Math.log2(missing / left) : Infinity);
const count = (now, best, change) => Array.from({ length: Math.max(0, best - now) }, (_, i) => ({ value: i + 1, effort: halvings(best - now, best - now - i - 1), ...change(now + i + 1) }));
const STEPS = {
  hits: ({ hits, stats }) => count(hits, Math.ceil(stats.enemiesSpawned * 1.25), (n) => ({ hits: n })),
  // Whoever leads a target misses a lot: half of all shots is as good as it gets.
  accuracy({ stats }) {
    const now = stats.shotsFired ? Math.round((100 * stats.shotsHit) / stats.shotsFired) : 50;
    return count(now, 50, (n) => ({ stats: { shotsHit: (stats.shotsFired * n) / 100 } })).map((step) => ({ ...step, value: now + step.value }));
  },
  formations: ({ stats, groups, stage }) => count(stats.formations, Math.min(Object.keys(groups).length, stage?.flights ?? Infinity), (n) => ({ stats: { formations: n } })),
  chain: ({ stats }) => count(stats.maxChain, 5, (n) => ({ stats: { maxChain: n } })).map((step) => ({ ...step, value: stats.maxChain + step.value })),
  // Every craft lost took a whole shield of damage, so less damage can also mean fewer losses.
  damage({ stats, lives }) {
    const steps = [];
    for (let value = Math.ceil(stats.damageTaken / 5 - 1) * 5; value > 0; value -= 5) steps.push({ value, effort: halvings(stats.damageTaken, value), stats: { damageTaken: value }, lives: Math.max(lives, PLAYER.lives - Math.floor(value / PLAYER.maxShield)) }); // in round figures
    return steps;
  },
  // One craft less lost is one long mistake less.
  lives: ({ lives }) => (lives < PLAYER.lives ? [{ value: lives + 1, effort: 0.7, lives: lives + 1 }] : []),
};
/** More than this is out of reach for the next try. */
const REACH = 1.5;
/** Two things at once are harder to keep in mind than one. */
const TWO = 0.4;

const improved = (state, ...steps) => steps.reduce((run, { hits = run.hits, lives = run.lives, stats }) => ({ ...run, hits, lives: Math.max(run.lives, lives), stats: { ...run.stats, ...stats } }), state);

/**
 * What would have earned a better rank. The rules themselves judge each "what
 * if", so this holds whatever their thresholds are.
 * @returns {{ reason: 'top' | 'lost' | 'close' }
 *   | { reason: 'steps', rank: string, steps: { key: string, value: number }[] }
 *   | { reason: 'goal', steps: [{ key: string, value: number }] }}
 *   the easiest change that reaches the next rank, of one figure or of two together, or, if
 *   that is out of reach, the goal for one figure that gains the most points; 'close' if every
 *   figure is so good already that there is no fair goal
 */
export function nextRank(state) {
  if (state.status !== 'clear') return { reason: 'lost' };
  const rank = rankOf(state);
  if (rank === 'S') return { reason: 'top' };
  const figures = Object.entries(STEPS).map(([key, steps]) => steps(state).filter(({ effort }) => effort <= REACH).map((step) => ({ key, ...step })));
  let best = { cost: Infinity };
  const consider = (cost, ...steps) => {
    if (cost >= best.cost) return true; // dearer steps won't help either
    const reached = rankOf(improved(state, ...steps));
    if (reached !== rank) best = { cost, rank: reached, steps };
    return reached !== rank;
  };
  figures.forEach((steps, i) => {
    steps.some((a) => consider(a.effort, a));
    for (const others of figures.slice(i + 1)) for (const a of steps) others.some((b) => consider(a.effort + b.effort + TWO, a, b));
  });
  if (best.steps) return { reason: 'steps', rank: best.rank, steps: best.steps.map(({ key, value }) => ({ key, value })) };
  const goals = figures.map((steps) => steps.filter(({ effort }) => effort <= 1).at(-1)).filter(Boolean)
    .map((step) => ({ step, gain: performance(improved(state, step)) })).sort((a, b) => b.gain - a.gain);
  if (!goals.length) return { reason: 'close' };
  const { key, value } = goals[0].step;
  return { reason: 'goal', steps: [{ key, value }] };
}
