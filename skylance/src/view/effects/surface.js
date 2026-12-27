/** What the ground throws up when something hits or skims it: water, the soil of a valley, or a floor of cloud. */
import { LOOK } from './styles.js';

const WATER = { wave: LOOK.wave, spray: LOOK.spray, droplet: LOOK.droplet, jet: LOOK.jet, pour: LOOK.pour, mist: LOOK.mist, wet: true };
const SOIL = { wave: LOOK.dustRing, spray: LOOK.dust, droplet: LOOK.crumb, jet: LOOK.clod, pour: LOOK.crumb, mist: LOOK.dust, wet: false, petals: true };
const CLOUD = { wave: LOOK.cloudRing, spray: LOOK.cloud, droplet: LOOK.droplet, jet: LOOK.cloud, pour: LOOK.cloud, mist: LOOK.cloud, wet: false };
const BY_STAGE = { valley: SOIL, canopy: CLOUD };

/** @param {string} [stage] id of a stage */
export const surfaceOf = (stage) => BY_STAGE[stage] ?? WATER;
