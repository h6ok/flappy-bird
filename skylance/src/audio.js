/**
 * Sound of the game: turns events into effects, follows the flight with the
 * engine loops and picks the music. Fully synthesised. The context starts on
 * the first user gesture, as browsers require.
 */
import { clamp, damp } from './core/math.js';
import { PLAYER } from './config.js';
import { createGraph } from './audio/graph.js';
import { createMusic } from './audio/music.js';
import { createSfx } from './audio/sfx.js';

const LOOKAHEAD = 0.3; // seconds of music scheduled ahead of the clock
/** Bus levels at full volume, balanced by measuring offline renders. */
const MUSIC_GAIN = 0.42;
const SFX_GAIN = 1.25;
const UI_GAIN = 1.4;
const LOW_SHIELD = 0.3;
const MUSIC = { title: 'title', playing: 'stage', paused: 'stage', over: 'over', clear: 'clear' };

/** Sliders feel even when loudness follows a curve. */
const loudness = (volume) => volume ** 1.7;

const at = (sound, level = 1, extra) => (event) => [sound, { level, x: event.x, z: event.z, ...extra?.(event) }];

/** Events that map straight to one sound. */
const EVENT_SOUNDS = {
  start: at('start'),
  laser: at('laser', 0.9, (e) => ({ power: e.level })),
  charged: at('charged', 0.8),
  lock: at('lock', 0.9),
  chargeShot: at('chargeShot', 0.85),
  chargeBlast: at('chargeBlast', 0.9),
  bomb: at('bomb'),
  spark: at('spark', 0.6, (e) => ({ armor: e.armor })),
  enemyHit: at('enemyHit', 0.95),
  enemyDown: at('explosion', 0.85, (e) => ({ size: e.radius })),
  partDown: at('explosion', 1, () => ({ size: 5 })),
  enemyFire: at('enemyFire', 0.7),
  deflect: at('deflect', 0.8),
  playerHit: at('playerHit', 1.1),
  playerDown: at('playerDown', 1),
  item: at('item', 0.95, (e) => ({ item: e.item })),
  boost: at('boost', 0.8),
  roll: at('roll', 0.85),
  boss: at('siren', 0.55),
  bossPhase: (event) => at(event.phase > 1 ? 'bossPhase' : 'alarm', 0.9)(event), // phase 1 only opens the fight
  bossRam: at('bossRam'),
  bossBurst: at('explosion', 0.9, (e) => ({ size: e.radius })),
  mineLaunch: at('mineLaunch', 0.7),
  mineBlast: at('explosion', 0.95, () => ({ size: 3 })),
  shieldHit: at('shieldHit', 0.6),
  shieldDown: at('shieldDown', 0.9),
  warning: at('telegraph', 0.7),
  beam: at('beam', 0.8),
  gate: at('gate', 0.8, (e) => ({ index: e.index })),
  bonus: at('formation', 0.9),
  formation: at('formation', 0.9),
  chain: at('chain', 0.8, (e) => ({ count: e.count })),
};
/** These push the music down for a moment. */
const DUCKS = { bomb: 1.4, playerHit: 0.35, playerDown: 1.3, boss: 2, chargeBlast: 0.25, bossPhase: 0.8 };

/** @param {{ settings: { music: number, sfx: number } }} options volumes from 0 to 1 */
export function createAudio({ settings }) {
  let context;
  let graph;
  let music;
  let sfx;
  let loops;
  let paused = false;
  let status = 'title';
  let alarmIn = 0;
  let action = 0;
  let ship = { x: 0, z: 0 };
  let volumes = '';

  function applyVolumes() {
    const next = `${settings.music}/${settings.sfx}`;
    if (next === volumes) return;
    volumes = next;
    const now = context.currentTime;
    graph.music.gain.setTargetAtTime(loudness(settings.music) * MUSIC_GAIN, now, 0.04);
    graph.sfx.gain.setTargetAtTime(loudness(settings.sfx) * SFX_GAIN, now, 0.04);
    graph.ui.gain.setTargetAtTime(loudness(settings.sfx) * UI_GAIN, now, 0.04);
  }

  function pump() {
    if (context.state === 'running') music.advance(context.currentTime + LOOKAHEAD);
  }

  function play(name, { x, z, ...options } = {}) {
    const placed = Number.isFinite(x);
    const distance = placed && Number.isFinite(z) ? Math.abs(z - ship.z) : 0;
    sfx.play(name, {
      ...options,
      pan: placed ? (x - ship.x) / 24 : 0,
      level: (options.level ?? 1) / (1 + distance / 130),
    });
  }

  return {
    /** Call from a user gesture; safe to call again. */
    unlock() {
      if (!context) {
        const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Context) return;
        try {
          context = new Context({ latencyHint: 'interactive' });
        } catch {
          return; // no audio device: play on in silence
        }
        graph = createGraph(context);
        music = createMusic(graph);
        sfx = createSfx(graph);
        loops = sfx.createLoops();
        applyVolumes();
        music.play(MUSIC[status]);
        // A timer rather than animation frames, so slow frames never stall it.
        setInterval(pump, 60);
      }
      if (!document.hidden) context.resume();
    },
    onEvent(event) {
      if (!context) return;
      const sound = EVENT_SOUNDS[event.type]?.(event);
      if (sound) play(...sound);
      if (event.type === 'boss') music.play('boss', { fade: 1.2, gap: 1.6 });
      if (event.type === 'enemyDown' || event.type === 'enemyFire') action = Math.min(1, action + 0.12);
      const hold = DUCKS[event.type];
      if (hold) {
        const { gain } = graph.duck;
        const now = context.currentTime;
        gain.cancelScheduledValues(now);
        gain.setTargetAtTime(0.35, now, 0.02);
        gain.setTargetAtTime(1, now + hold * 0.6, hold * 0.35);
      }
    },
    /** @param {'move' | 'confirm' | 'back' | 'tick' | 'rank' | 'danger'} name */
    ui(name) {
      if (context) sfx.play(name, { bus: graph.ui });
    },
    /** Radio babble while a message types out. */
    voice(speaker, seconds) {
      if (context) sfx.play('voice', { bus: graph.ui, speaker, seconds, level: 1 });
    },
    update(state, dt) {
      if (!context) return;
      applyVolumes();
      ship = state.player;
      if (state.status !== status) {
        status = state.status;
        action = 0;
        music.play(MUSIC[status], status === 'playing' ? { fade: 0.5, gap: 0.45 } : { fade: status === 'title' ? 0.8 : 1.2, gap: status === 'title' ? 0.4 : 0.9 });
      } else if (status === 'playing' && state.bossId === null && music.current === 'boss') music.play('stage'); // restarted during the boss
      const flying = status === 'playing' && !paused;
      loops.update({ on: flying, speed: state.speed, boosting: state.player.boosting, charge: state.player.charge });
      if (!flying) return;

      action = damp(action, 0, 0.35, dt);
      const boss = state.bossId !== null ? 0.5 : 0;
      music.setIntensity(clamp(boss + action + state.enemies.length * 0.06 + (state.player.boosting ? 0.2 : 0), 0, 1));
      alarmIn = Math.max(0, alarmIn - dt);
      if (state.player.shield / PLAYER.maxShield <= LOW_SHIELD && alarmIn === 0) {
        alarmIn = 1.1;
        play('alarm', { level: 0.5 });
      }
    },
    setPaused(value) {
      paused = value;
      if (!context) return;
      const now = context.currentTime;
      graph.muffle.gain.setTargetAtTime(value ? 0 : 1, now, 0.03);
      graph.hush.gain.setTargetAtTime(value ? 0.4 : 1, now, 0.12);
      graph.musicTone.frequency.setTargetAtTime(value ? 520 : 18000, now, 0.12);
    },
    setHidden(hidden) {
      if (!context) return;
      if (hidden) context.suspend();
      else context.resume();
    },
  };
}
