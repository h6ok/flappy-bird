/** Words for the script of the deep. */

/** A dark lamp, hung where the keepers left it. */
export const beacon = (at, x, y) => ({ at, kind: 'enemy', type: 'beacon', x, y, phase: (at % 7) * 0.8 });
/** The same creatures as before, but only dreamt: pale, slow, wrong. */
export const dream = (entries) => [entries].flat().map((entry) => ({ ...entry, dream: true }));
/** The light of the day goes (or comes back). */
export const night = (at, on = true) => ({ at, kind: 'night', on });
/** A flank of the Sleeper beside the course: `side`, `size`; `eye` opens it. */
export const ridge = (at, side, size = 1, eye = false) => ({ at, kind: 'enemy', type: 'ridge', x: 58 * side, y: -4, side, phase: at % 5, size, ...(eye && { eye }) });
