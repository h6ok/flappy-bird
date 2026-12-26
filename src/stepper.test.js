import { describe, expect, it } from 'vitest';
import { MAX_FRAME_MS, STEP_MS, createStepper } from './stepper.js';

function stepsInOneSecond(hz) {
  let steps = 0;
  const stepper = createStepper(() => steps++);
  for (let i = 0; i < hz; i++) stepper.advance(1000 / hz);
  return steps;
}

describe('createStepper', () => {
  it.each([30, 60, 120, 144, 240])('runs about 60 steps per second at %i Hz', (hz) => {
    // Rounding may leave the final step pending.
    expect(Math.abs(stepsInOneSecond(hz) - 60)).toBeLessThanOrEqual(1);
  });

  it('returns progress towards the next step', () => {
    const stepper = createStepper(() => {});
    expect(stepper.advance(STEP_MS * 1.5)).toBeCloseTo(0.5);
  });

  it('caps catch-up after a long pause', () => {
    let steps = 0;
    createStepper(() => steps++).advance(60_000);
    expect(steps).toBeLessThanOrEqual(Math.ceil(MAX_FRAME_MS / STEP_MS));
  });

  it('ignores negative time and drops leftovers on reset', () => {
    let steps = 0;
    const stepper = createStepper(() => steps++);
    expect(stepper.advance(-50)).toBe(0);
    stepper.advance(STEP_MS * 0.9);
    stepper.reset();
    stepper.advance(STEP_MS * 0.5);
    expect(steps).toBe(0);
  });
});
