/**
 * What the crew takes for hills under the water: the flanks of the Sleeper. They
 * breathe. The last one opens an eye.
 */
import { clamp, smoothstep } from '../../core/math.js';
import { cry, emit } from '../core.js';

export const RIDGE = {
  hp: 1,
  radius: 1,
  score: 0,
  living: true,
  ghost: true,
  bystander: true,
  create(e) {
    Object.assign(e, { breath: 0, gaze: 0, harmless: true, keep: true });
  },
  update(e, state, dt) {
    const ahead = state.player.z - e.z;
    e.breath = Math.sin(e.t * 0.75 + e.phase);
    if (e.eye) {
      const opens = smoothstep(150, 95, ahead);
      if (opens > 0 && !e.woke) {
        e.woke = true;
        emit(state, 'loom', { id: e.id, radius: 24, seconds: 3.5 });
        cry(state, e, 'call');
      }
      e.gaze = clamp(e.gaze + (opens > 0 ? dt * 0.55 : 0), 0, 1);
    }
    if (ahead < -60) e.done = true;
  },
};
