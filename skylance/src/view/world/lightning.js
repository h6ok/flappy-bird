/**
 * Sheet lightning behind the clouds of a storm: the strikes that light the whole
 * picture (`skyLight`, which keeps its own limit), and between them the storm's
 * own soft pulses. Together the sky never brightens more than three times in
 * any second, for players with photosensitive epilepsy.
 */
import { skyLight } from '../effects/flashes.js';
import { hash } from './shaping.js';

const MOST = 3; // flashes ...
const SPAN = 1.05; // ... in so many seconds, with a little to spare
/** Seconds the storm holds its own pulses back once a strike was announced or fell. */
const QUIET = 3;
const BEAT = 2.3;

/** Soft double pulse, once in a while. */
function pulse(time) {
  const beat = Math.floor(time / BEAT);
  if (hash(beat, 5) < 0.45) return 0;
  const t = time - beat * BEAT - hash(beat, 6);
  if (t < 0) return 0;
  return Math.max(Math.exp(-t * 5), t > 0.42 ? 0.6 * Math.exp(-(t - 0.42) * 4) : 0) * Math.min(1, t * 14);
}

/** A light that can be refused a new rise; it then only fades until the next one. */
function createGate() {
  let [last, shown, rising, open] = [0, 0, false, false];
  return (value, allow) => {
    if (value > last) {
      if (!rising) open = allow();
      rising = true;
    } else if (value < last || value === 0) rising = false;
    last = value;
    shown = open ? value : Math.min(shown, value);
    return shown;
  };
}

export function createSheetLightning() {
  const rises = new Float64Array(MOST).fill(-Infinity); // when the last flashes began
  const [own, struck] = [createGate(), createGate()];
  let clock = 0;
  let quiet = 0;
  function allow() {
    const oldest = rises.indexOf(Math.min(...rises));
    if (clock - rises[oldest] < SPAN) return false;
    rises[oldest] = clock;
    return true;
  }
  const alone = () => quiet <= 0 && skyLight.value === 0 && allow();
  return {
    onEvent({ type }) {
      if (type === 'leader' || type === 'strike') quiet = QUIET;
    },
    /** @param {number} time @param {number} elapsed @param {number} storm 0..1, 0 for no pulses of its own @returns {number} 0..1 */
    update(time, elapsed, storm) {
      clock += elapsed;
      quiet -= elapsed;
      const strike = struck(skyLight.value, allow);
      return Math.max(strike, own(storm > 0 ? pulse(time) : 0, alone) * storm);
    },
  };
}
