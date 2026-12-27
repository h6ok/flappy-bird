/**
 * The geometry of every enemy type, built on first use. What moves is a joint
 * by name; `animate.js` poses it. Attachment points for light are in metres,
 * relative to a joint and with the nose to +Z:
 *   MUZZLES  where a charge gathers, per part: [joint, x, y, z, size]
 *   JETS     exhaust flames: [joint, x, y, z, radius, length]
 * A model can be replaced freely as long as it keeps its joints.
 */
import { aegis } from './aegis.js';
import { dart } from './dart.js';
import { gunship } from './gunship.js';
import { harrow } from './harrow.js';
import { hoop } from './hoop.js';
import { interceptor } from './interceptor.js';
import { layer } from './layer.js';
import { mine } from './mine.js';
import { skiff } from './skiff.js';
import { turret } from './turret.js';
import { warden } from './warden.js';
import { weaver } from './weaver.js';

export const MODELS = { dart, weaver, turret, skiff, gunship, aegis, interceptor, layer, mine, harrow, warden, hoop };

const pair = (joint, x, ...rest) => [[joint, x, ...rest], [joint, -x, ...rest]];

export const MUZZLES = {
  dart: { body: pair('body', 2.8, 1.3, 3.6, 0.5) },
  weaver: { body: [['body', 0, 0, 1.6, 0.8]] },
  turret: { body: pair('head', 1.47, 0, 4.2, 0.6) },
  skiff: { body: pair('gun', 0.62, 0.14, 2.1, 0.5) },
  gunship: { body: [['body', 0, -1.7, 5, 1], ...pair('body', 1.05, -1.65, 4.6, 0.6)] },
  aegis: { body: [['body', 0, 0, 2.9, 0.9]] },
  interceptor: { body: [['body', 0, 0, 7.6, 1]] },
  layer: { body: [['body', 0, -1.5, 0, 0.8]] },
  harrow: { podLeft: [['podLeft', 0, 0, 2.3, 1.7]], podRight: [['podRight', 0, 0, 2.3, 1.7]], core: [['core', 0, 0, 2.6, 2]] },
  warden: {
    batteryLeft: [['batteryLeft', 0, 0, 4, 2.2]],
    batteryRight: [['batteryRight', 0, 0, 4, 2.2]],
    lantern: [['lens', 0, 0, 0, 3.6]],
    heart: [['heart', 0, 0, 3.4, 2.8]],
  },
};

export const JETS = {
  dart: [['body', 0, 0.09, -3.95, 0.46, 3.8]],
  weaver: [['body', 0, 0, -3, 0.32, 2.4]],
  gunship: pair('body', 1.25, 0.1, -4.9, 0.62, 3.4),
  aegis: [['body', 0, 0.05, -3.6, 0.42, 2.6]],
  interceptor: [['body', 0, 0, -4, 1, 5]],
  layer: pair('body', 1.05, 0.25, -4.6, 0.55, 3.4),
  harrow: pair('body', 4.2, 0.3, -8.6, 0.85, 5),
};
