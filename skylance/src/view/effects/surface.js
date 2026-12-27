/** What the ground throws up when something hits or skims it: water, or the soil of a valley. */
import { LOOK } from './styles.js';

const WATER = { wave: LOOK.wave, spray: LOOK.spray, droplet: LOOK.droplet, jet: LOOK.jet, pour: LOOK.pour, mist: LOOK.mist, wet: true };
const SOIL = { wave: LOOK.dustRing, spray: LOOK.dust, droplet: LOOK.crumb, jet: LOOK.clod, pour: LOOK.crumb, mist: LOOK.dust, wet: false };
const BY_STAGE = { valley: SOIL };

/** @param {string} [stage] id of a stage */
export const surfaceOf = (stage) => BY_STAGE[stage] ?? WATER;
