import { describe, expect, it } from 'vitest';
import { FRAME, createStartup } from './startup.js';

/** Start-up work whose steps take the given milliseconds on a clock of its own. */
function setUp(steps, options) {
  const time = { now: 0 };
  const done = [];
  const work = (function* run() {
    for (const step of steps) {
      if (step !== FRAME) {
        time.now += step;
        done.push(step);
      }
      yield step === FRAME ? FRAME : undefined;
    }
  })();
  return { done, startup: createStartup(work, { budget: 12, clock: () => time.now, ...options }) };
}

describe('start-up', () => {
  it('stops for the frame once its time is used up, and goes on with the next', () => {
    const { startup, done } = setUp([5, 5, 5, 5]);
    expect(startup.advance()).toBe(false);
    expect(done).toHaveLength(3);
    expect(startup.advance()).toBe(true);
    expect(done).toHaveLength(4);
    expect(startup.ready).toBe(true);
    expect(startup.steps).toBe(5); // the last one finds nothing left
  });

  it('has a frame painted when the work asks for it, however much time is left', () => {
    const { startup, done } = setUp([FRAME, 1, 1, FRAME, 1]);
    startup.advance();
    expect(done).toHaveLength(0);
    startup.advance();
    expect(done).toHaveLength(2);
    expect(startup.advance()).toBe(true);
  });

  it('finishes at once when the player does not wait', () => {
    const { startup, done } = setUp([FRAME, 50, 50, FRAME, 50]);
    expect(startup.advance(true)).toBe(true);
    expect(done).toHaveLength(3);
    expect(startup.advance()).toBe(true); // and stays finished
  });

  it('hands over what happened meanwhile once, in order', () => {
    const { startup } = setUp([]);
    startup.keep('start');
    startup.keep('message');
    const seen = [];
    startup.replay((event) => seen.push(event));
    startup.replay((event) => seen.push(event));
    expect(seen).toEqual(['start', 'message']);
  });
});
