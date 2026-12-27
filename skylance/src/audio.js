/**
 * Sound of the game: turns events into effects, follows the flight with the
 * engine loops and picks the music. Fully synthesised. The context starts on
 * the first user gesture, as browsers require.
 */
import { clamp, damp } from './core/math.js';
import { PLAYER } from './config.js';
import { createGraph } from './audio/graph.js';
import { EVENT_SOUNDS, GAIN, UI_LEVELS, duckFor, isCreature, loudness } from './audio/mix.js';
import { createMusic } from './audio/music.js';
import { STAGE_MUSIC } from './audio/score.js';
import { createSfx } from './audio/sfx.js';

const LOOKAHEAD = 0.3; // seconds of music scheduled ahead of the clock
const LOW_SHIELD = 0.3;
const MUSIC = { title: 'title', over: 'over' };

/** @param {{ settings: { music: number, sfx: number } }} options volumes from 0 to 1 */
export function createAudio({ settings }) {
  let context;
  let graph;
  let music;
  let sfx;
  let loops;
  let paused = false;
  let status = 'title';
  let theme = STAGE_MUSIC.coast;
  let scene = null; // music of a story scene, instead of the title's
  let part = 0; // how far a boss of flesh has shown itself, see `parts` in the score
  let alarmIn = 0;
  let action = 0;
  let ship = { x: 0, z: 0 };
  let volumes = '';

  function applyVolumes() {
    const next = `${settings.music}/${settings.sfx}`;
    if (next === volumes) return;
    volumes = next;
    const now = context.currentTime;
    graph.music.gain.setTargetAtTime(loudness(settings.music) * GAIN.music, now, 0.04);
    graph.sfx.gain.setTargetAtTime(loudness(settings.sfx) * GAIN.sfx, now, 0.04);
    graph.ui.gain.setTargetAtTime(loudness(settings.sfx) * GAIN.ui, now, 0.04);
  }

  const track = () => scene ?? theme[status] ?? MUSIC[status];

  function reach(next) {
    if (next <= part) return;
    part = next;
    music.cue(part);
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
        music.play(track());
        // A timer rather than animation frames, so slow frames never stall it.
        setInterval(pump, 60);
      }
      if (!document.hidden) context.resume();
    },
    onEvent(event, state) {
      if (!context) return;
      const sound = EVENT_SOUNDS[event.type]?.(event, state);
      if (sound) play(...sound);
      if (event.type === 'boss') {
        part = 0;
        music.play(theme.boss, isCreature(state.stage.boss) ? { fade: 2.6, gap: 3.4 } : { fade: 1.2, gap: 1.6 });
      }
      if (event.type === 'cry' && event.id === state.bossId) reach(1); // no longer a mere shadow
      if (event.type === 'bossPhase') reach(event.phase);
      if (event.type === 'enemyDown' || event.type === 'enemyFire') action = Math.min(1, action + 0.12);
      const hold = duckFor(event, state);
      if (hold) {
        const { gain } = graph.duck;
        const now = context.currentTime;
        gain.cancelScheduledValues(now);
        gain.setTargetAtTime(0.35, now, 0.02);
        gain.setTargetAtTime(1, now + hold * 0.6, hold * 0.35);
      }
    },
    /** @param {'move' | 'confirm' | 'back' | 'tick' | 'rank' | 'danger'} name */
    ui(name, options) {
      if (context) sfx.play(name, { ...options, bus: graph.ui, level: UI_LEVELS[name] });
    },
    /** Radio babble while a message types out. */
    voice(speaker, seconds) {
      if (context) sfx.play('voice', { bus: graph.ui, speaker, seconds, level: UI_LEVELS.voice });
    },
    update(state, dt) {
      if (!context) return;
      applyVolumes();
      ship = state.player;
      theme = STAGE_MUSIC[state.stage.id] ?? STAGE_MUSIC.coast;
      if (state.status !== status) {
        status = state.status;
        action = 0;
        if (!scene) music.play(track(), status === 'playing' ? { fade: 0.5, gap: 0.45 } : status === 'clear' && isCreature(state.stage.boss) ? { fade: 3, gap: 3.6 } : { fade: status === 'title' ? 0.8 : 1.2, gap: status === 'title' ? 0.4 : 0.9 });
      } else if (status === 'playing' && state.bossId === null && music.current === theme.boss) music.play(theme.playing); // restarted during the boss
      const flying = status === 'playing' && !paused;
      loops.update({ on: flying, speed: state.speed, boosting: state.player.boosting, charge: state.player.charge });
      if (!flying) return;

      action = damp(action, 0, 0.35, dt);
      const boss = state.bossId !== null ? 0.5 : 0;
      music.setIntensity(clamp(boss + action + state.enemies.length * 0.06 + (state.player.boosting ? 0.2 : 0), 0, 1));
      alarmIn = Math.max(0, alarmIn - dt);
      if (state.player.shield / PLAYER.maxShield <= LOW_SHIELD && alarmIn === 0) {
        alarmIn = 1.1;
        play('alarm', { level: UI_LEVELS.alarm });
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
    /** Music while a scene of the story is told; null when it is over. @param {string | null} name a track */
    setScene(name) {
      if (name === scene) return;
      scene = name;
      if (context) music.play(track(), { fade: 1.6, gap: scene ? 0.9 : 0.4 });
    },
    setHidden(hidden) {
      if (!context) return;
      if (hidden) context.suspend();
      else context.resume();
    },
  };
}
