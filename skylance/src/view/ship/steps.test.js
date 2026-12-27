import { expect, it } from 'vitest';
import { finish, inPortions, shared } from './steps.js';

it('covers everything once, in order, whatever the size of the portions', () => {
  for (const size of [1, 3, 10, 64]) {
    const seen = [];
    finish(inPortions(10, size, (from, to) => { for (let i = from; i < to; i++) seen.push(i); }));
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  }
});

it('hands over what the work returns, also through nested steps', () => {
  function* work() {
    yield* inPortions(3, 2, () => {});
    return 'done';
  }
  expect(finish(work())).toBe('done');
});

it('makes a shared thing once, even when another asks for it half way', () => {
  let made = 0;
  const steps = shared(function* () {
    yield* inPortions(4, 1, () => {});
    made += 1;
    return { made };
  });
  const first = steps();
  first.next();
  first.next();
  const thing = finish(steps());
  expect(finish(first)).toBe(thing);
  expect(finish(steps())).toBe(thing);
  expect(made).toBe(1);
});
