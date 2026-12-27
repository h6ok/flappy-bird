import { describe, expect, it } from 'vitest';
import { LEVELS, createQuality } from './quality.js';

/** Feed `count` frames whose duration depends on the current level. */
function run(duration, count = 2000) {
  const changes = [];
  const quality = createQuality({ onChange: (level) => changes.push(level) });
  for (let i = 0; i < count; i += 1) quality.sample(duration(quality.level));
  return { level: quality.level, changes };
}

describe('createQuality', () => {
  it('starts at a given level, within the known ones', () => {
    const startAt = (start) => createQuality({ onChange() {}, start }).level;
    expect([startAt(undefined), startAt(4), startAt(99), startAt(-1), startAt(Number.NaN)])
      .toEqual([0, 4, LEVELS.length - 1, 0, 0]);
  });

  it('keeps full quality at 60 fps', () => {
    expect(run(() => 1 / 60).changes).toEqual([]);
  });

  it('steps down until frames are fast enough', () => {
    expect(run((level) => [0.04, 0.03, 0.017][level])).toEqual({ level: 2, changes: [1, 2] });
  });

  it('ends at the lowest level on a very slow device', () => {
    expect(run((level) => 0.2 / (level + 1)).level).toBe(LEVELS.length - 1);
  });

  it('gives quality back when a capped frame rate makes stepping down pointless', () => {
    expect(run(() => 1 / 30)).toEqual({ level: 0, changes: [1, 2, 0] });
  });

  it('ignores long gaps', () => {
    expect(run(() => 2).changes).toEqual([]);
  });
});
