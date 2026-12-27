import { describe, expect, it } from 'vitest';
import { STEP } from '../config.js';
import { callBolt } from '../sim/canopy/lightning.js';
import { createGame, noInput, startGame, step } from '../sim/game.js';
import { boltSign } from './bolt.js';

function storm(difficulty) {
  const state = createGame();
  startGame(state, { stage: 'canopy', difficulty });
  state.stage = { ...state.stage, script: [], length: 1e6 };
  return state;
}
/** Flies on until the lightning has struck; notes each change of the sign, and what it knew of the lane. */
function watch(state, input = {}) {
  const seen = [];
  while (state.bolts.length) {
    state.player.invulnerable = 1;
    step(state, { ...noInput(), ...(state.bolts[0].locked ? input : {}) }, STEP);
    const { kind, level } = boltSign(state);
    if (seen.at(-1)?.kind !== kind) seen.push({ kind, from: level, to: level, seconds: 0 });
    seen.at(-1).to = level;
    seen.at(-1).seconds += STEP;
  }
  return seen;
}

describe('the sign for the lightning', () => {
  it.each(['easy', 'normal', 'hard'])('leads while the lane follows, then sends the ship away until it strikes (%s)', (difficulty) => {
    const state = storm(difficulty);
    callBolt(state);
    const [follows, locked, ...rest] = watch(state);
    expect(follows).toMatchObject({ kind: 'follows' });
    expect([follows.from, follows.to].map(Math.round)).toEqual([0, 1]);
    expect(locked).toMatchObject({ kind: 'locked' });
    expect([locked.from, locked.to].map(Math.round)).toEqual([1, 0]);
    expect(locked.seconds).toBeGreaterThan(0.7); // time to read it
    expect(rest.map(({ kind }) => kind)).toEqual([null]);
  });

  it('is content as soon as the ship has left the lane', () => {
    const state = storm();
    callBolt(state);
    const [, locked, gone] = watch(state, { x: 1 });
    expect(locked.to).toBeGreaterThan(0.2);
    expect(gone.kind).toBe(null);
  });

  it('says nothing of a lane that was locked elsewhere from the start', () => {
    const state = storm();
    callBolt(state, { x: 10 });
    expect(watch(state).map(({ kind }) => kind)).toEqual([null]);
    callBolt(state, { x: 0 });
    expect(boltSign({ ...state, bolts: [{ ...state.bolts[0], locked: true }] }).kind).toBe('locked');
  });
});
