/** Fixed-timestep accumulator: keeps game speed independent of refresh rate. */

export const STEP_MS = 1000 / 60;
/** Longest frame we try to catch up on (e.g. after a background tab resumes). */
export const MAX_FRAME_MS = 100;

/** @param {() => void} step called once per elapsed fixed step */
export function createStepper(step) {
  let accumulator = 0;
  return {
    /**
     * @param {number} elapsedMs
     * @returns {number} progress [0, 1) towards the next step, for interpolation
     */
    advance(elapsedMs) {
      accumulator += Math.min(MAX_FRAME_MS, Math.max(0, elapsedMs));
      while (accumulator >= STEP_MS) {
        accumulator -= STEP_MS;
        step();
      }
      return accumulator / STEP_MS;
    },
    reset() {
      accumulator = 0;
    },
  };
}
