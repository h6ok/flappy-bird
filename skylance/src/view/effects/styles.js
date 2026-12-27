/** Particle looks and colours. Colours are linear RGB(A); above 1 they bloom. */
import { KIND } from './particles.js';

export const COLOR = {
  laser: [0.03, 0.95, 0.22],
  laserTwin: [0.05, 0.42, 1.5],
  charge: [0.4, 1.1, 0.05],
  hostile: [1.5, 0.02, 0.32],
  deflected: [0.5, 1.3, 1.9],
  fire: [1.9, 0.75, 0.16],
  plasma: [0.35, 1.1, 1.9],
  bombRing: [0.15, 0.45, 0.8],
  bombCore: [0.8, 0.4, 0.12],
  ring: [1.9, 1.35, 0.35],
  bomb: [1.9, 0.5, 0.3],
  upgrade: [0.3, 1.7, 1.1],
};

const smoke = [0.1, 0.1, 0.13];

export const LOOK = {
  flash: { kind: KIND.GLOW, life: 0.16, size: [1.4, 1], hot: [1.9, 1.6, 1.1, 1], cold: [1.6, 0.5, 0.1, 0] },
  glow: { kind: KIND.GLOW, life: 0.5, size: [1, 0.8], hot: [1.6, 0.7, 0.2, 0.7], cold: [0.8, 0.12, 0.02, 0] },
  fire: { kind: KIND.FIRE, life: 0.85, size: [0.5, 1.45], hot: [1.35, 0.42, 0.05, 0.95], cold: [...smoke, 0.5], drag: 3.2, spin: 1.4 },
  smoke: { kind: KIND.SMOKE, life: 1.5, size: [0.6, 2], hot: [0.16, 0.14, 0.15, 0.5], cold: [0.3, 0.32, 0.37, 0.16], drag: 1.8, gravity: -1.6, spin: 0.7 },
  spark: { kind: KIND.STREAK, life: 0.6, size: [0.15, 0.05], hot: [1.9, 1.2, 0.45, 1], cold: [1.6, 0.3, 0.05, 0.6], drag: 1.6, gravity: 16, tail: 0.055 },
  ember: { kind: KIND.STREAK, life: 1.7, size: [0.18, 0.08], hot: [1.9, 0.9, 0.25, 1], cold: [1.2, 0.15, 0.02, 0.6], drag: 0.7, gravity: 11, tail: 0.07 },
  hit: { kind: KIND.STREAK, life: 0.26, size: [0.16, 0.05], hot: [1.7, 1.8, 1.4, 1], cold: [0.4, 1.5, 0.7, 0.5], drag: 3, tail: 0.045 },
  shock: { kind: KIND.RING, life: 0.5, size: [0.3, 2], hot: [1, 0.72, 0.42, 0.6], cold: [0.7, 0.25, 0.1, 0.4] },
  wave: { kind: KIND.FLAT_RING, life: 0.9, size: [0.2, 2], hot: [0.7, 0.9, 1, 0.45], cold: [0.4, 0.7, 0.8, 0.25] },
  trail: { kind: KIND.GLOW, life: 0.4, size: [1.3, 0.2], hot: [0.6, 1.5, 0.2, 0.55], cold: [0.1, 0.7, 0.5, 0] },
  mote: { kind: KIND.STREAK, life: 0.6, size: [0.2, 0.05], hot: [1.5, 1.5, 1.5, 1], cold: [1, 1, 1, 0.3], drag: 2.6, gravity: -4, tail: 0.05 },
  spray: { kind: KIND.SMOKE, life: 0.55, size: [0.4, 2.2], hot: [0.75, 0.86, 0.92, 0.2], cold: [0.8, 0.9, 0.95, 0.05], drag: 1.5, gravity: 15 },
  droplet: { kind: KIND.STREAK, life: 0.55, size: [0.09, 0.05], hot: [0.6, 0.72, 0.8, 0.6], cold: [0.5, 0.65, 0.7, 0.3], gravity: 24, tail: 0.05 },
  damage: { kind: KIND.FIRE, life: 0.65, size: [0.3, 1.5], hot: [1.2, 0.32, 0.04, 0.55], cold: [0.07, 0.07, 0.09, 0.5], drag: 1.2, gravity: -3, spin: 2 },
  arc: { kind: KIND.STREAK, life: 0.22, size: [0.08, 0.04], hot: [0.7, 1.4, 1.9, 1], cold: [0.3, 0.7, 1.8, 0.6], drag: 2, gravity: 10, tail: 0.04 },
};
