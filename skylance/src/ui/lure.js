/**
 * What the ship's light does to those who love it, for the sign above the aim.
 * A fully held charge is a light: awake moths and the Velvet Queen come to it,
 * and lose their patience if it lasts; sleepers wake at it.
 */

/** Sleepers this near, in metres, wake at a light (see `sim/valley/moth.js`). */
const EARSHOT = { from: 20, to: 125 };
/** Seconds moths circle a light before they come for it, and the share of it after which the sign warns. */
const PATIENCE = 2.3;
const WARN_AT = 0.68;

const sign = { kind: null, level: 0, hot: false };
function set(kind, level, hot) {
  sign.kind = kind;
  sign.level = Math.min(1, level);
  sign.hot = hot;
  return sign;
}
const flockOf = (state, e) => (e.type === 'moth' && e.hp > 0 ? state.groups[e.group]?.flock : undefined);

/** Something awake is near that a light would draw: the moment to say so. */
export const lurable = (state) => state.enemies.some((e) => e.mode === 'flutter' && flockOf(state, e));

/**
 * @returns {{ kind: 'asleep' | 'drawn' | 'angry' | null, level: number, hot: boolean }} the same object each time.
 *   `asleep`: sleepers are near, hot as soon as a charge builds up; `drawn`: they come, `level` is how far
 *   their patience has run out; `angry`: let go now
 */
export function lureSign(state) {
  const { player } = state;
  const lit = player.charge === 1;
  let held = -1;
  for (const e of state.enemies) {
    if (e.type === 'velvet' && lit && e.mode === 'drawn') held = Math.max(held, e.telegraph);
    const flock = flockOf(state, e);
    if (!flock) continue;
    if (e.mode === 'roost') {
      const ahead = player.z - e.z;
      if (flock.asleep && ahead > EARSHOT.from && ahead < EARSHOT.to) return set('asleep', player.charge, player.charge > 0);
    } else if (e.mode === 'flutter' && flock.lit) held = Math.max(held, flock.angry ? 1 : flock.held / (PATIENCE * state.tuning.warning));
  }
  if (held < 0) return set(null, 0, false);
  return set(held >= WARN_AT ? 'angry' : 'drawn', held, held >= WARN_AT);
}
