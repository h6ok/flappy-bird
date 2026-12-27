import { afterEach, describe, expect, it } from 'vitest';
import { createFlashes, skyLight } from '../effects/flashes.js';
import { createSheetLightning } from './lightning.js';

afterEach(() => { skyLight.value = 0; });

/** Seconds at which the sky begins to brighten, with a strike asked for every `ask` seconds from `from` on. */
function rises(ask, { from = 0, announce = false, seconds = 240, step = 1 / 60 } = {}) {
  const flashes = createFlashes();
  flashes.clear();
  const sky = createSheetLightning();
  const found = [];
  let [last, up, next] = [0, false, from];
  for (let t = 0; t < seconds; t += step) {
    if (t >= next) {
      if (announce) sky.onEvent({ type: 'strike' });
      flashes.flash(0.9, 0, 0, 0);
      next += ask;
    }
    flashes.update(step);
    const light = sky.update(t, step, 1);
    if (light > last + 1e-6 && !up) found.push(t);
    up = light > last + 1e-6;
    last = light;
  }
  return found;
}
const most = (times) => Math.max(0, ...times.map((from) => times.filter((t) => t >= from && t <= from + 1).length));

describe('sheet lightning', () => {
  it('pulses on its own, softly and seldom', () => {
    const times = rises(Infinity, { from: Infinity });
    expect(times.length).toBeGreaterThan(40);
    expect(most(times)).toBeLessThanOrEqual(2);
  });

  it.each([0.05, 0.42, 0.5, 0.9, 1.3, 2.7, 4.1])('never brightens more than three times a second, with strikes every %s s', (ask) => {
    for (const announce of [false, true]) for (const step of [1 / 60, 1 / 25]) {
      const times = rises(ask, { announce, step });
      expect(times.length).toBeGreaterThan(20);
      expect(most(times)).toBeLessThanOrEqual(3);
    }
  });

  it('leaves the sky dark without a storm or a strike', () => {
    const sky = createSheetLightning();
    for (let t = 0; t < 30; t += 0.05) expect(sky.update(t, 0.05, 0)).toBe(0);
  });
});
