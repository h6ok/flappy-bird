/** Length of the player's laser bolts. */
import { clamp } from '../../core/math.js';

/** From the middle of the craft to the muzzles, metres. */
const MUZZLE = 3.5;
const SHORTEST = 1.5;
const LONGEST = 14;

/** Bolts trail behind their position, but never reach back past the muzzle once they have left it. */
export const boltLength = (shipZ, shotZ) => clamp(shipZ - MUZZLE - shotZ, SHORTEST, LONGEST);
