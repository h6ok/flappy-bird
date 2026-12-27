/** Particle looks and colours. Colours are linear RGB(A); above 1 they bloom.
 * They are kept saturated because the tone mapping pulls bright colours to white. */
import { KIND } from './particles.js';

export const COLOR = {
  laser: [0.05, 3.4, 0.5],
  laserTwin: [0.04, 1.9, 4.4],
  charge: [0.9, 3, 0.04],
  hostile: [4, 0.02, 0.75],
  venom: [1.35, 1.5, 0.03], // yellower than anything the player fires
  deflected: [0.2, 1.8, 4],
  fire: [3.2, 0.95, 0.1],
  plasma: [0.08, 1.9, 3.8],
  bombRing: [0.05, 1.3, 2.6],
  bombCore: [2.6, 0.9, 0.15],
  ring: [3, 1.7, 0.15],
  bomb: [3, 0.35, 0.12],
  upgrade: [0.1, 2.6, 1.5],
  // Creatures: violet blood that pales into light. Magenta, amber and teal keep their meaning.
  ichor: [0.75, 0.42, 3.4],
  soul: [1.7, 1.9, 2.7],
  plankton: [0.05, 0.9, 2.2],
  // Insects shine in cream, plants in the lime of their sap.
  honey: [1.45, 1.15, 0.55],
  cream: [1.35, 1.3, 1.05],
  sap: [0.75, 2.1, 0.12],
  pollen: [1.3, 1.65, 0.4],
  // Lightning, and the charge that storm creatures live on.
  volt: [0.55, 0.85, 3.8],
  bolt: [1.7, 1.9, 3.4],
  spent: [0.62, 0.5, 1.5],
};

const smoke = [0.1, 0.1, 0.13];

export const LOOK = {
  flash: { kind: KIND.GLOW, life: 0.16, size: [1.4, 1], hot: [4.5, 3.2, 1.6, 1], cold: [3, 0.8, 0.1, 0] },
  glow: { kind: KIND.GLOW, life: 0.5, size: [1, 0.8], hot: [2.8, 0.9, 0.12, 0.7], cold: [1.4, 0.15, 0.02, 0] },
  fire: { kind: KIND.FIRE, life: 0.85, size: [0.5, 1.45], hot: [2.5, 0.62, 0.05, 1], cold: [...smoke, 0.5], drag: 3.2, spin: 1.4 },
  smoke: { kind: KIND.SMOKE, life: 1.5, size: [0.6, 2], hot: [0.16, 0.14, 0.15, 0.5], cold: [0.3, 0.32, 0.37, 0.16], drag: 1.8, gravity: -1.6, spin: 0.7 },
  spark: { kind: KIND.STREAK, life: 0.6, size: [0.15, 0.05], hot: [5, 2.6, 0.6, 1], cold: [3, 0.5, 0.05, 0.7], drag: 1.6, gravity: 16, tail: 0.055 },
  ember: { kind: KIND.STREAK, life: 1.7, size: [0.18, 0.08], hot: [5, 1.9, 0.3, 1], cold: [2.6, 0.25, 0.02, 0.7], drag: 0.7, gravity: 11, tail: 0.07 },
  hit: { kind: KIND.STREAK, life: 0.26, size: [0.16, 0.05], hot: [3.4, 4, 2.6, 1], cold: [0.4, 2.6, 0.8, 0.6], drag: 3, tail: 0.045 },
  shock: { kind: KIND.RING, life: 0.5, size: [0.3, 2], hot: [2.4, 1.5, 0.7, 0.7], cold: [1.4, 0.4, 0.1, 0.5] },
  wave: { kind: KIND.FLAT_RING, life: 0.9, size: [0.2, 2], hot: [0.7, 0.9, 1, 0.45], cold: [0.4, 0.7, 0.8, 0.25] },
  trail: { kind: KIND.GLOW, life: 0.4, size: [1.3, 0.2], hot: [0.8, 2.6, 0.1, 0.7], cold: [0.1, 1.2, 0.6, 0] },
  mote: { kind: KIND.STREAK, life: 0.6, size: [0.2, 0.05], hot: [3, 3, 3, 1], cold: [2, 2, 2, 0.4], drag: 2.6, gravity: -4, tail: 0.05 },
  spray: { kind: KIND.SMOKE, life: 0.55, size: [0.4, 2.2], hot: [0.75, 0.86, 0.92, 0.2], cold: [0.8, 0.9, 0.95, 0.05], drag: 1.5, gravity: 15 },
  droplet: { kind: KIND.STREAK, life: 0.55, size: [0.09, 0.05], hot: [0.6, 0.72, 0.8, 0.6], cold: [0.5, 0.65, 0.7, 0.3], gravity: 24, tail: 0.05 },
  damage: { kind: KIND.FIRE, life: 0.65, size: [0.3, 1.5], hot: [2.2, 0.5, 0.04, 0.6], cold: [0.07, 0.07, 0.09, 0.5], drag: 1.2, gravity: -3, spin: 2 },
  // Creatures.
  soul: { kind: KIND.MOTE, life: 1.9, size: [0.85, 0.3], hot: [...COLOR.ichor, 0.9], cold: [1.9, 2, 2.5, 0.7], drag: 0.25, gravity: -2.4 },
  ichor: { kind: KIND.STREAK, life: 0.8, size: [0.24, 0.08], hot: [...COLOR.ichor, 1], cold: [2, 2.1, 2.8, 0.8], drag: 1.4, gravity: 13, tail: 0.06 },
  ripple: { kind: KIND.RING, life: 0.45, size: [0.4, 2.6], hot: [...COLOR.ichor, 0.75], cold: [1.2, 1.3, 2.2, 0.3] },
  drip: { kind: KIND.STREAK, life: 0.55, size: [0.2, 0.08], hot: [1.5, 1.6, 0.05, 0.9], cold: [0.5, 0.75, 0.03, 0.5], gravity: 18, tail: 0.05 },
  ink: { kind: KIND.SMOKE, life: 2.6, size: [0.5, 2], hot: [0.04, 0.03, 0.12, 0.4], cold: [0.1, 0.08, 0.24, 0.2], gravity: -0.5, spin: 0.5 },
  bubble: { kind: KIND.BUBBLE, life: 1.6, size: [0.16, 0.5], hot: [0.6, 0.9, 1.1, 0.8], cold: [0.7, 0.95, 1.2, 0.8], drag: 0.6, gravity: -2.4 },
  // Water moved by something huge.
  jet: { kind: KIND.STREAK, life: 1.5, size: [0.42, 0.16], hot: [0.95, 1.05, 1.15, 0.8], cold: [0.7, 0.85, 0.95, 0.4], gravity: 20, tail: 0.1 },
  pour: { kind: KIND.STREAK, life: 0.95, size: [0.2, 0.34], hot: [0.9, 1.02, 1.12, 0.65], cold: [0.75, 0.9, 1, 0.35], gravity: 20, tail: 0.13 },
  mist: { kind: KIND.SMOKE, life: 1.1, size: [0.6, 2.2], hot: [0.9, 1, 1.05, 0.36], cold: [0.8, 0.9, 1, 0.06], gravity: 11 },
  // The craft in glowing shallows.
  plankton: { kind: KIND.MOTE, life: 1.7, size: [0.5, 0.25], hot: [...COLOR.plankton, 0.8], cold: [0.05, 0.5, 1.5, 0.4] },
  // The valley: soil, petals, wing scales, silk.
  dust: { kind: KIND.SMOKE, life: 1, size: [0.5, 2.4], hot: [0.5, 0.42, 0.4, 0.26], cold: [0.62, 0.55, 0.5, 0.05], drag: 1.6, gravity: 1.5, spin: 0.6 },
  dustRing: { kind: KIND.FLAT_RING, life: 0.9, size: [0.2, 2], hot: [0.6, 0.5, 0.42, 0.3], cold: [0.5, 0.42, 0.36, 0.12] },
  crumb: { kind: KIND.PETAL, life: 0.8, size: [0.16, 0.12], hot: [0.2, 0.14, 0.12, 1], cold: [0.16, 0.12, 0.1, 1], gravity: 20, spin: 7 },
  clod: { kind: KIND.PETAL, life: 1.5, size: [0.75, 0.5], hot: [0.2, 0.14, 0.13, 1], cold: [0.14, 0.1, 0.1, 1], gravity: 20, spin: 6 },
  petal: { kind: KIND.PETAL, life: 1.7, size: [0.34, 0.34], hot: [0.95, 0.55, 0.62, 1], cold: [0.85, 0.5, 0.62, 1], drag: 0.9, gravity: 1.8, spin: 3 },
  scale: { kind: KIND.PETAL, life: 1.4, size: [0.26, 0.18], hot: [1.3, 1.15, 1.7, 1], cold: [0.8, 1, 1.5, 0.8], drag: 2.4, gravity: 2.6, spin: 5 },
  pollen: { kind: KIND.MOTE, life: 1.6, size: [0.42, 0.24], hot: [...COLOR.pollen, 0.85], cold: [1, 1.2, 0.5, 0.5], drag: 1.2, gravity: 0.4 },
  puff: { kind: KIND.SMOKE, life: 2.2, size: [0.5, 1.9], hot: [0.62, 0.68, 0.3, 0.34], cold: [0.6, 0.66, 0.42, 0.12], gravity: -0.3, spin: 0.5 },
  sap: { kind: KIND.STREAK, life: 1.1, size: [0.3, 0.16], hot: [...COLOR.sap, 1], cold: [1.1, 1.6, 0.3, 0.8], drag: 1.8, gravity: 10, tail: 0.09 },
  silk: { kind: KIND.STREAK, life: 1.5, size: [0.07, 0.04], hot: [1.5, 1.55, 1.7, 0.85], cold: [0.9, 0.95, 1.1, 0.4], drag: 3.4, gravity: 1.2, tail: 0.5 },
  // Above the clouds.
  cloud: { kind: KIND.SMOKE, life: 1.2, size: [0.5, 2.3], hot: [0.72, 0.78, 0.9, 0.3], cold: [0.7, 0.76, 0.88, 0.05], drag: 1.4, gravity: -0.5, spin: 0.5 },
  cloudRing: { kind: KIND.FLAT_RING, life: 1, size: [0.2, 2], hot: [0.8, 0.86, 1, 0.3], cold: [0.7, 0.76, 0.9, 0.1] },
  charge: { kind: KIND.STREAK, life: 0.45, size: [0.12, 0.05], hot: [...COLOR.volt, 1], cold: [2, 2.2, 3.4, 1], tail: 0.07 },
  arc: { kind: KIND.STREAK, life: 0.22, size: [0.08, 0.04], hot: [0.6, 2.4, 5, 1], cold: [0.2, 0.9, 3.5, 0.7], drag: 2, gravity: 10, tail: 0.04 },
};
