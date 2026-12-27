/**
 * Long work, such as building a model, is written as a generator that yields
 * wherever it may be interrupted. The start-up of the view spreads it over frames.
 */

/** Do all of it at once. @returns what the generator returns */
export function finish(steps) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** Calls `work(from, to)` for one stretch of 0..count after another, with a yield after each. */
export function* inPortions(count, size, work) {
  for (let from = 0; from < count; from += size) {
    work(from, Math.min(count, from + size));
    yield;
  }
}
