/**
 * One factory per enemy type. Each returns
 *   object   the Object3D placed at the enemy's position, nose towards +Z
 *   parts    named nodes that `animate.js` moves (all optional)
 *   weak     for machines with parts: per part name `{ intact, wreck, charge }`
 *   steady   meshes that keep their material during the hit flash
 * A model can be replaced freely as long as it keeps these names.
 */
import { createAegis } from './aegis.js';
import { createDart } from './dart.js';
import { createGunship } from './gunship.js';
import { createHarrow } from './harrow.js';
import { createInterceptor } from './interceptor.js';
import { createLayer } from './layer.js';
import { createMine } from './mine.js';
import { createSkiff } from './skiff.js';
import { createTurret } from './turret.js';
import { createWarden } from './warden.js';
import { createWeaver } from './weaver.js';

export const MODELS = {
  dart: createDart,
  weaver: createWeaver,
  turret: createTurret,
  skiff: createSkiff,
  gunship: createGunship,
  aegis: createAegis,
  interceptor: createInterceptor,
  layer: createLayer,
  mine: createMine,
  harrow: createHarrow,
  warden: createWarden,
};
