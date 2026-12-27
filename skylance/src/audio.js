/** Synthesised sound effects. The context starts on the first user gesture. */
export function createAudio() {
  let context;
  const beep = (from, to, duration, type = 'square', gain = 0.05) => {
    if (!context) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    volume.gain.setValueAtTime(gain, now);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  };
  const SOUNDS = {
    laser: () => beep(1400, 300, 0.1),
    enemyDown: () => beep(260, 40, 0.35, 'sawtooth', 0.08),
    playerHit: () => beep(180, 50, 0.3, 'sawtooth', 0.12),
    item: () => beep(600, 1500, 0.2, 'sine', 0.08),
    charged: () => beep(500, 900, 0.12, 'triangle', 0.07),
    lock: () => beep(1200, 1300, 0.08, 'square', 0.05),
    bomb: () => beep(120, 25, 1, 'sawtooth', 0.15),
  };
  return {
    unlock() {
      context ??= new AudioContext();
      context.resume();
    },
    onEvent: (event) => SOUNDS[event.type]?.(event),
    update(_state, _dt) {},
    setPaused(_paused) {},
  };
}
