import { expect, it } from 'vitest';
import { createSea } from './sea.js';

const player = { y: 2, z: 0 };
const breach = { type: 'breach', radius: 6, z: -50 };
const run = (sea, seconds, y = 2) => { for (let t = 0; t < seconds; t += 1 / 60) sea.update(1 / 60, { y }, t); };

it('the coast leaves the craft dry and unlit from below', () => {
  const sea = createSea();
  sea.onEvent({ type: 'start', stage: 'coast' }, player);
  run(sea, 5);
  expect(sea.now).toMatchObject({ wet: 0, alive: 0, below: [0, 0, 0] });
});

it('falling water soaks the craft, which dries again', () => {
  const sea = createSea();
  sea.onEvent({ type: 'start', stage: 'reef' }, player);
  sea.onEvent(breach, player);
  run(sea, 0.4, 9);
  expect(sea.now.wet).toBe(0);
  run(sea, 1.2, 9);
  expect(sea.now.wet).toBeGreaterThan(0.8);
  run(sea, 8, 9);
  expect(sea.now.wet).toBe(0);
});

it('a far or a small splash does not reach it', () => {
  const sea = createSea();
  sea.onEvent({ type: 'start', stage: 'reef' }, player);
  sea.onEvent({ ...breach, z: -140 }, player);
  sea.onEvent({ ...breach, radius: 2 }, player);
  run(sea, 2, 9);
  expect(sea.now.wet).toBe(0);
});

it('the glow from below fades with height', () => {
  const sea = createSea();
  sea.onEvent({ type: 'start', stage: 'reef' }, player);
  run(sea, 1, 2);
  const low = sea.now.below[2];
  run(sea, 1, 14);
  expect(low).toBeGreaterThan(sea.now.below[2] * 2);
  expect(sea.now.below[2]).toBeGreaterThan(0);
});
