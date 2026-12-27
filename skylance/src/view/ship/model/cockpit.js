/** Cockpit tub, pilot and canopy frame; the glass is a mesh of its own. */
import { createKit } from './kit.js';
import { PAINT as P } from './paint.js';

const DOME = [[1, 0], [0.84, 0.55], [0.42, 0.94], [0, 1], [-0.42, 0.94], [-0.84, 0.55], [-1, 0]];
/** Canopy sections: [z, halfWidth, height, x, sill height]. */
const CANOPY = [[-1.62, 0.1, 0.03, 0, 0.27], [-1.2, 0.25, 0.2, 0, 0.32], [-0.7, 0.3, 0.32, 0, 0.38], [-0.2, 0.28, 0.32, 0, 0.44], [0.3, 0.2, 0.2, 0, 0.47]];

/** Interpolated canopy section at `z`, grown by `margin`. */
function sectionAt(z, margin) {
  const i = Math.max(1, CANOPY.findIndex(([end]) => end >= z));
  const [a, b] = [CANOPY[i - 1], CANOPY[i]];
  const t = (z - a[0]) / (b[0] - a[0]);
  const k = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
  const mix = (n) => a[n] + (b[n] - a[n]) * k;
  return [z, mix(1) + margin, mix(2) + margin, 0, mix(4)];
}

const ROUND = Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * Math.PI * 2), Math.sin((i / 14) * Math.PI * 2)]);

function addPilot(kit) {
  // Shoulders and collar.
  kit.loft(ROUND, [[-0.72, 0.1, 0.05, 0, 0.42], [-0.62, 0.18, 0.09, 0, 0.42], [-0.5, 0.17, 0.09, 0, 0.42], [-0.42, 0.1, 0.05, 0, 0.42]], [P.slate], { bend: 0, smooth: 3 });
  kit.at({ move: [0, 0.57, -0.6], turn: [0.08, 0, 0], scale: 1 }, () => {
    // Helmet with a crest, visor in front.
    kit.loft(ROUND, [[-0.115, 0.03, 0.035], [-0.09, 0.08, 0.085], [0, 0.108, 0.112], [0.08, 0.09, 0.095], [0.12, 0.03, 0.035]], [P.ivory], { bend: 0, smooth: 3 });
    kit.loft(DOME, [[-0.128, 0.03, 0.02, 0, 0.0], [-0.1, 0.09, 0.045, 0, 0.0], [-0.02, 0.114, 0.06, 0, 0.0]], [P.screen], { bend: 0, smooth: 2 });
    kit.at({ move: [0, 0.105, 0.02] }, () => kit.box(0.03, 0.05, 0.2, P.amber, 0.2));
    kit.bothSides(() => kit.at({ move: [0.105, 0, 0.02], turn: [0, 0, Math.PI / 2] }, () => kit.box(0.07, 0.03, 0.08, P.graphite, 0.2)));
  });
}

export function addCockpit(kit) {
  // Tub, consoles and seat stand in the shade of the glass.
  kit.plate([[-0.24, 0.41, -1.1], [0.24, 0.41, -1.1], [0.27, 0.43, 0.15], [-0.27, 0.43, 0.15]], 0.03, 0.05, P.coal);
  kit.at({ move: [0, 0.44, -1.0], turn: [0.75, 0, 0] }, () => {
    kit.box(0.36, 0.05, 0.2, P.graphite, 0.12);
    kit.at({ move: [0, 0.028, 0] }, () => kit.box(0.11, 0.012, 0.12, P.screen, 0.1));
    kit.bothSides(() => kit.at({ move: [0.12, 0.028, 0] }, () => kit.box(0.07, 0.012, 0.09, P.ember, 0.1)));
  });
  kit.at({ move: [0, 0.54, -0.36], turn: [-0.25, 0, 0] }, () => kit.box(0.24, 0.3, 0.07, P.graphite, 0.2));
  kit.at({ move: [0, 0.68, -0.37], turn: [-0.25, 0, 0] }, () => kit.box(0.13, 0.08, 0.06, P.amber, 0.2));
  addPilot(kit);
  // Frame: sill, two bows and the fairing into the spine.
  const bow = (from, to, paint, margin = 0.014) => kit.loft(DOME, [from, (from + to) / 2, to].map((z) => sectionAt(z, margin)), [paint], { bend: 0, smooth: 1, front: null, back: null });
  bow(-1.6, -1.42, P.graphite);
  bow(-0.99, -0.94, P.ivory);
  bow(-0.24, -0.17, P.ivory);
  bow(0.08, 0.3, P.slate, 0.02);
  kit.bothSides(() => {
    for (let i = 0; i < 8; i++) {
      const [a, b] = [sectionAt(-1.55 + i * 0.23, 0), sectionAt(-1.55 + (i + 1) * 0.23, 0)];
      kit.rod([a[1], a[4] + 0.01, a[0]], [b[1], b[4] + 0.01, b[0]], 0.026, P.pale, 0.026, 6);
    }
  });
}

export function* buildGlass() {
  const kit = createKit();
  const sections = Array.from({ length: 11 }, (_, i) => sectionAt(-1.6 + i * 0.185, 0));
  kit.loft(DOME, sections, [P.coal], { bend: 0, smooth: 1, front: null, back: null });
  return yield* kit.buildInSteps({ welded: true });
}
