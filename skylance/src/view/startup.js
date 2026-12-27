/**
 * Runs the start-up of the view in pieces between frames, so that the menu
 * paints and answers meanwhile, and keeps the events of that time for later.
 */

/** What a start-up yields to have a frame painted; otherwise it goes on while there is time. */
export const FRAME = 'frame';

/**
 * @param {Iterator} work yields wherever it may be interrupted
 * @param {{ budget?: number, clock?: () => number }} [options] `budget` in milliseconds per frame
 */
export function createStartup(work, { budget = 12, clock = () => performance.now() } = {}) {
  let ready = false;
  let steps = 0;
  const missed = [];
  return {
    get ready() { return ready; },
    /** Pieces of work done so far. */
    get steps() { return steps; },
    /**
     * Do one frame's share, or with `all` everything that is left.
     * @returns {boolean} whether the start-up is done
     */
    advance(all = false) {
      const end = clock() + budget;
      while (!ready) {
        const { done, value } = work.next();
        ready = Boolean(done);
        steps += 1;
        if (!all && (value === FRAME || clock() >= end)) break;
      }
      return ready;
    },
    /** Keep an event that nobody can handle yet. */
    keep(event) {
      missed.push(event);
    },
    /** Hand over the kept events, oldest first. */
    replay(handle) {
      for (const event of missed.splice(0)) handle(event);
    },
  };
}
