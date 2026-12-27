/**
 * Borers: worms that follow the sound of an engine through the ground. A furrow
 * runs at the ship and stops where, by its speed, the ship will be in a moment;
 * then the soil bursts and the worm stands there like a tree. Who boosts is past
 * before it is up, who brakes has time to shoot. It ducks back, and is gone.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { damagePlayer } from '../combat.js';
import { cry, emit, warn } from '../core.js';

const RUN = 1.7;
const LISTEN = 1.2;
const RISE = 0.26;
const UP = 1.15;
const HEIGHT = 17;
const GIRTH = 2.1;

export const BORER = {
  hp: 4,
  radius: 2.6,
  score: 260,
  living: 'insect',
  bystander: true,
  keep: true,
  create(e) {
    Object.assign(e, { y: -5, ahead: 160, up: 0, furrow: 0, harmless: true });
  },
  update(e, state, dt) {
    const { player } = state;
    const t = e.t - e.delay;
    if (t < 0) {
      e.z = player.z - e.ahead;
      return;
    }
    const wait = LISTEN * Math.max(0.95, state.tuning.warning);
    if (t < RUN) {
      const u = t / RUN;
      e.x = t <= dt ? player.x + 15 * e.side : damp(e.x, player.x + Math.sin(t * 6) * 3 * (1 - u), 3.2, dt);
      e.ahead = lerp(150, state.speed * (wait + RISE), u * (2 - u));
      e.z = player.z - e.ahead;
      e.furrow = smoothstep(0, 0.2, u);
      return;
    }
    if (!e.spot) {
      e.spot = { x: player.x, z: player.z - state.speed * (wait + RISE) };
      warn(state, 'beam', { x: e.spot.x, y: 8.5, hw: GIRTH + 0.6, hh: 8.5, ahead: 30, t: wait });
      cry(state, e, 'threat');
    }
    const s = t - RUN;
    e.telegraph = clamp(s / wait, 0, 1);
    e.x = damp(e.x, e.spot.x, 12, dt);
    e.z = e.spot.z;
    e.ahead = player.z - e.z;
    e.up = smoothstep(wait, wait + RISE, s) * smoothstep(wait + UP + 0.7, wait + UP, s);
    e.y = lerp(-5, HEIGHT, e.up);
    if (s > wait && !e.broke) {
      e.broke = true;
      emit(state, 'breach', { id: e.id, x: e.x, z: e.z, radius: 3 });
    }
    if (s > wait + UP + 0.5 && !e.dived) {
      e.dived = true;
      emit(state, 'dive', { id: e.id, x: e.x, z: e.z, radius: 2 });
    }
    // All of it that stands above the soil is in the way, not only its head.
    if (e.up > 0 && Math.hypot(e.x - player.x, e.ahead) < GIRTH + PLAYER.radius && player.y < e.y + 1) damagePlayer(state, 0.6 * IMPACT.enemy, 'enemy');
    if (s > wait + UP + 0.9 || e.ahead < -20) e.done = true;
  },
};
