import { expect, it } from 'vitest';
import { boltLength } from './bolts.js';

it('grows a bolt out of the muzzle up to its full length', () => {
  expect(boltLength(-100, -100)).toBe(1.5); // just fired, still inside the craft
  expect(boltLength(-100, -110)).toBeCloseTo(6.5);
  expect(boltLength(-100, -117.5)).toBe(14);
  expect(boltLength(-100, -300)).toBe(14);
});
