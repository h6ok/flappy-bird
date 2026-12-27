/** Works out what is about to hit the ship, for the warning arcs and arrows. */
import { PLAYER } from '../config.js';

const SHOT_WARNING = 0.95; // seconds before impact
const WALL_WARNING = 1.0;
const MISS = PLAYER.radius + 1.9; // passes closer than this are worth a warning

/** Shots on course to hit, nearest first. @returns {{ x: number, y: number, z: number, eta: number }[]} */
export function incomingShots(state) {
  const { player: p, speed } = state;
  const threats = [];
  for (const s of state.enemyShots) {
    if (s.deflected || s.z > p.z) continue;
    const closing = s.vz + speed;
    const eta = (p.z - s.z) / closing;
    if (closing <= 0 || eta > SHOT_WARNING) continue;
    // Assume the ship holds its course only briefly: pilots correct all the time.
    const lead = Math.min(eta, 0.35);
    if (Math.hypot(s.x + s.vx * eta - p.x - p.vx * lead, s.y + s.vy * eta - p.y - p.vy * lead) < MISS) {
      threats.push({ x: s.x, y: s.y, z: s.z, eta });
    }
  }
  return threats.sort((a, b) => a.eta - b.eta);
}

/** Whether the ship is about to fly into scenery. */
export function wallAhead(state) {
  const { player: p, speed } = state;
  return state.obstacles.some((o) => {
    const gap = p.z - (o.z + o.hd);
    return gap > -o.hd && gap < speed * WALL_WARNING
      && Math.abs(o.x - p.x) < o.hw + PLAYER.radius && Math.abs(o.y - p.y) < o.hh + PLAYER.radius;
  });
}
