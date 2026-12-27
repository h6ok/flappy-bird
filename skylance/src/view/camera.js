/**
 * Chase camera. It rides above the ship, so that the aim point always shows
 * over the craft, leans into turns, looks where the guns point and shakes with
 * "trauma" that builds up on impacts and drains away.
 */
import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/math.js';
import { createClock, prefersReducedMotion, smoothstep } from './effects/timing.js';
import { RELAUNCH, VICTORY, fallOffset, fallTime, victoryOffset } from './ship/flourish.js';

const BOSS_BEAT = 2.8;
/** Wing tip from the middle of the craft, with a little air, metres. */
const HALF_SPAN = 3.3;

/** Smooth noise in -1..1, a different lane per `seed`. */
const wobble = (t, seed) =>
  (Math.sin(t + seed * 12.9) + Math.sin(t * 2.17 + seed * 78.2) * 0.6 + Math.sin(t * 3.73 + seed * 37.7) * 0.35) / 1.95;

export function createCameraRig(camera) {
  const clock = createClock();
  // The chase view, smoothed; `from` and `look` add this frame's staging.
  const eye = new THREE.Vector3(0, 11, 12);
  const target = new THREE.Vector3(0, 7, -40);
  const from = new THREE.Vector3();
  const look = new THREE.Vector3();
  const offset = new THREE.Vector3();
  let cut = true; // jump to the next view instead of gliding
  let status = 'title';
  let since = 0; // seconds in the current status
  let trauma = 0;
  let recoil = 0;
  let boost = 0;
  let brake = 0;
  let lean = 0;
  let dive = 0;
  let bossFor = Infinity;
  let bossId = null;
  let downFor = Infinity;
  let fallFrom = 7;

  /** 0 for wide screens, 1 for upright phones. */
  const tallness = () => clamp((1.25 - camera.aspect) / 0.75, 0, 1);

  /** Slides the lens out of boxes it would otherwise fly through. */
  function avoid(obstacles, p) {
    let up = 0;
    let across = 0;
    for (const o of obstacles) {
      const close = 1 - smoothstep(1.5, 16, Math.abs(eye.z - o.z) - o.hd);
      const inset = o.hw + 1.3 - Math.abs(eye.x - o.x);
      const top = o.y + o.hh + 1.3;
      const bottom = o.y - o.hh - 1.3;
      if (close <= 0 || inset <= 0 || eye.y > top || eye.y < bottom) continue;
      // Follow the ship over or under a bar, and around anything upright.
      if (o.hw > o.hh) {
        up = (p.y > o.y ? top - eye.y : Math.max(bottom, 0.8) - eye.y) * close;
        // That puts the ship before the aim point, so look past its side.
        across = (eye.x > p.x ? 1 : -1) * Math.min(3, Math.abs(up));
      }
      else across = (p.x > o.x ? inset : -inset) * close;
    }
    from.x += across;
    from.y += up;
  }

  /** Turns the camera until `offset`, a point before the lens, shows at x and y (as tangents). */
  function aim(x, y) {
    camera.rotateY(Math.atan(x) - Math.atan(offset.x / -offset.z));
    camera.rotateX(Math.atan(offset.y / -offset.z) - Math.atan(y));
  }

  /** Turns the camera just enough to keep the whole craft in the picture. */
  function frame(p) {
    offset.set(p.x, p.y, p.z);
    camera.updateMatrixWorld();
    camera.worldToLocal(offset);
    const depth = -offset.z;
    if (depth < 1) return;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (status === 'title') {
      // The menu fills the left of a wide screen and the bottom of a tall one.
      const tall = tallness();
      aim(tan * camera.aspect * lerp(0.17, 0, tall), tan * lerp(-0.1, 0.12, tall));
      return;
    }
    const wide = Math.max(0.6, depth * tan * camera.aspect - HALF_SPAN);
    const low = depth * tan - HALF_SPAN * 0.95;
    aim(clamp(offset.x, -wide, wide) / depth, Math.max(offset.y, -low) / depth);
  }

  function chase(state, dt, calm) {
    const p = state.player;
    const tall = tallness();
    const quick = cut ? 1000 : 1;
    boost = damp(boost, p.boosting && !calm ? 1 : 0, 5 * quick, dt);
    brake = damp(brake, p.braking && !calm ? 1 : 0, 5 * quick, dt);
    const distance = lerp(9.8, 13, tall) + boost * 1.5 - brake * 1.4;
    // Diving would swing the aim point down behind the ship: look over its back.
    dive = damp(dive, clamp(-p.pitch, 0, 0.4), 7 * quick, dt);
    const height = lerp(3.5, 4.6, tall) - p.y * 0.035 + dive * 8;
    eye.x = damp(eye.x, p.x * lerp(0.84, 0.93, tall), lerp(8, 11, tall) * quick, dt);
    eye.y = damp(eye.y, p.y * 0.965 + height, 8 * quick, dt);
    eye.z = p.z + distance;

    // The lens turns part of the way towards the aim point 45 m out.
    const turn = lerp(0.42, 0.72, tall);
    target.x = damp(target.x, lerp(eye.x, p.x, 0.6) + Math.sin(p.yaw) * 45 * turn, 7 * quick, dt);
    target.y = damp(target.y, p.y - 1 + Math.sin(p.pitch) * 45 * (p.pitch < 0 ? 0.62 : 0.4), 7 * quick, dt);
    target.z = p.z - 45;
    lean = damp(lean, -p.yaw * 0.2 - p.vx * 0.0012, 6 * quick, dt);
    from.copy(eye);
    look.copy(target);
    avoid(state.obstacles, p);
    let fov = lerp(60, 74, tall) + boost * 13 - brake * 7;

    // A boss arrives: drop low and gaze up at it for a moment, ship in frame.
    bossFor += dt;
    const foe = bossFor < BOSS_BEAT && !calm && state.enemies.find((e) => e.id === bossId);
    if (foe) {
      const k = smoothstep(0, 0.7, bossFor) * (1 - smoothstep(BOSS_BEAT - 1.1, BOSS_BEAT, bossFor));
      from.x += (foe.x > p.x ? -2.6 : 2.6) * k;
      from.y += (Math.max(1.4, p.y + 0.7) - from.y) * k * 0.55;
      from.z += 2.4 * k;
      look.lerp(offset.set(foe.x, foe.y + 1, foe.z), k * 0.5);
      fov -= 9 * k;
    }
    // While the next craft arrives, hang back a little.
    downFor += dt;
    if (downFor < RELAUNCH.arrive) from.z += 3 * Math.sin((downFor / RELAUNCH.arrive) * Math.PI);
    return fov;
  }

  /**
   * Title: a slow swing around the craft, which turns its front quarter to
   * the lens, with the coast behind it. `frame` places it right of the menu
   * and below the logo.
   */
  function present({ player: p }, time, calm) {
    const swing = calm ? 2 : 2.1 - Math.cos(time * 0.13) * 0.25;
    const radius = lerp(9.4, 19.5, tallness()) + Math.sin(time * 0.23) * 0.5;
    const rise = 1.7 + Math.sin(time * 0.19 + 1) * 0.8;
    from.set(p.x + Math.sin(swing) * radius, p.y + rise, p.z - Math.cos(swing) * radius);
    look.set(p.x, p.y, p.z);
    cut = true;
    lean = 0;
    return 46;
  }

  /** Clear: move alongside, watch the craft leave, rest on the horizon. */
  function salute(state, dt) {
    const p = state.player;
    chase(state, dt, true);
    const k = smoothstep(VICTORY.peel - 0.9, VICTORY.peel + 0.9, since);
    const rest = smoothstep(VICTORY.peel + 1.6, VICTORY.gone, since);
    from.lerp(offset.set(p.x - 6.5, p.y + 0.6, p.z + 7), k);
    victoryOffset(since, offset);
    offset.set(p.x + offset.x * (1 - rest), p.y + lerp(offset.y, 7, rest), p.z + Math.max(offset.z, -120));
    look.lerp(offset, k);
    return 60;
  }

  /** Over: stay behind and watch the craft go down. */
  function mourn({ player: p }) {
    fallOffset(Math.min(since, fallTime(fallFrom)), fallFrom, offset);
    const rise = Math.min(since, 6);
    from.set(p.x - rise * 0.7, p.y + 4 + rise * 0.5, p.z + 12);
    look.set(p.x + offset.x * 0.8, Math.max(2, p.y + offset.y * 0.7), p.z + offset.z - 6);
    const k = smoothstep(0, 1, since);
    from.lerpVectors(eye, from, k);
    look.lerpVectors(target, look, k);
    return 60;
  }

  function stage(state, dt, time, calm) {
    if (status === 'title') return present(state, time, calm);
    if (status === 'clear') return salute(state, dt);
    if (status === 'over') return mourn(state);
    return chase(state, dt, calm);
  }

  return {
    update(state, frameTime, time) {
      const dt = clock(frameTime, time);
      const calm = prefersReducedMotion();
      if (state.status !== status) {
        status = state.status;
        since = 0;
      }
      since += dt;
      const jump = cut;
      const fov = stage(state, dt, time, calm);
      if (status !== 'title') cut = false;

      trauma = Math.max(0, trauma - dt * 1.3);
      recoil = damp(recoil, 0, 12, dt);
      const shake = trauma * trauma * (calm ? 0.12 : 1);
      const t = time * 24;
      camera.position.set(
        from.x + wobble(t, 1) * shake * 0.65,
        Math.max(0.7, from.y + wobble(t, 2) * shake * 0.55),
        from.z + (calm ? 0 : recoil),
      );
      camera.lookAt(look);
      if (status === 'playing' || status === 'title') frame(state.player);
      camera.rotateZ(lean * (calm ? 0.4 : 1) + wobble(t, 3) * shake * 0.055);
      camera.rotateX(wobble(t, 4) * shake * 0.022);
      camera.rotateY(wobble(t, 5) * shake * 0.022);
      camera.fov = jump ? fov : damp(camera.fov, fov, 5, dt);
      camera.updateProjectionMatrix();
    },
    onEvent(event) {
      const hurt = (amount) => { trauma = Math.min(1, trauma + amount); };
      if (event.type === 'start') {
        cut = true;
        trauma = 0;
        bossFor = downFor = Infinity;
      } else if (event.type === 'boss') {
        bossFor = 0;
        bossId = event.id;
        hurt(0.35);
      } else if (event.type === 'playerHit') hurt(0.55);
      else if (event.type === 'playerDown') {
        fallFrom = event.y;
        downFor = 0;
        hurt(0.9);
      } else if (event.type === 'bomb') hurt(0.8);
      else if (event.type === 'enemyDown') hurt(event.radius >= 5 ? 1 : event.radius * 0.07);
      else if (event.type === 'chargeBlast') hurt(0.18);
      else if (event.type === 'deflect') hurt(0.1);
      else if (event.type === 'laser') recoil = Math.min(0.12, recoil + 0.05);
      else if (event.type === 'chargeShot') recoil = 0.55;
    },
  };
}
