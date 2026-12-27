/**
 * Lowers rendering quality when frames stay slow. Pure logic, fed with frame
 * times; `level` is an index into LEVELS.
 */
export const LEVELS = [
  { pixelRatio: 2, bloom: true, shadows: true, sea: 'full' },
  { pixelRatio: 1.5, bloom: true, shadows: true, sea: 'full' },
  { pixelRatio: 1.15, bloom: true, shadows: true, sea: 'lite' },
  { pixelRatio: 1.15, bloom: false, shadows: false, sea: 'lite' },
  { pixelRatio: 0.8, bloom: false, shadows: false, sea: 'lite' },
];

const SLOW = 1 / 48; // seconds per frame that count as too slow
const WARM_UP = 10; // frames ignored after a change
const WINDOW = 90; // frames per decision
const GAIN = 0.93; // progress means frames at least this much faster
const PATIENCE = 2; // steps without progress before giving up

/** @param {{ onChange: (level: number) => void, start?: number }} options */
export function createQuality({ onChange, start = 0 }) {
  let level = Math.min(Math.max(Math.trunc(start) || 0, 0), LEVELS.length - 1);
  let frames = 0;
  let total = 0;
  let best = null; // { level, average } of the last step that helped
  let settled = false;

  function change(next) {
    level = next;
    onChange(level);
  }

  return {
    get level() { return level; },
    /** @param {number} seconds time since the previous frame */
    sample(seconds) {
      // Tab switches and loading hiccups say nothing about rendering speed.
      if (settled || seconds > 0.25) return;
      frames += 1;
      if (frames <= WARM_UP) return;
      total += seconds;
      if (frames < WARM_UP + WINDOW) return;
      const average = total / WINDOW;
      frames = 0;
      total = 0;
      if (average <= SLOW) {
        best = null;
        return;
      }
      if (!best || average < best.average * GAIN) best = { level, average };
      else if (level - best.level >= PATIENCE) {
        // Rendering is not the limit (say, a battery saver at 30 Hz): give the quality back.
        settled = true;
        change(best.level);
        return;
      }
      if (level < LEVELS.length - 1) change(level + 1);
    },
  };
}
