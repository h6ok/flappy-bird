/** What the health bar needs to know about a large machine, read from its parts. */

/** `batteryLeft` and `batteryRight` belong together, like `heart0` to `heart2`: all have to go before the next stage. */
const groupOf = (name) => name.replace(/(Left|Right|\d+)$/, '');

/**
 * Health fractions at which a machine enters its next stage. Its parts are
 * listed in the order they open; pairs open together.
 * @param {{ maxHp: number, parts?: { name: string, maxHp: number }[] }} enemy
 */
export function stageTicks({ maxHp, parts = [] }) {
  const ticks = [];
  let left = maxHp;
  parts.forEach((part, i) => {
    left -= part.maxHp;
    const next = parts[i + 1];
    if (next && groupOf(next.name) !== groupOf(part.name)) ticks.push(left / maxHp);
  });
  return ticks;
}

/** They have parts, but come by twos and threes: no name, no bar. */
const COMMON = new Set(['eel']);
/** Whether a type gets the bar: a boss or mid-boss, built from parts. */
export const isGreat = ({ type, parts }) => Boolean(parts) && !COMMON.has(type);

/** The boss, or else a mid-boss that has arrived. */
export function largeEnemy(state) {
  return state.enemies.find((e) => e.hp > 0 && (e.id === state.bossId || (isGreat(e) && !e.harmless)));
}

/** Its current stage, from 1. */
export function stageOf(enemy, ticks) {
  const health = enemy.hp / enemy.maxHp;
  return enemy.bossPhase ?? 1 + ticks.filter((tick) => health <= tick + 1e-6).length;
}
